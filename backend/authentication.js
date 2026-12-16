const crypto = require("crypto");

const sessions = new Map();

// Hash a password with a randomly generated salt
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");

    const hash = crypto
        .scryptSync(password, salt, 64)
        .toString("hex");

    return `${salt}:${hash}`;
}

// Verify a password against its stored hash
function verifyPassword(password, storedPassword) {
    const [salt, storedHash] = storedPassword.split(":");

    const hash = crypto
        .scryptSync(password, salt, 64)
        .toString("hex");

    return crypto.timingSafeEqual(
        Buffer.from(hash, "hex"),
        Buffer.from(storedHash, "hex")
    );
}

// Create a login session
function createSession(username) {
    const token = crypto.randomBytes(32).toString("hex");

    sessions.set(token, username);

    return token;
}

// Delete a login session
function deleteSession(token) {
    sessions.delete(token);
}

// Authentication middleware
function requireAuth(req, res, next) {
    const authorization = req.headers.authorization || "";

    const token = authorization.startsWith("Bearer ")
        ? authorization.slice(7)
        : "";

    if (!token || !sessions.has(token)) {
        return res.status(401).json({
            success: false,
            message: "You must log in first."
        });
    }

    req.username = sessions.get(token);
    req.token = token;

    next();
}

module.exports = {
    hashPassword,
    verifyPassword,
    createSession,
    deleteSession,
    requireAuth
};