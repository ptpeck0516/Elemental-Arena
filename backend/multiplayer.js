const crypto = require("crypto");
const path = require("path");

const {
    DATA_DIR,
    readJSON
} = require("./storage");

const {
    getAccount
} = require("./accounts");

const {
    hasActiveBattle,
    getPlayerBattle,
    startMultiplayerBattle
} = require("./battleManager");

// ================================
// ROOM STORAGE
// ================================

const rooms = new Map();

const playerRooms = new Map();

const ROOM_TIMEOUT = 15 * 60 * 1000;

const CODE_CHARACTERS =
    "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// ================================
// ROOM UTILITIES
// ================================

function normalizeUsername(username) {

    return username.toLowerCase();
}

function normalizeCode(code) {

    if (typeof code !== "string") {
        return "";
    }

    return code.trim().toUpperCase();
}

function generateRoomCode() {

    let code;

    do {

        code = "";

        for (let i = 0; i < 6; i++) {

            const index = crypto.randomInt(
                CODE_CHARACTERS.length
            );

            code += CODE_CHARACTERS[index];
        }

    } while (rooms.has(code));

    return code;
}

function getRoom(code) {

    const normalizedCode = normalizeCode(code);

    return rooms.get(normalizedCode) || null;
}

function getPlayerRoom(username) {

    const key = normalizeUsername(username);

    const code = playerRooms.get(key);

    if (!code) {

        return null;
    }

    const room = getRoom(code);

    if (!room) {

        playerRooms.delete(key);

        return null;
    }

    if (room.status === "started") {

        const battle = getPlayerBattle(username);

        if (
            !battle ||
            battle.id !== room.battleId ||
            battle.status === "finished"
        ) {

            deleteRoom(room.code);

            return null;
        }
    }

    return room;
}

function hasRoom(username) {

    return getPlayerRoom(username) !== null;
}

// ================================
// DELETE ROOM
// ================================

function deleteRoom(code) {

    const room = getRoom(code);

    if (!room) {
        return false;
    }

    room.players.forEach(player => {

        playerRooms.delete(
            normalizeUsername(player.username)
        );
    });

    rooms.delete(room.code);

    return true;
}

// ================================
// ROOM EXPIRATION
// ================================

function cleanupExpiredRooms() {

    const now = Date.now();

    for (const room of rooms.values()) {

        if (
            room.status === "waiting" &&
            now - room.updatedAt >= ROOM_TIMEOUT
        ) {

            deleteRoom(room.code);

            continue;
        }

        if (room.status === "started") {

            const battle = getPlayerBattle(room.host);

            if (
                !battle ||
                battle.id !== room.battleId ||
                battle.status === "finished"
            ) {

                deleteRoom(room.code);
            }
        }
    }
}

// ================================
// PLAYER VALIDATION
// ================================

function validateAvailablePlayer(username) {

    cleanupExpiredRooms();

    if (hasActiveBattle(username)) {

        throw new Error(
            "You are already participating in a battle."
        );
    }

    if (hasRoom(username)) {

        throw new Error(
            "You are already in a multiplayer room."
        );
    }

    return getAccount(username);
}

function createLobbyPlayer(account) {

    return {
        username: account.username,
        joinedAt: Date.now()
    };
}

// ================================
// CREATE ROOM
// ================================

function createRoom(username) {

    const account = validateAvailablePlayer(
        username
    );

    const code = generateRoomCode();

    const room = {
        code: code,

        host: account.username,

        status: "waiting",

        players: [
            createLobbyPlayer(account)
        ],

        battleId: null,

        createdAt: Date.now(),

        updatedAt: Date.now()
    };

    rooms.set(code, room);

    playerRooms.set(
        normalizeUsername(account.username),
        code
    );

    return room;
}

// ================================
// JOIN ROOM
// ================================

function joinRoom(username, code) {

    const account = validateAvailablePlayer(
        username
    );

    const normalizedCode = normalizeCode(code);

    if (!/^[A-Z0-9]{6}$/.test(normalizedCode)) {

        throw new Error(
            "Enter a valid six-character room code."
        );
    }

    const room = getRoom(normalizedCode);

    if (!room) {

        throw new Error(
            "Room not found or expired."
        );
    }

    if (room.status !== "waiting") {

        throw new Error(
            "This room is no longer accepting players."
        );
    }

    if (room.players.length >= 2) {

        throw new Error(
            "This room is already full."
        );
    }

    room.players.push(
        createLobbyPlayer(account)
    );

    room.updatedAt = Date.now();

    playerRooms.set(
        normalizeUsername(account.username),
        room.code
    );

    return room;
}

// ================================
// LEAVE ROOM
// ================================

function leaveRoom(username) {

    const room = getPlayerRoom(username);

    if (!room) {
        return false;
    }

    if (room.status !== "waiting") {

    if (hasActiveBattle(username)) {

        throw new Error(
            "You must finish or forfeit your battle first."
        );
    }

    deleteRoom(room.code);

    return true;
}

    const isHost =
        normalizeUsername(room.host) ===
        normalizeUsername(username);

    // Closing the host's room removes everyone.
    if (isHost) {

        deleteRoom(room.code);

        return true;
    }

    // Guests may leave without closing the room.
    room.players = room.players.filter(player =>

        normalizeUsername(player.username) !==
        normalizeUsername(username)
    );

    playerRooms.delete(
        normalizeUsername(username)
    );

    room.updatedAt = Date.now();

    return true;
}

// ================================
// PUBLIC PLAYER INFORMATION
// ================================

function getLobbyPlayerInformation(player) {

    const account = getAccount(player.username);

    const monsters = readJSON(
        path.join(DATA_DIR, "monsters.json")
    );

    const team = account.team.map(monsterId => {

        const monster = monsters.find(entry =>
            entry.id === monsterId
        );

        if (!monster) {
            return null;
        }

        return {
            id: monster.id,
            name: monster.name,
            icon: monster.icon,
            type: monster.type,
            maxHP: monster.maxHP,
            speed: monster.speed,
            image: monster.image || null,
        };

    }).filter(Boolean);

    return {
        username: account.username,

        wins: account.statistics.wins,

        losses: account.statistics.losses,

        pvpWins: account.statistics.pvpWins,

        team: team
    };
}

// ================================
// ROOM STATE
// ================================

function getRoomState(room, username) {

    const isParticipant = room.players.some(player =>

        normalizeUsername(player.username) ===
        normalizeUsername(username)
    );

    if (!isParticipant) {

        throw new Error(
            "You are not a member of this room."
        );
    }

    const isHost =
        normalizeUsername(room.host) ===
        normalizeUsername(username);

    return {
        code: room.code,

        host: room.host,

        status: room.status,

        isHost: isHost,

        playerCount: room.players.length,

        maxPlayers: 2,

        canStart:
            isHost &&
            room.players.length === 2 &&
            room.status === "waiting",

        players: room.players.map(
            getLobbyPlayerInformation
        ),

        battleId: room.battleId,

        createdAt: room.createdAt
    };
}

// ================================
// START VALIDATION
// ================================

function validateRoomStart(username) {

    cleanupExpiredRooms();

    const room = getPlayerRoom(username);

    if (!room) {

        throw new Error(
            "You are not in a multiplayer room."
        );
    }

    if (
        normalizeUsername(room.host) !==
        normalizeUsername(username)
    ) {

        throw new Error(
            "Only the host can start the battle."
        );
    }

    if (room.status !== "waiting") {

        throw new Error(
            "This room has already started."
        );
    }

    if (room.players.length !== 2) {

        throw new Error(
            "Two players are required to start."
        );
    }

    for (const player of room.players) {

        if (hasActiveBattle(player.username)) {

            throw new Error(
                `${player.username} is already in a battle.`
            );
        }
    }

    return room;
}

// Launch a battle from a completed lobby
function startRoomBattle(username) {

    const room = validateRoomStart(username);

    const host = room.players[0];

    const guest = room.players[1];

    const battle = startMultiplayerBattle(
        host.username,
        guest.username
    );

    room.status = "started";

    room.battleId = battle.id;

    room.updatedAt = Date.now();

    return room;
}

// ================================
// EXPORTS
// ================================

module.exports = {

    generateRoomCode,

    getRoom,

    getPlayerRoom,

    hasRoom,

    createRoom,

    joinRoom,

    leaveRoom,

    deleteRoom,

    getRoomState,

    validateRoomStart,

    startRoomBattle,

    cleanupExpiredRooms
};