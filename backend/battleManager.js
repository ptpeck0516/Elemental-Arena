const crypto = require("crypto");
const path = require("path");

// ================================
// STORAGE
// ================================

const {
    DATA_DIR,
    readJSON
} = require("./storage");

// ================================
// ACCOUNT MANAGEMENT
// ================================

const {
    getAccount,
    recordBattleResult,
    consumeBattleItem
} = require("./accounts");

// ================================
// BATTLE ENGINE
// ================================

const {
    createBattle,
    submitAction,
    validateAction,
    forfeitBattle,
    disconnectBattle
} = require("./battleEngine");

// ================================
// COMPUTER AI
// ================================

const {
    chooseComputerAction,
    generateComputerTeam
} = require("./computerAI");

// ================================
// BATTLE STORAGE AND CONFIGURATION
// ================================

const battles = new Map();

const playerBattles = new Map();

const DIFFICULTIES = [
    "easy",
    "normal",
    "hard"
];

const DISCONNECT_TIMEOUT = 10000;

// ================================
// BATTLE UTILITIES
// ================================

function getMonsters() {

    return readJSON(
        path.join(DATA_DIR, "monsters.json")
    );
}

function generateBattleId() {

    return crypto.randomBytes(16).toString("hex");
}

function getBattle(battleId) {

    return battles.get(battleId) || null;
}

function getPlayerBattle(username) {

    const battleId = playerBattles.get(
        username.toLowerCase()
    );

    if (!battleId) {

        return null;
    }

    return getBattle(battleId);
}

function hasActiveBattle(username) {

    const battle = getPlayerBattle(username);

    return Boolean(
        battle &&
        battle.status === "active"
    );
}

// ================================
// COMPLETED BATTLE CLEANUP
// ================================

function removeCompletedBattle(username) {

    const battle = getPlayerBattle(username);

    if (!battle || battle.status !== "finished") {

        return;
    }

    flushBattlePersistence(battle);

    playerBattles.delete(
        username.toLowerCase()
    );

    // Keep the battle available if another
    // participant still references it.
    const stillReferenced = Array.from(
        playerBattles.values()
    ).includes(battle.id);

    if (!stillReferenced) {

        battles.delete(battle.id);
    }
}

// ================================
// COMPUTER INVENTORY
// ================================

function getComputerInventory(difficulty) {

    if (difficulty === "hard") {

        return {
            potion: 1,
            superPotion: 1
        };
    }

    return {
        potion: 0,
        superPotion: 0
    };
}

// ================================
// BATTLE ITEM PERSISTENCE
// ================================

function savePendingBattleItems(battle) {

    if (!Array.isArray(battle.pendingItems)) {

        battle.pendingItems = [];
    }

    while (battle.pendingItems.length > 0) {

        const pendingItem = battle.pendingItems[0];

        consumeBattleItem(
            pendingItem.username,
            battle.id,
            pendingItem.turn,
            pendingItem.itemId
        );

        // Remove the pending item only after
        // its consumption is successfully saved.
        battle.pendingItems.shift();
    }
}

// ================================
// BATTLE RESULT PERSISTENCE
// ================================

function saveBattleResults(battle) {

    savePendingBattleItems(battle);

    if (
        battle.status !== "finished" ||
        battle.resultsSaved
    ) {

        return;
    }

    // Accidental disconnections do not count
    // as wins, losses, or rewarded battles.
    if (battle.finishReason === "disconnect") {

        battle.resultsSaved = true;

        battle.updatedAt = Date.now();

        return;
    }

    // Computer battles contain one human player.
    // Multiplayer battles contain two.
    const humanPlayerCount =
        battle.mode === "computer" ? 1 : 2;

    for (
        let playerIndex = 0;
        playerIndex < humanPlayerCount;
        playerIndex++
    ) {

        const player = battle.players[playerIndex];

        let outcome;

        if (battle.winner === null) {

            outcome = "draw";

        } else if (battle.winner === playerIndex) {

            outcome = "win";

        } else {

            outcome = "loss";
        }

        const reward =
            outcome === "win" ? battle.reward : 0;

        recordBattleResult(

            player.username,

            {
                battleId: battle.id,

                mode: battle.mode,

                outcome: outcome,

                reward: reward,

                reason: battle.finishReason
            }
        );
    }

    battle.resultsSaved = true;

    battle.updatedAt = Date.now();
}

// ================================
// FLUSH BATTLE PERSISTENCE
// ================================

function flushBattlePersistence(battle) {

    savePendingBattleItems(battle);

    if (battle.status === "finished") {

        saveBattleResults(battle);
    }
}

// ================================
// ACCOUNT TEAM VALIDATION
// ================================

function validateAccountTeam(account) {

    if (
        !Array.isArray(account.team) ||
        account.team.length < 1 ||
        account.team.length > 3
    ) {

        throw new Error(
            "Your battle team must contain between one and three monsters."
        );
    }

    if (!account.team.includes(account.starter)) {

        throw new Error(
            "Your starter must be part of your team."
        );
    }

    if (
        !account.team.every(id =>
            account.ownedMonsters.includes(id)
        )
    ) {

        throw new Error(
            "Your team contains an unowned monster."
        );
    }

    if (
        new Set(account.team).size !==
        account.team.length
    ) {

        throw new Error(
            "Your team contains duplicate monsters."
        );
    }
}

// ================================
// START COMPUTER BATTLE
// ================================

function startComputerBattle(
    username,
    difficulty = "normal"
) {

    if (!DIFFICULTIES.includes(difficulty)) {

        throw new Error(
            "Invalid difficulty."
        );
    }

    if (hasActiveBattle(username)) {

        throw new Error(
            "You are already participating in a battle."
        );
    }

    const account = getAccount(username);

    validateAccountTeam(account);

    const monsters = getMonsters();

    const computerTeam = generateComputerTeam(
        account.team,
        monsters
    );

    const battle = createBattle(

        {
            username: account.username,

            team: account.team,

            inventory: account.inventory
        },

        {
            username: "Computer",

            team: computerTeam,

            inventory: getComputerInventory(
                difficulty
            )
        },

        monsters,

        "computer"
    );

    removeCompletedBattle(username);

    battle.id = generateBattleId();

    battle.difficulty = difficulty;

    battle.updatedAt = Date.now();

    battle.resultsSaved = false;

    battle.pendingItems = [];

    battle.revision = 0;

    battle.equippedBackground =
        account.cosmetics?.equippedBackground ||
        "default";

    battles.set(
        battle.id,
        battle
    );

    playerBattles.set(
        account.username.toLowerCase(),
        battle.id
    );

    return battle;
}

// ================================
// START MULTIPLAYER BATTLE
// ================================

function startMultiplayerBattle(
    hostUsername,
    guestUsername
) {

    if (
        hostUsername.toLowerCase() ===
        guestUsername.toLowerCase()
    ) {

        throw new Error(
            "You cannot battle yourself."
        );
    }

    if (
        hasActiveBattle(hostUsername) ||
        hasActiveBattle(guestUsername)
    ) {

        throw new Error(
            "One of the players is already in a battle."
        );
    }

    const hostAccount = getAccount(hostUsername);

    const guestAccount = getAccount(guestUsername);

    validateAccountTeam(hostAccount);

    validateAccountTeam(guestAccount);

    const monsters = getMonsters();

    const battle = createBattle(

        {
            username: hostAccount.username,

            team: hostAccount.team,

            inventory: hostAccount.inventory
        },

        {
            username: guestAccount.username,

            team: guestAccount.team,

            inventory: guestAccount.inventory
        },

        monsters,

        "pvp"
    );

    removeCompletedBattle(hostUsername);

    removeCompletedBattle(guestUsername);

    battle.id = generateBattleId();

    battle.difficulty = null;

    battle.updatedAt = Date.now();

    battle.resultsSaved = false;

    battle.pendingItems = [];

    battle.revision = 0;

    // Each multiplayer participant has an
    // independent connection heartbeat.
    const now = Date.now();

    battle.lastHeartbeat = [
        now,
        now
    ];

    battle.disconnectedPlayers = [];

    // Each participant may equip a different
    // arena background.
    battle.backgrounds = [

        hostAccount.cosmetics?.equippedBackground ||
        "default",

        guestAccount.cosmetics?.equippedBackground ||
        "default"
    ];

    battles.set(
        battle.id,
        battle
    );

    playerBattles.set(
        hostAccount.username.toLowerCase(),
        battle.id
    );

    playerBattles.set(
        guestAccount.username.toLowerCase(),
        battle.id
    );

    return battle;
}

// ================================
// PLAYER IDENTIFICATION
// ================================

function getPlayerIndex(battle, username) {

    const normalizedUsername =
        username.toLowerCase();

    // Computer battles only allow the
    // human participant to access them.
    if (battle.mode === "computer") {

        return battle.players[0]
            .username.toLowerCase() ===
            normalizedUsername

            ? 0

            : -1;
    }

    return battle.players.findIndex(

        player =>

            player.username.toLowerCase() ===
            normalizedUsername
    );
}

// ================================
// PLAYER HEARTBEAT
// ================================

function updatePlayerHeartbeat(battle, username) {

    const playerIndex = getPlayerIndex(
        battle,
        username
    );

    if (playerIndex === -1) {

        throw new Error(
            "You are not participating in this battle."
        );
    }

    if (
        battle.mode !== "pvp" ||
        battle.status !== "active"
    ) {

        return;
    }

    // Prevent a late heartbeat from reviving
    // a battle whose connection has expired.
    checkDisconnectedPlayers();

    if (battle.status !== "active") {

        return;
    }

    if (!Array.isArray(battle.lastHeartbeat)) {

        const now = Date.now();

        battle.lastHeartbeat = [
            now,
            now
        ];
    }

    battle.lastHeartbeat[playerIndex] = Date.now();
}

// ================================
// DISCONNECT DETECTION
// ================================

function checkDisconnectedPlayers(
    now = Date.now()
) {

    let disconnectedBattles = 0;

    for (const battle of battles.values()) {

        // Computer battles do not use
        // multiplayer connection monitoring.
        if (
            battle.mode !== "pvp" ||
            battle.status !== "active" ||
            !Array.isArray(battle.lastHeartbeat)
        ) {

            continue;
        }

        const disconnectedPlayers = [];

        battle.lastHeartbeat.forEach(

            (lastHeartbeat, playerIndex) => {

                if (
                    now - lastHeartbeat >=
                    DISCONNECT_TIMEOUT
                ) {

                    disconnectedPlayers.push(
                        playerIndex
                    );
                }
            }
        );

        if (disconnectedPlayers.length === 0) {

            continue;
        }

        battle.disconnectedPlayers =
            disconnectedPlayers;

        // End the battle without declaring
        // a winner or awarding currency.
        disconnectBattle(battle);

        battle.revision =
            (battle.revision || 0) + 1;

        battle.updatedAt = now;

        disconnectedBattles++;

        try {

            flushBattlePersistence(battle);

        } catch (error) {

            console.error(

                "Unable to save disconnected battle:",

                error.message
            );
        }
    }

    return disconnectedBattles;
}

// ================================
// PUBLIC BATTLE STATE
// ================================

function getBattleState(battle, username) {

    const playerIndex = getPlayerIndex(
        battle,
        username
    );

    if (playerIndex === -1) {

        throw new Error(
            "You are not participating in this battle."
        );
    }

    flushBattlePersistence(battle);

    const account = getAccount(username);

    const equippedBackground =
        battle.mode === "pvp"

            ? battle.backgrounds?.[playerIndex] ||
              "default"

            : battle.equippedBackground ||
              "default";

    return {

        id: battle.id,

        mode: battle.mode,

        difficulty: battle.difficulty,

        turn: battle.turn,

        revision: battle.revision || 0,

        status: battle.status,

        winner: battle.winner,

        finishReason: battle.finishReason,

        disconnectedPlayers:
            battle.disconnectedPlayers || [],

        reward: battle.reward,

        playerIndex: playerIndex,

        currency: account.currency,

        equippedBackground: equippedBackground,

        players: battle.players.map(

            (player, index) => ({

                username: player.username,

                team: player.team,

                activeIndex: player.activeIndex,

                // Only expose the requesting
                // player's inventory.
                inventory: index === playerIndex

                    ? player.inventory

                    : undefined,

                // Reveal whether an action was
                // selected, but not the action itself.
                actionSelected:
                    player.action !== null
            })
        ),

        log: battle.log,

        events: battle.events,

        resultsSaved: battle.resultsSaved
    };
}

// ================================
// COMPUTER BATTLE ACTIONS
// ================================

function submitComputerAction(
    username,
    battleId,
    action,
    expectedTurn
) {

    const battle = getBattle(battleId);

    if (!battle) {

        throw new Error(
            "Battle not found."
        );
    }

    if (battle.mode !== "computer") {

        throw new Error(
            "Invalid battle mode."
        );
    }

    const playerIndex = getPlayerIndex(
        battle,
        username
    );

    if (playerIndex !== 0) {

        throw new Error(
            "You are not participating in this battle."
        );
    }

    flushBattlePersistence(battle);

    if (battle.status !== "active") {

        throw new Error(
            "This battle has already ended."
        );
    }

    if (
        !Number.isInteger(expectedTurn) ||
        expectedTurn !== battle.turn
    ) {

        throw new Error(
            "Your battle state is outdated. Refresh the battle."
        );
    }

    if (
        battle.players[0].action !== null ||
        battle.players[1].action !== null
    ) {

        throw new Error(
            "An action has already been selected."
        );
    }

    const validation = validateAction(
        battle,
        0,
        action
    );

    if (!validation.valid) {

        throw new Error(validation.message);
    }

    // Confirm the player still owns the item.
    if (action.type === "item") {

        const account = getAccount(username);

        if (
            !Number.isInteger(
                account.inventory[action.itemId]
            ) ||
            account.inventory[action.itemId] <= 0
        ) {

            throw new Error(
                "You no longer own this item."
            );
        }
    }

    // The computer selects its action before
    // the human action is submitted.
    const computerAction = chooseComputerAction(

        battle,

        1,

        battle.difficulty
    );

    const computerValidation = validateAction(

        battle,

        1,

        computerAction
    );

    if (!computerValidation.valid) {

        throw new Error(
            computerValidation.message
        );
    }

    const completedTurn = battle.turn;

    const playerResult = submitAction(

        battle,

        0,

        action
    );

    if (!playerResult.valid) {

        throw new Error(
            playerResult.message
        );
    }

    const computerResult = submitAction(

        battle,

        1,

        computerAction
    );

    if (!computerResult.valid) {

        battle.players[0].action = null;

        throw new Error(
            computerResult.message
        );
    }

    if (computerResult.resolved) {

        battle.revision =
            (battle.revision || 0) + 1;

        // Persist items consumed by the human.
        // Computer items are not account items.
        battle.events.forEach(event => {

            if (
                event.type === "heal" &&
                event.playerIndex === 0
            ) {

                battle.pendingItems.push({

                    username:
                        battle.players[0].username,

                    turn: completedTurn,

                    itemId: event.itemId
                });
            }
        });
    }

    battle.updatedAt = Date.now();

    flushBattlePersistence(battle);

    return getBattleState(
        battle,
        username
    );
}

// ================================
// MULTIPLAYER BATTLE ACTIONS
// ================================

function submitMultiplayerAction(
    username,
    battleId,
    action,
    expectedTurn
) {

    const battle = getBattle(battleId);

    if (!battle) {

        throw new Error(
            "Battle not found."
        );
    }

    if (battle.mode !== "pvp") {

        throw new Error(
            "Invalid battle mode."
        );
    }

    const playerIndex = getPlayerIndex(
        battle,
        username
    );

    if (playerIndex === -1) {

        throw new Error(
            "You are not participating in this battle."
        );
    }

    // Check for expired connections before
    // accepting a new player action.
    checkDisconnectedPlayers();

    updatePlayerHeartbeat(
        battle,
        username
    );

    flushBattlePersistence(battle);

    if (battle.status !== "active") {

        throw new Error(
            "This battle has already ended."
        );
    }

    if (
        !Number.isInteger(expectedTurn) ||
        expectedTurn !== battle.turn
    ) {

        throw new Error(
            "Your battle state is outdated. Refresh the battle."
        );
    }

    const player = battle.players[playerIndex];

    if (player.action !== null) {

        throw new Error(
            "You have already selected an action this turn."
        );
    }

    const validation = validateAction(

        battle,

        playerIndex,

        action
    );

    if (!validation.valid) {

        throw new Error(
            validation.message
        );
    }

    // Confirm inventory ownership.
    if (action.type === "item") {

        const account = getAccount(username);

        if (
            !Number.isInteger(
                account.inventory[action.itemId]
            ) ||
            account.inventory[action.itemId] <= 0
        ) {

            throw new Error(
                "You no longer own this item."
            );
        }
    }

    const completedTurn = battle.turn;

    const result = submitAction(

        battle,

        playerIndex,

        action
    );

    if (!result.valid) {

        throw new Error(
            result.message
        );
    }

    // The battle engine only resolves the turn
    // after both participants select an action.
    if (result.resolved) {

        battle.revision =
            (battle.revision || 0) + 1;

        // Persist consumed items for either
        // multiplayer participant.
        battle.events.forEach(event => {

            if (event.type === "heal") {

                const itemOwner =
                    battle.players[event.playerIndex];

                battle.pendingItems.push({

                    username: itemOwner.username,

                    turn: completedTurn,

                    itemId: event.itemId
                });
            }
        });
    }

    battle.updatedAt = Date.now();

    flushBattlePersistence(battle);

    return getBattleState(
        battle,
        username
    );
}

// ================================
// UNIFIED BATTLE ACTION HANDLER
// ================================

function submitBattleAction(
    username,
    battleId,
    action,
    expectedTurn
) {

    const battle = getBattle(battleId);

    if (!battle) {

        throw new Error(
            "Battle not found."
        );
    }

    if (battle.mode === "computer") {

        return submitComputerAction(

            username,

            battleId,

            action,

            expectedTurn
        );
    }

    if (battle.mode === "pvp") {

        return submitMultiplayerAction(

            username,

            battleId,

            action,

            expectedTurn
        );
    }

    throw new Error(
        "Invalid battle mode."
    );
}

// ================================
// INTENTIONAL BATTLE FORFEIT
// ================================

function forfeitPlayerBattle(username) {

    const battle = getPlayerBattle(username);

    if (!battle) {

        return null;
    }

    // An expired connection must not be
    // converted into an intentional forfeit.
    checkDisconnectedPlayers();

    const playerIndex = getPlayerIndex(
        battle,
        username
    );

    if (playerIndex === -1) {

        throw new Error(
            "You are not participating in this battle."
        );
    }

    if (battle.status === "finished") {

        flushBattlePersistence(battle);

        return null;
    }

    // Save any outstanding item consumption
    // before ending the battle.
    flushBattlePersistence(battle);

    forfeitBattle(
        battle,
        playerIndex
    );

    battle.revision =
        (battle.revision || 0) + 1;

    battle.updatedAt = Date.now();

    flushBattlePersistence(battle);

    return getBattleState(
        battle,
        username
    );
}

// ================================
// EXPORTS
// ================================

module.exports = {

    DISCONNECT_TIMEOUT,

    getBattle,
    getPlayerBattle,
    getPlayerIndex,
    hasActiveBattle,

    startComputerBattle,
    startMultiplayerBattle,

    getBattleState,

    submitComputerAction,
    submitMultiplayerAction,
    submitBattleAction,

    updatePlayerHeartbeat,
    checkDisconnectedPlayers,

    forfeitPlayerBattle,

    saveBattleResults,
    flushBattlePersistence
};