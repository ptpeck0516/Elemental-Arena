const assert = require("assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const {
    ACCOUNTS_DIR,
    initializeStorage
} = require("./storage");

const {
    saveAccount
} = require("./accounts");

const {
    createRoom,
    joinRoom,
    leaveRoom,
    deleteRoom,
    getRoom,
    getPlayerRoom,
    getRoomState,
    hasRoom,
    validateRoomStart,
    cleanupExpiredRooms
} = require("./multiplayer");

const {
    startComputerBattle,
    forfeitPlayerBattle
} = require("./battleManager");

initializeStorage();

let passed = 0;
let failed = 0;

const suffix = crypto.randomBytes(4).toString("hex");

const host = `host_${suffix}`;

const guest = `guest_${suffix}`;

const third = `third_${suffix}`;

const usernames = [host, guest, third];

function createTestAccount(username) {

    saveAccount({

        username: username,

        starter: "emberfang",

        currency: 0,

        statistics: {
            wins: 0,
            losses: 0,
            computerWins: 0,
            computerLosses: 0,
            pvpWins: 0,
            pvpLosses: 0
        },

        ownedMonsters: ["emberfang"],

        team: ["emberfang"],

        inventory: {
            potion: 0,
            superPotion: 0
        },

        cosmetics: {
            owned: [],
            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt: new Date().toISOString()
    });
}

function resetRooms() {

    usernames.forEach(username => {

        const room = getPlayerRoom(username);

        if (room) {

            deleteRoom(room.code);
        }
    });
}

function test(name, callback) {

    try {

        resetRooms();

        callback();

        console.log(`PASS: ${name}`);

        passed++;

    } catch (error) {

        console.error(`FAIL: ${name}`);

        console.error(error.message);

        failed++;
    }
}

console.log("==============================");
console.log("Elemental Arena Multiplayer Tests");
console.log("==============================");

try {

    usernames.forEach(createTestAccount);

    test("Host can create a room", () => {

        const room = createRoom(host);

        assert.strictEqual(room.host, host);

        assert.strictEqual(room.players.length, 1);
    });

    test("Room codes contain six characters", () => {

        const room = createRoom(host);

        assert.match(room.code, /^[A-Z0-9]{6}$/);
    });

    test("Room codes are unique", () => {

        const first = createRoom(host);

        const second = createRoom(guest);

        assert.notStrictEqual(
            first.code,
            second.code
        );
    });

    test("New rooms have waiting status", () => {

        const room = createRoom(host);

        assert.strictEqual(room.status, "waiting");
    });

    test("Room membership is tracked", () => {

        const room = createRoom(host);

        assert.strictEqual(
            getPlayerRoom(host).code,
            room.code
        );

        assert.strictEqual(hasRoom(host), true);
    });

    test("Player can join an existing room", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        assert.strictEqual(room.players.length, 2);
    });

    test("Lowercase room codes are accepted", () => {

        const room = createRoom(host);

        joinRoom(
            guest,
            room.code.toLowerCase()
        );

        assert.strictEqual(room.players.length, 2);
    });

    test("Invalid room codes are rejected", () => {

        assert.throws(() => {

            joinRoom(guest, "BAD");
        });
    });

    test("Nonexistent rooms are rejected", () => {

        assert.throws(() => {

            joinRoom(guest, "000000");
        });
    });

    test("Full rooms reject additional players", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        assert.throws(() => {

            joinRoom(third, room.code);
        });
    });

    test("Player cannot create multiple rooms", () => {

        createRoom(host);

        assert.throws(() => {

            createRoom(host);
        });
    });

    test("Player cannot join their own room twice", () => {

        const room = createRoom(host);

        assert.throws(() => {

            joinRoom(host, room.code);
        });
    });

    test("Player cannot join multiple rooms", () => {

        const first = createRoom(host);

        const second = createRoom(third);

        joinRoom(guest, first.code);

        assert.throws(() => {

            joinRoom(guest, second.code);
        });
    });

    test("Guest can leave without closing room", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        leaveRoom(guest);

        assert.strictEqual(room.players.length, 1);

        assert.strictEqual(hasRoom(guest), false);

        assert.strictEqual(hasRoom(host), true);
    });

    test("Host leaving closes the room", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        leaveRoom(host);

        assert.strictEqual(getRoom(room.code), null);

        assert.strictEqual(hasRoom(guest), false);

        assert.strictEqual(hasRoom(host), false);
    });

    test("Guest can rejoin after leaving", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        leaveRoom(guest);

        joinRoom(guest, room.code);

        assert.strictEqual(room.players.length, 2);
    });

    test("Host cannot start without an opponent", () => {

        createRoom(host);

        assert.throws(() => {

            validateRoomStart(host);
        });
    });

    test("Guest cannot start the battle", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        assert.throws(() => {

            validateRoomStart(guest);
        });
    });

    test("Host can validate a full room", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        const validated = validateRoomStart(host);

        assert.strictEqual(validated.code, room.code);
    });

    test("Room state correctly identifies host", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        const state = getRoomState(room, host);

        assert.strictEqual(state.isHost, true);

        assert.strictEqual(state.canStart, true);
    });

    test("Room state correctly identifies guest", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        const state = getRoomState(room, guest);

        assert.strictEqual(state.isHost, false);

        assert.strictEqual(state.canStart, false);
    });

    test("Nonmembers cannot retrieve room state", () => {

        const room = createRoom(host);

        assert.throws(() => {

            getRoomState(room, third);
        });
    });

    test("Room state includes player teams", () => {

        const room = createRoom(host);

        const state = getRoomState(room, host);

        assert.strictEqual(
            state.players[0].team[0].id,
            "emberfang"
        );
    });

    test("Expired rooms are removed", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        room.updatedAt =
            Date.now() - 16 * 60 * 1000;

        cleanupExpiredRooms();

        assert.strictEqual(getRoom(room.code), null);

        assert.strictEqual(hasRoom(host), false);

        assert.strictEqual(hasRoom(guest), false);
    });

    test("Players in active battles cannot create rooms", () => {

        startComputerBattle(host, "easy");

        try {

            assert.throws(() => {

                createRoom(host);
            });

        } finally {

            forfeitPlayerBattle(host);
        }
    });

    test("Players in active battles cannot join rooms", () => {

        const room = createRoom(host);

        startComputerBattle(guest, "easy");

        try {

            assert.throws(() => {

                joinRoom(guest, room.code);
            });

        } finally {

            forfeitPlayerBattle(guest);
        }
    });

} finally {

    resetRooms();

    usernames.forEach(username => {

        const accountPath = path.join(
            ACCOUNTS_DIR,
            `${username}.json`
        );

        if (fs.existsSync(accountPath)) {

            fs.unlinkSync(accountPath);
        }
    });
}

console.log("==============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("==============================");

if (failed > 0) {

    process.exitCode = 1;
}