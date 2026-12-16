const express = require("express");
const path = require("path");

const {
    initializeStorage,
    DATA_DIR,
    readJSON
} = require("./backend/storage");

const {
    createAccount,
    authenticateAccount,
    getAccount,
    saveAccount
} = require("./backend/accounts");

const {
    createSession,
    deleteSession,
    requireAuth
} = require("./backend/authentication");

const app = express();

const PORT = process.env.PORT || 3000;

// Initialize server storage
initializeStorage();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve public website files
app.use(express.static(path.join(__dirname, "public")));

// Server health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Elemental Arena server is running."
    });
});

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

        const token = createSession(account.username);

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
        const { username, password } = req.body;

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

        const token = createSession(account.username);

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

// Get the currently logged-in account
app.get("/api/account", requireAuth, (req, res) => {
    try {
        const account = getAccount(req.username);

        res.json({
            success: true,
            account: account
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve account."
        });
    }
});

// Save account and log out
app.post("/api/logout", requireAuth, (req, res) => {
    try {
        const account = getAccount(req.username);

        saveAccount(account);

        deleteSession(req.token);

        res.json({
            success: true,
            message: "Account saved successfully."
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to save account. Logout cancelled."
        });
    }
});

// Start the server
app.listen(PORT, "0.0.0.0", () => {
    console.log("================================");
    console.log("Elemental Arena");
    console.log(`Server running on port ${PORT}`);
    console.log("================================");
});