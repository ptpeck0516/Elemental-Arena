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

module.exports = {
    getAccounts,
    findAccount,
    getAccount,
    saveAccount,
    createAccount,
    authenticateAccount,
    calculateWinRate,
    getLeaderboard
};