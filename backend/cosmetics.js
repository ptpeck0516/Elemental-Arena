const path = require("path");

const {
    DATA_DIR,
    readJSON
} = require("./storage");

const {
    getAccount,
    saveAccount
} = require("./accounts");

const {
    hasActiveBattle
} = require("./battleManager");

const {
    getInventoryState
} = require("./inventory");

const DEFAULT_BACKGROUND = "default";

// ================================
// COSMETIC CATALOG
// ================================

function getCosmetics() {

    return readJSON(
        path.join(DATA_DIR, "cosmetics.json")
    );
}

function getCosmetic(cosmeticId) {

    const cosmetic = getCosmetics().find(
        entry => entry.id === cosmeticId
    );

    if (!cosmetic) {

        throw new Error(
            "Arena background not found."
        );
    }

    return cosmetic;
}

// ================================
// OWNERSHIP VALIDATION
// ================================

function ownsCosmetic(account, cosmeticId) {

    const cosmetic = getCosmetic(cosmeticId);

    if (cosmetic.default) {

        return true;
    }

    return (
        account.cosmetics?.owned || []
    ).includes(cosmeticId);
}

// ================================
// GET EQUIPPED BACKGROUND
// ================================

function getEquippedBackground(username) {

    const account = getAccount(username);

    const cosmeticId =
        account.cosmetics?.equippedBackground ||
        DEFAULT_BACKGROUND;

    const cosmetic = getCosmetics().find(
        entry => entry.id === cosmeticId
    );

    if (!cosmetic) {

        return DEFAULT_BACKGROUND;
    }

    if (!ownsCosmetic(account, cosmeticId)) {

        return DEFAULT_BACKGROUND;
    }

    return cosmeticId;
}

// ================================
// EQUIP BACKGROUND
// ================================

function equipBackground(username, cosmeticId) {

    if (
        typeof cosmeticId !== "string" ||
        cosmeticId.length === 0
    ) {

        throw new Error(
            "Invalid arena background."
        );
    }

    if (hasActiveBattle(username)) {

        throw new Error(
            "Finish your current battle before changing your arena background."
        );
    }

    const account = getAccount(username);

    const cosmetic = getCosmetic(cosmeticId);

    if (!ownsCosmetic(account, cosmeticId)) {

        throw new Error(
            "You do not own this arena background."
        );
    }

    if (!account.cosmetics) {

        account.cosmetics = {

            owned: [],

            equippedBackground: DEFAULT_BACKGROUND
        };
    }

    if (!Array.isArray(account.cosmetics.owned)) {

        account.cosmetics.owned = [];
    }

    account.cosmetics.equippedBackground =
        cosmeticId;

    saveAccount(account);

    return {

        cosmetic,

        equippedBackground: cosmeticId,

        inventory: getInventoryState(username)
    };
}

// ================================
// RESTORE DEFAULT BACKGROUND
// ================================

function unequipBackground(username) {

    return equipBackground(
        username,
        DEFAULT_BACKGROUND
    );
}

// ================================
// EXPORTS
// ================================

module.exports = {

    DEFAULT_BACKGROUND,

    getCosmetics,

    getCosmetic,

    ownsCosmetic,

    getEquippedBackground,

    equipBackground,

    unequipBackground
};