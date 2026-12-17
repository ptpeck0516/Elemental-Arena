const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const ACCOUNTS_DIR = path.join(DATA_DIR, "accounts");

function initializeStorage() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(ACCOUNTS_DIR, { recursive: true });

    const files = [
        "accounts.json",
        "monsters.json",
        "items.json",
        "cosmetics.json"
    ];

    for (const file of files) {
        const filePath = path.join(DATA_DIR, file);

        if (!fs.existsSync(filePath)) {
            writeJSON(filePath, []);
        }
    }

    console.log("Server storage initialized.");
}

function readJSON(filePath) {
    const data = fs.readFileSync(filePath, "utf8");
    return JSON.parse(data);
}

function writeJSON(filePath, data) {
    const temporaryPath = filePath + ".tmp";

    fs.writeFileSync(
        temporaryPath,
        JSON.stringify(data, null, 4),
        "utf8"
    );

    fs.renameSync(temporaryPath, filePath);
}

module.exports = {
    DATA_DIR,
    ACCOUNTS_DIR,
    initializeStorage,
    readJSON,
    writeJSON
};