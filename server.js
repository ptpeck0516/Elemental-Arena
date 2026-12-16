const express = require("express");
const path = require("path");

// Storage
const {
    initializeStorage,
    DATA_DIR,
    readJSON
} = require("./backend/storage");

// Account management
const {
    createAccount,
    authenticateAccount,
    getAccount,
    saveAccount,
    getLeaderboard,
    calculateWinRate
} = require("./backend/accounts");

// Authentication
const {
    createSession,
    deleteSession,
    requireAuth
} = require("./backend/authentication");

// Battle management
const {
    getBattle,
    getPlayerBattle,
    getBattleState,
    startComputerBattle,
    submitComputerAction,
    forfeitPlayerBattle
} = require("./backend/battleManager");

const app = express();

const PORT = process.env.PORT || 3000;

// ================================
// SERVER INITIALIZATION
// ================================

initializeStorage();

// Middleware
app.use(express.json());

app.use(express.urlencoded({
    extended: true
}));

// Serve public website files
app.use(express.static(
    path.join(__dirname, "public")
));

// ================================
// SERVER HEALTH
// ================================

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Elemental Arena server is running."
    });
});

// ================================
// MONSTER API
// ================================

// Get available starter monsters
app.get("/api/starters", (req, res) => {
    try {
        const monsters = readJSON(
            path.join(DATA_DIR, "monsters.json")
        );

        const starters = monsters.filter(
            monster => monster.starter === true
        );

        res.json({
            success: true,
            starters: starters
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to load starter monsters."
        });
    }
});

// Get all monster definitions
app.get("/api/monsters", requireAuth, (req, res) => {
    try {
        const monsters = readJSON(
            path.join(DATA_DIR, "monsters.json")
        );

        res.json({
            success: true,
            monsters: monsters
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to load monsters."
        });
    }
});

// ================================
// AUTHENTICATION API
// ================================

// Register a new account
app.post("/api/register", (req, res) => {
    try {
        const {
            username,
            password,
            starter
        } = req.body;

        const account = createAccount(
            username,
            password,
            starter
        );

        const token = createSession(
            account.username
        );

        res.status(201).json({
            success: true,
            message: "Account created successfully.",
            token: token,
            account: account
        });

    } catch (error) {
        console.error(error);

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

// Log into an existing account
app.post("/api/login", (req, res) => {
    try {
        const {
            username,
            password
        } = req.body;

        const account = authenticateAccount(
            username,
            password
        );

        if (!account) {
            return res.status(401).json({
                success: false,
                message: "Incorrect username or password."
            });
        }

        const token = createSession(
            account.username
        );

        res.json({
            success: true,
            token: token,
            account: account
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to log in."
        });
    }
});

// ================================
// ACCOUNT API
// ================================

// Get the currently logged-in account
app.get("/api/account", requireAuth, (req, res) => {
    try {
        const account = getAccount(
            req.username
        );

        res.set("Cache-Control", "no-store");

        res.json({
            success: true,
            account: account
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve account."
        });
    }
});

// Get detailed account information
app.get(
    "/api/account/details",
    requireAuth,
    (req, res) => {
        try {
            const account = getAccount(
                req.username
            );

            const leaderboard = getLeaderboard();

            const player = leaderboard.find(entry =>
                entry.username === account.username
            );

            const winRate = calculateWinRate(
                account.statistics.wins,
                account.statistics.losses
            );

            res.set("Cache-Control", "no-store");

            res.json({
                success: true,
                account: account,
                rank: player ? player.rank : null,
                totalPlayers: leaderboard.length,
                winRate: winRate
            });

        } catch (error) {
            console.error(error);

            res.status(500).json({
                success: false,
                message: "Unable to load account details."
            });
        }
    }
);

// ================================
// LEADERBOARD API
// ================================

// Get current leaderboard
app.get(
    "/api/leaderboard",
    requireAuth,
    (req, res) => {
        try {
            const leaderboard = getLeaderboard();

            res.set("Cache-Control", "no-store");

            res.json({
                success: true,
                leaderboard: leaderboard,
                currentUsername: req.username
            });

        } catch (error) {
            console.error(error);

            res.status(500).json({
                success: false,
                message: "Unable to load leaderboard."
            });
        }
    }
);

// ================================
// COMPUTER BATTLE API
// ================================

// Start a new computer battle
app.post(
    "/api/battle/computer/start",
    requireAuth,
    (req, res) => {
        try {
            const difficulty =
                req.body.difficulty || "normal";

            const battle = startComputerBattle(
                req.username,
                difficulty
            );

            res.status(201).json({
                success: true,

                battle: getBattleState(
                    battle,
                    req.username
                )
            });

        } catch (error) {
            console.error(error);

            res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }
);

// Retrieve the current player's battle
app.get(
    "/api/battle/current",
    requireAuth,
    (req, res) => {
        try {
            const battle = getPlayerBattle(
                req.username
            );

            res.set("Cache-Control", "no-store");

            if (!battle) {
                return res.json({
                    success: true,
                    battle: null
                });
            }

            res.json({
                success: true,

                battle: getBattleState(
                    battle,
                    req.username
                )
            });

        } catch (error) {
            console.error(error);

            res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }
);

// Retrieve a specific battle
app.get(
    "/api/battle/:battleId",
    requireAuth,
    (req, res) => {
        try {
            const battle = getBattle(
                req.params.battleId
            );

            if (!battle) {
                return res.status(404).json({
                    success: false,
                    message: "Battle not found."
                });
            }

            res.set("Cache-Control", "no-store");

            res.json({
                success: true,

                battle: getBattleState(
                    battle,
                    req.username
                )
            });

        } catch (error) {
            console.error(error);

            res.status(403).json({
                success: false,
                message: error.message
            });
        }
    }
);

// Submit a computer battle action
app.post(
    "/api/battle/:battleId/action",
    requireAuth,
    (req, res) => {
        try {
            const {
                action,
                turn
            } = req.body;

            const battle = submitComputerAction(
                req.username,
                req.params.battleId,
                action,
                turn
            );

            res.json({
                success: true,
                battle: battle
            });

        } catch (error) {
            console.error(error);

            res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }
);

// Forfeit the current battle
app.post(
    "/api/battle/forfeit",
    requireAuth,
    (req, res) => {
        try {
            const battle = forfeitPlayerBattle(
                req.username
            );

            if (!battle) {
                return res.status(400).json({
                    success: false,
                    message: "No active battle found."
                });
            }

            res.json({
                success: true,
                battle: battle
            });

        } catch (error) {
            console.error(error);

            res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }
);

// ================================
// LOGOUT API
// ================================

// Save account and log out
// Save account and log out
app.post("/api/logout", requireAuth, (req, res) => {

    try {

        // Resolve and save any active battle first
        forfeitPlayerBattle(req.username);

        // Retrieve the latest account information
        const account = getAccount(
            req.username
        );

        // Confirm account data is saved
        saveAccount(account);

        // End the session only after saving succeeds
        deleteSession(req.token);

        res.json({
            success: true,

            message: "Account saved successfully."
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,

            message:
                "Unable to save account. Logout cancelled."
        });
    }
});

// ================================
// START SERVER
// ================================

app.listen(PORT, "0.0.0.0", () => {
    console.log("================================");
    console.log("Elemental Arena");
    console.log(`Server running on port ${PORT}`);
    console.log("================================");
});