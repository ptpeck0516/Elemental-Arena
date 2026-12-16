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

    if (battle && battle.status === "finished") {
        battles.delete(battle.id);

        playerBattles.delete(
            username.toLowerCase()
        );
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

    removeCompletedBattle(username);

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

    battle.resultsSaved = false;

    battle.equippedBackground =
        account.cosmetics.equippedBackground;

    battles.set(battle.id, battle);

    playerBattles.set(
        username.toLowerCase(),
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

    return {
        id: battle.id,

        mode: battle.mode,

        difficulty: battle.difficulty,

        turn: battle.turn,

        status: battle.status,

        winner: battle.winner,

        finishReason: battle.finishReason,

        reward: battle.reward,

        playerIndex: playerIndex,

        equippedBackground:
            battle.equippedBackground || "default",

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

    // Validate the player's action before processing
    const validation = validateAction(
        battle,
        0,
        action
    );

    if (!validation.valid) {
        throw new Error(validation.message);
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

    // Submit player action
    const playerResult = submitAction(
        battle,
        0,
        action
    );

    if (!playerResult.valid) {
        throw new Error(playerResult.message);
    }

    // Submit computer action and resolve the turn
    const computerResult = submitAction(
        battle,
        1,
        computerAction
    );

    if (!computerResult.valid) {
        battle.players[0].action = null;

        throw new Error(computerResult.message);
    }

    battle.updatedAt = Date.now();

    return getBattleState(
        battle,
        username
    );
}

// Forfeit a player's current battle
function forfeitPlayerBattle(username) {
    const battle = getPlayerBattle(username);

    if (!battle || battle.status !== "active") {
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

    forfeitBattle(
        battle,
        playerIndex
    );

    battle.updatedAt = Date.now();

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
    getBattleState,
    submitComputerAction,

    forfeitPlayerBattle
};