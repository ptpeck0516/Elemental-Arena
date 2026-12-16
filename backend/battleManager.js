const crypto = require("crypto");
const path = require("path");

const {
    DATA_DIR,
    readJSON
} = require("./storage");

const {
    getAccount,
    recordBattleResult,
    consumeBattleItem
} = require("./accounts");

const {
    createBattle,
    submitAction,
    validateAction,
    forfeitBattle
} = require("./battleEngine");

const {
    chooseComputerAction,
    generateComputerTeam
} = require("./computerAI");

// Store battles in server memory
const battles = new Map();

// Associate usernames with their current battle
const playerBattles = new Map();

// Supported difficulty levels
const DIFFICULTIES = [
    "easy",
    "normal",
    "hard"
];

// Load monster definitions
function getMonsters() {
    return readJSON(
        path.join(DATA_DIR, "monsters.json")
    );
}

// Generate a unique battle ID
function generateBattleId() {
    return crypto.randomBytes(16).toString("hex");
}

// Retrieve a player's current battle
function getPlayerBattle(username) {
    const battleId = playerBattles.get(
        username.toLowerCase()
    );

    if (!battleId) {
        return null;
    }

    return battles.get(battleId) || null;
}

// Retrieve a battle by ID
function getBattle(battleId) {
    return battles.get(battleId) || null;
}

// Determine whether a player is in an active battle
function hasActiveBattle(username) {
    const battle = getPlayerBattle(username);

    return battle !== null &&
        battle.status === "active";
}

// Remove a completed computer battle
function removeCompletedBattle(username) {

    const battle = getPlayerBattle(username);

    if (!battle || battle.status !== "finished") {
        return;
    }

    flushBattlePersistence(battle);

    playerBattles.delete(
        username.toLowerCase()
    );

    const stillReferenced = Array.from(
        playerBattles.values()
    ).includes(battle.id);

    if (!stillReferenced) {

        battles.delete(battle.id);
    }
}

// Determine computer inventory based on difficulty
function getComputerInventory(difficulty) {
    switch (difficulty) {

        case "hard":
            return {
                potion: 1,
                superPotion: 1
            };

        case "normal":
            return {
                potion: 0,
                superPotion: 0
            };

        case "easy":
        default:
            return {
                potion: 0,
                superPotion: 0
            };
    }
}

// Save pending inventory consumption
function savePendingBattleItems(battle) {

    if (!Array.isArray(battle.pendingItems)) {
        battle.pendingItems = [];
    }

    while (battle.pendingItems.length > 0) {

        const item = battle.pendingItems[0];

        consumeBattleItem(
            item.username,
            battle.id,
            item.turn,
            item.itemId
        );

        // Remove only after successful persistence
        battle.pendingItems.shift();
    }
}

// Save a completed battle's results
function saveBattleResults(battle) {

    // Save any outstanding item deductions first
    savePendingBattleItems(battle);

    if (battle.status !== "finished") {
        return false;
    }

    if (battle.resultsSaved) {
        return true;
    }

    const participantCount =
        battle.mode === "computer" ? 1 : 2;

    for (
        let playerIndex = 0;
        playerIndex < participantCount;
        playerIndex++
    ) {

        const player = battle.players[playerIndex];

        let outcome = "draw";

        let reward = 0;

        if (battle.winner !== null) {

            if (battle.winner === playerIndex) {

                outcome = "win";

                reward = battle.reward;

            } else {

                outcome = "loss";
            }
        }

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

    return true;
}

// Retry outstanding account updates
function flushBattlePersistence(battle) {

    savePendingBattleItems(battle);

    if (battle.status === "finished") {
        saveBattleResults(battle);
    }
}

function validateAccountTeam(account) {

    if (
        !Array.isArray(account.team) ||
        account.team.length < 1 ||
        account.team.length > 3
    ) {

        throw new Error("Invalid battle team.");
    }

    if (!account.team.includes(account.starter)) {

        throw new Error(
            "Your starter must be part of your team."
        );
    }

    if (!account.team.every(id =>
        account.ownedMonsters.includes(id)
    )) {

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

// Start a new computer battle
function startComputerBattle(
    username,
    difficulty = "normal"
) {
    if (!DIFFICULTIES.includes(difficulty)) {
        throw new Error("Invalid difficulty level.");
    }

    if (hasActiveBattle(username)) {
        throw new Error(
            "You are already participating in a battle."
        );
    }

    function removeCompletedBattle(username) {

    const battle = getPlayerBattle(username);

    if (battle && battle.status === "finished") {

        // Never discard unsaved results
        flushBattlePersistence(battle);

        battles.delete(battle.id);

        playerBattles.delete(
            username.toLowerCase()
        );
    }
}

    const account = getAccount(username);

    const monsters = getMonsters();

    // Validate the player's team
    if (
        !Array.isArray(account.team) ||
        account.team.length < 1 ||
        account.team.length > 3
    ) {
        throw new Error("Invalid battle team.");
    }

    if (!account.team.includes(account.starter)) {
        throw new Error(
            "Your starter must be part of your team."
        );
    }

    const ownsEntireTeam = account.team.every(id =>
        account.ownedMonsters.includes(id)
    );

    if (!ownsEntireTeam) {
        throw new Error(
            "Your team contains an unowned monster."
        );
    }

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
            inventory: getComputerInventory(difficulty)
        },

        monsters,

        "computer"
    );

    battle.id = generateBattleId();

    battle.difficulty = difficulty;

    battle.updatedAt = Date.now();

    battle.pendingItems = [];

    battle.equippedBackground =
        account.cosmetics.equippedBackground;

    battles.set(battle.id, battle);

    playerBattles.set(
        username.toLowerCase(),
        battle.id
    );

    return battle;
}

// Create a live player-versus-player battle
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

    battle.backgrounds = [
        hostAccount.cosmetics.equippedBackground,
        guestAccount.cosmetics.equippedBackground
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

// Verify that a user belongs to a battle
function getPlayerIndex(battle, username) {
    if (battle.mode === "computer") {
        return battle.players[0].username.toLowerCase()
            === username.toLowerCase()
            ? 0
            : -1;
    }

    return battle.players.findIndex(player =>
        player.username.toLowerCase() ===
        username.toLowerCase()
    );
}

// Generate a safe battle response for the browser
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

        reward: battle.reward,

        playerIndex: playerIndex,

        currency: account.currency,

        equippedBackground: equippedBackground,

        players: battle.players.map(
            (player, index) => ({

                username: player.username,

                team: player.team,

                activeIndex: player.activeIndex,

                inventory: index === playerIndex

                    ? player.inventory

                    : undefined,

                actionSelected:
                    player.action !== null
            })
        ),

        log: battle.log,

        events: battle.events,

        resultsSaved: battle.resultsSaved
    };
}

// Submit a player's computer battle action
function submitComputerAction(
    username,
    battleId,
    action,
    expectedTurn
) {

    const battle = getBattle(battleId);

    if (!battle) {
        throw new Error("Battle not found.");
    }

    if (battle.mode !== "computer") {
        throw new Error("Invalid battle mode.");
    }

    if (getPlayerIndex(battle, username) !== 0) {
        throw new Error(
            "You are not participating in this battle."
        );
    }

    // Resolve outstanding persistence before another turn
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

    if (battle.players.some(player =>
        player.action !== null
    )) {
        throw new Error(
            "An action is already being processed."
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

    // Verify that the item still exists in permanent storage
    if (action.type === "item") {

        const account = getAccount(username);

        if (account.inventory[action.itemId] <= 0) {
            throw new Error(
                "You no longer own this item."
            );
        }
    }

    // Computer chooses without seeing the player's action
    const computerAction = chooseComputerAction(
        battle,
        1,
        battle.difficulty
    );

    if (!computerAction) {
        throw new Error(
            "Computer could not select an action."
        );
    }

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
        throw new Error(playerResult.message);
    }

    const computerResult = submitAction(
        battle,
        1,
        computerAction
    );

    if (!computerResult.valid) {

        battle.players[0].action = null;

        throw new Error(computerResult.message);
    }

    // Record items that were actually used during this turn
    battle.events.forEach(event => {

        if (
            event.type === "heal" &&
            event.playerIndex === 0
        ) {

            battle.pendingItems.push({
                username: username,

                turn: completedTurn,

                itemId: event.itemId
            });
        }
    });

    battle.updatedAt = Date.now();

    // Save consumed items and completed battle results
    flushBattlePersistence(battle);

    return getBattleState(
        battle,
        username
    );
}

// Submit an action during a multiplayer battle
function submitMultiplayerAction(
    username,
    battleId,
    action,
    expectedTurn
) {

    const battle = getBattle(battleId);

    if (!battle) {

        throw new Error("Battle not found.");
    }

    if (battle.mode !== "pvp") {

        throw new Error("Invalid battle mode.");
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

        throw new Error(validation.message);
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

        throw new Error(result.message);
    }

    // Only process events when both players
    // have submitted their actions.
    if (result.resolved) {

        battle.revision =
            (battle.revision || 0) + 1;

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

function submitBattleAction(
    username,
    battleId,
    action,
    expectedTurn
) {

    const battle = getBattle(battleId);

    if (!battle) {

        throw new Error("Battle not found.");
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

    throw new Error("Invalid battle mode.");
}

// Forfeit a player's current battle
function forfeitPlayerBattle(username) {

    const battle = getPlayerBattle(username);

    if (!battle) {
        return null;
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

    if (battle.status !== "active") {

        // Retry saving a previously completed battle
        flushBattlePersistence(battle);

        return null;
    }

    flushBattlePersistence(battle);

    forfeitBattle(
        battle,
        playerIndex
    );

    battle.revision =
    (battle.revision || 0) + 1;

    battle.updatedAt = Date.now();

    // Permanently record the loss
    flushBattlePersistence(battle);

    return getBattleState(
        battle,
        username
    );
}

module.exports = {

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

    forfeitPlayerBattle,

    saveBattleResults,
    flushBattlePersistence
};