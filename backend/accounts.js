const fs = require("fs");
const path = require("path");

const {
    DATA_DIR,
    ACCOUNTS_DIR,
    readJSON,
    writeJSON
} = require("./storage");

const {
    hashPassword,
    verifyPassword
} = require("./authentication");

const ACCOUNTS_FILE = path.join(
    DATA_DIR,
    "accounts.json"
);

// Get an individual account file path
function getAccountPath(username) {
    return path.join(
        ACCOUNTS_DIR,
        `${username.toLowerCase()}.json`
    );
}

// Retrieve all login records
function getAccounts() {
    return readJSON(ACCOUNTS_FILE);
}

// Find an account login record
function findAccount(username) {
    return getAccounts().find(account =>
        account.username.toLowerCase() ===
        username.toLowerCase()
    );
}

// Load account data
function getAccount(username) {
    const accountPath = getAccountPath(username);

    if (!fs.existsSync(accountPath)) {
        throw new Error("Account not found.");
    }

    return readJSON(accountPath);
}

// Save account data
function saveAccount(account) {
    writeJSON(
        getAccountPath(account.username),
        account
    );
}

// Create a new account
function createAccount(username, password, starter) {
    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        typeof starter !== "string"
    ) {
        throw new Error("Invalid registration information.");
    }

    username = username.trim();

    if (!username || !password || !starter) {
        throw new Error("All required fields must be completed.");
    }

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        throw new Error(
            "Username must contain 3-20 letters, numbers, or underscores."
        );
    }

    if (password.length < 6 || password.length > 128) {
        throw new Error(
            "Password must contain 6-128 characters."
        );
    }

    if (findAccount(username)) {
        throw new Error("That username is already taken.");
    }

    const monsters = readJSON(
        path.join(DATA_DIR, "monsters.json")
    );

    const starterMonster = monsters.find(monster =>
        monster.id === starter &&
        monster.starter === true
    );

    if (!starterMonster) {
        throw new Error("Invalid starter monster.");
    }

    // Create player data
    const account = {
        username: username,

        starter: starter,

        currency: 0,

        statistics: {
            wins: 0,
            losses: 0,

            computerWins: 0,
            computerLosses: 0,

            pvpWins: 0,
            pvpLosses: 0
        },

        ownedMonsters: [
            starter
        ],

        team: [
            starter
        ],

        inventory: {
            potion: 0,
            superPotion: 0,
            speedBoost: 0,
            powerBoost: 0
        },

        cosmetics: {
            owned: [],
            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt: new Date().toISOString()
    };

    // Prepare login record
    const accounts = getAccounts();

    accounts.push({
        username: username,
        password: hashPassword(password)
    });

    // Save individual account
    saveAccount(account);

    // Save login information
    try {
        writeJSON(ACCOUNTS_FILE, accounts);
    } catch (error) {
        fs.unlinkSync(getAccountPath(username));
        throw error;
    }

    return account;
}

// Authenticate an existing account
function authenticateAccount(username, password) {
    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        password.length > 128
    ) {
        return null;
    }

    const account = findAccount(username.trim());

    if (!account) {
        return null;
    }

    if (!verifyPassword(password, account.password)) {
        return null;
    }

    return getAccount(account.username);
}

// Calculate a player's win percentage
function calculateWinRate(wins, losses) {
    const totalBattles = wins + losses;

    if (totalBattles === 0) {
        return 0;
    }

    return Number(
        ((wins / totalBattles) * 100).toFixed(1)
    );
}

// Generate the current leaderboard
function getLeaderboard() {
    const accounts = getAccounts();

    const leaderboard = accounts.map(record => {
        const account = getAccount(record.username);

        const wins = account.statistics.wins;
        const losses = account.statistics.losses;

        return {
            username: account.username,
            starter: account.starter,
            wins: wins,
            losses: losses,
            computerWins: account.statistics.computerWins,
            pvpWins: account.statistics.pvpWins,
            winRate: calculateWinRate(wins, losses)
        };
    });

    // Sort by total wins, highest first
    leaderboard.sort((a, b) => {
        return b.wins - a.wins ||
            a.username.localeCompare(b.username);
    });

    // Assign rankings
    leaderboard.forEach((player, index) => {
        if (
            index > 0 &&
            player.wins === leaderboard[index - 1].wins
        ) {
            player.rank = leaderboard[index - 1].rank;
        } else {
            player.rank = index + 1;
        }
    });

    return leaderboard;
}

// Permanently record a completed battle
function recordBattleResult(username, result) {

    const {
        battleId,
        mode,
        outcome,
        reward,
        reason
    } = result;

    if (
        typeof battleId !== "string" ||
        !battleId
    ) {
        throw new Error("Invalid battle ID.");
    }

    if (!["computer", "pvp"].includes(mode)) {
        throw new Error("Invalid battle mode.");
    }

    if (!["win", "loss", "draw"].includes(outcome)) {
        throw new Error("Invalid battle outcome.");
    }

    if (!Number.isInteger(reward) || reward < 0) {
        throw new Error("Invalid battle reward.");
    }

    if (outcome !== "win" && reward !== 0) {
        throw new Error(
            "Only winning players may receive rewards."
        );
    }

    const account = getAccount(username);

    // Support accounts created before battle history
    if (!Array.isArray(account.battleHistory)) {
        account.battleHistory = [];
    }

    // Prevent duplicate rewards and statistics
    const existingResult = account.battleHistory.find(
        entry => entry.battleId === battleId
    );

    if (existingResult) {

        return {
            account: account,
            alreadyRecorded: true
        };
    }

    // Update overall statistics
    if (outcome === "win") {

        account.statistics.wins++;

        account.currency += reward;

        if (mode === "computer") {
            account.statistics.computerWins++;
        }

        if (mode === "pvp") {
            account.statistics.pvpWins++;
        }

    } else if (outcome === "loss") {

        account.statistics.losses++;

        if (mode === "computer") {
            account.statistics.computerLosses++;
        }

        if (mode === "pvp") {
            account.statistics.pvpLosses++;
        }
    }

    // Save the completed battle in account history
    account.battleHistory.push({
        battleId: battleId,

        mode: mode,

        outcome: outcome,

        reward: reward,

        reason: reason,

        completedAt: new Date().toISOString()
    });

    // Persist the account
    saveAccount(account);

    return {
        account: account,
        alreadyRecorded: false
    };
}

// Permanently consume an inventory item
function consumeBattleItem(
    username,
    battleId,
    turn,
    itemId
) {

    const allowedItems = [
        "potion",
        "superPotion"
    ];

    if (!allowedItems.includes(itemId)) {
        throw new Error("Invalid battle item.");
    }

    const account = getAccount(username);

    // Track item consumption to prevent duplicate deductions
    if (!Array.isArray(account.battleItemHistory)) {
        account.battleItemHistory = [];
    }

    const consumptionId =
        `${battleId}:${turn}:${itemId}`;

    const alreadyConsumed =
        account.battleItemHistory.includes(
            consumptionId
        );

    if (alreadyConsumed) {
        return account;
    }

    if (
        !Number.isInteger(account.inventory[itemId]) ||
        account.inventory[itemId] <= 0
    ) {
        throw new Error(
            "You do not own this item."
        );
    }

    account.inventory[itemId]--;

    account.battleItemHistory.push(
        consumptionId
    );

    saveAccount(account);

    return account;
}

module.exports = {
    getAccounts,
    findAccount,
    getAccount,
    saveAccount,

    createAccount,
    authenticateAccount,

    calculateWinRate,
    getLeaderboard,

    recordBattleResult,
    consumeBattleItem
};