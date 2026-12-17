const express = require("express");
const path = require("path");

// ================================
// STORAGE
// ================================

const {
    initializeStorage,
    DATA_DIR,
    readJSON
} = require("./backend/storage");

// ================================
// ACCOUNT MANAGEMENT
// ================================

const {
    createAccount,
    authenticateAccount,
    getAccount,
    saveAccount,
    getLeaderboard,
    calculateWinRate
} = require("./backend/accounts");

// ================================
// AUTHENTICATION
// ================================

const {
    createSession,
    deleteSession,
    requireAuth
} = require("./backend/authentication");

// ================================
// BATTLE MANAGEMENT
// ================================

const {
    getBattle,
    getPlayerBattle,
    getBattleState,
    startComputerBattle,
    submitBattleAction,
    forfeitPlayerBattle,
    updatePlayerHeartbeat,
    checkDisconnectedPlayers
} = require("./backend/battleManager");

// ================================
// MULTIPLAYER MANAGEMENT
// ================================

const {
    getPlayerRoom,
    hasRoom,
    createRoom,
    joinRoom,
    leaveRoom,
    getRoomState,
    startRoomBattle,
    cleanupExpiredRooms
} = require("./backend/multiplayer");

const {
    getStoreState,
    purchaseProduct
} = require("./backend/store");

const {
    getInventoryState,
    updateTeam
} = require("./backend/inventory");

const {
    equipBackground
} = require("./backend/cosmetics");

// ================================
// SERVER CONFIGURATION
// ================================

const app = express();

const PORT = process.env.PORT || 3000;

initializeStorage();

// ================================
// MIDDLEWARE
// ================================

app.use(express.json());

app.use(express.urlencoded({
    extended: true
}));

app.use(
    express.static(
        path.join(__dirname, "public")
    )
);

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

// Retrieve available starter monsters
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

// Retrieve all monsters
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
// ACCOUNT REGISTRATION
// ================================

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

// ================================
// ACCOUNT LOGIN
// ================================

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
// ACCOUNT INFORMATION
// ================================

// Retrieve the authenticated player's account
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

// Retrieve detailed account statistics
app.get(
    "/api/account/details",
    requireAuth,
    (req, res) => {

        try {

            const account = getAccount(
                req.username
            );

            const leaderboard = getLeaderboard();

            const player = leaderboard.find(
                entry => entry.username === account.username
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

// Start a computer battle
app.post(
    "/api/battle/computer/start",
    requireAuth,
    (req, res) => {

        try {

            // Remove expired multiplayer rooms.
            cleanupExpiredRooms();

            // Prevent players from starting a computer
            // battle while inside a multiplayer room.
            if (hasRoom(req.username)) {

                throw new Error(
                    "Leave your multiplayer room before starting a computer battle."
                );
            }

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

// ================================
// CURRENT BATTLE
// ================================

// Retrieve the player's current battle
app.get(
    "/api/battle/current",
    requireAuth,
    (req, res) => {

        try {

            checkDisconnectedPlayers();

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

            updatePlayerHeartbeat(
                battle,
                req.username
            );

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

// ================================
// BATTLE STATE
// ================================

// Retrieve a specific battle
app.get(
    "/api/battle/:battleId",
    requireAuth,
    (req, res) => {

        try {

            checkDisconnectedPlayers();

            const battle = getBattle(
                req.params.battleId
            );

            if (!battle) {

                return res.status(404).json({

                    success: false,

                    message: "Battle not found."
                });
            }

            updatePlayerHeartbeat(
                battle,
                req.username
            );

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

// ================================
// BATTLE ACTIONS
// ================================

// Submit a computer or multiplayer battle action
app.post(
    "/api/battle/:battleId/action",
    requireAuth,
    (req, res) => {

        try {

            const {
                action,
                turn
            } = req.body;

            const battle = submitBattleAction(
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

// ================================
// GET INVENTORY
// ================================

app.get(
    "/api/inventory",
    requireAuth,
    (req, res) => {

        try {

            const inventory = getInventoryState(
                req.username
            );

            res.set(
                "Cache-Control",
                "no-store"
            );

            res.json({

                success: true,

                inventory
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
// UPDATE BATTLE TEAM
// ================================

app.post(
    "/api/inventory/team",
    requireAuth,
    (req, res) => {

        try {

            const { team } = req.body;

            const inventory = updateTeam(

                req.username,

                team
            );

            res.json({

                success: true,

                message:
                    "Your battle team has been saved!",

                inventory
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
// EQUIP ARENA BACKGROUND
// ================================

app.post(
    "/api/inventory/cosmetics/equip",
    requireAuth,
    (req, res) => {

        try {

            const { cosmeticId } = req.body;

            const result = equipBackground(

                req.username,

                cosmeticId
            );

            res.json({

                success: true,

                message:
                    `${result.cosmetic.name} equipped!`,

                equippedBackground:
                    result.equippedBackground,

                inventory:
                    result.inventory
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
// BATTLE FORFEIT
// ================================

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
// MULTIPLAYER LOBBY API
// ================================

// Create a private multiplayer room
app.post(
    "/api/multiplayer/create",
    requireAuth,
    (req, res) => {

        try {

            const room = createRoom(
                req.username
            );

            res.status(201).json({
                success: true,

                room: getRoomState(
                    room,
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

// Join an existing multiplayer room
app.post(
    "/api/multiplayer/join",
    requireAuth,
    (req, res) => {

        try {

            const room = joinRoom(
                req.username,
                req.body.code
            );

            res.json({
                success: true,

                room: getRoomState(
                    room,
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

// Retrieve the player's current multiplayer room
app.get(
    "/api/multiplayer/current",
    requireAuth,
    (req, res) => {

        try {

            cleanupExpiredRooms();

            const room = getPlayerRoom(
                req.username
            );

            res.set("Cache-Control", "no-store");

            if (!room) {

                return res.json({
                    success: true,

                    room: null
                });
            }

            res.json({
                success: true,

                room: getRoomState(
                    room,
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

// Leave or close the current multiplayer room
app.post(
    "/api/multiplayer/leave",
    requireAuth,
    (req, res) => {

        try {

            leaveRoom(
                req.username
            );

            res.json({
                success: true,

                message: "Room left successfully."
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

// Start a live multiplayer battle
app.post(
    "/api/multiplayer/start",
    requireAuth,
    (req, res) => {

        try {

            const room = startRoomBattle(
                req.username
            );

            res.json({

                success: true,

                message: "Multiplayer battle started.",

                room: getRoomState(
                    room,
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

// ================================
// STORE CATALOG
// ================================

app.get(
    "/api/store",
    requireAuth,
    (req, res) => {

        try {

            const store = getStoreState(
                req.username
            );

            res.set(
                "Cache-Control",
                "no-store"
            );

            res.json({

                success: true,

                store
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
// STORE PURCHASE
// ================================

app.post(
    "/api/store/purchase",
    requireAuth,
    (req, res) => {

        try {

            const {
                category,
                productId,
                quantity = 1
            } = req.body;

            const purchase = purchaseProduct(

                req.username,

                category,

                productId,

                quantity
            );

            const store = getStoreState(
                req.username
            );

            res.json({

                success: true,

                message:
                    `Successfully purchased ${purchase.product.name}!`,

                purchase: {

                    product: purchase.product,

                    quantity: purchase.quantity,

                    totalCost: purchase.totalCost,

                    currency: purchase.currency
                },

                store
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
// LOGOUT
// ================================

// Save account information before logging out
app.post(
    "/api/logout",
    requireAuth,
    (req, res) => {

        try {

            // Resolve and save any active battle.
            forfeitPlayerBattle(
                req.username
            );

            // Retrieve the latest account information.
            const account = getAccount(
                req.username
            );

            // Confirm account data is saved.
            saveAccount(account);

            // Remove the player from any waiting room.
            leaveRoom(
                req.username
            );

            // End the session only after saving succeeds.
            deleteSession(
                req.token
            );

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
    }
);

// ================================
// AUTOMATIC ROOM CLEANUP
// ================================

// Remove expired multiplayer rooms every 30 seconds.
setInterval(
    cleanupExpiredRooms,
    30000
).unref();

// Monitor multiplayer player connections.
setInterval(() => {

    try {

        checkDisconnectedPlayers();

    } catch (error) {

        console.error(
            "Connection monitoring error:",
            error.message
        );
    }

}, 1000).unref();

// ================================
// START SERVER
// ================================

app.listen(PORT, "0.0.0.0", () => {

    console.log("================================");
    console.log("Elemental Arena");
    console.log(`Server running on port ${PORT}`);
    console.log("Multiplayer lobby enabled.");
    console.log("================================");
});