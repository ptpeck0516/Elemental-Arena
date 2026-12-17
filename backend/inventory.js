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

const MIN_TEAM_SIZE = 1;
const MAX_TEAM_SIZE = 3;

// ================================
// LOAD PRODUCT CATALOGS
// ================================

function getMonsters() {

    return readJSON(
        path.join(DATA_DIR, "monsters.json")
    );
}

function getItems() {

    return readJSON(
        path.join(DATA_DIR, "items.json")
    );
}

function getCosmetics() {

    return readJSON(
        path.join(DATA_DIR, "cosmetics.json")
    );
}

// ================================
// INVENTORY STATE
// ================================

function getInventoryState(username) {

    const account = getAccount(username);

    const monsters = getMonsters();

    const items = getItems();

    const cosmetics = getCosmetics();

    const ownedMonsters = monsters

        .filter(monster =>
            account.ownedMonsters.includes(monster.id)
        )

        .map(monster => ({

            ...monster,

            isStarter:
                monster.id === account.starter,

            inTeam:
                account.team.includes(monster.id),

            teamPosition:
                account.team.indexOf(monster.id)
        }));

    const team = account.team.map(monsterId => {

        const monster = ownedMonsters.find(
            entry => entry.id === monsterId
        );

        if (!monster) {

            throw new Error(
                "The account contains an invalid battle team."
            );
        }

        return monster;
    });

    const ownedItems = items.map(item => ({

        ...item,

        quantity:
            account.inventory[item.id] || 0
    }));

    const ownedCosmetics = cosmetics

        .filter(cosmetic =>

            cosmetic.default ||

            (account.cosmetics?.owned || [])
                .includes(cosmetic.id)
        )

        .map(cosmetic => ({

            ...cosmetic,

            equipped:

                cosmetic.id ===

                (
                    account.cosmetics?.equippedBackground ||
                    "default"
                )
        }));

    return {

        username: account.username,

        currency: account.currency,

        starter: account.starter,

        monsters: ownedMonsters,

        team,

        teamIds: [...account.team],

        items: ownedItems,

        cosmetics: ownedCosmetics,

        minTeamSize: MIN_TEAM_SIZE,

        maxTeamSize: MAX_TEAM_SIZE,

        inBattle: hasActiveBattle(username)
    };
}

// ================================
// VALIDATE TEAM
// ================================

function validateTeam(account, team) {

    if (!Array.isArray(team)) {

        throw new Error(
            "The battle team must be an array."
        );
    }

    if (
        team.length < MIN_TEAM_SIZE ||
        team.length > MAX_TEAM_SIZE
    ) {

        throw new Error(
            "Your team must contain between 1 and 3 monsters."
        );
    }

    if (
        team.some(monsterId =>
            typeof monsterId !== "string" ||
            monsterId.length === 0
        )
    ) {

        throw new Error(
            "Invalid monster ID."
        );
    }

    if (new Set(team).size !== team.length) {

        throw new Error(
            "Your team cannot contain duplicate monsters."
        );
    }

    if (!team.includes(account.starter)) {

        throw new Error(
            "Your original starter must remain on your team."
        );
    }

    const monsters = getMonsters();

    for (const monsterId of team) {

        if (
            !account.ownedMonsters.includes(monsterId)
        ) {

            throw new Error(
                "You cannot use a monster you do not own."
            );
        }

        if (
            !monsters.some(monster =>
                monster.id === monsterId
            )
        ) {

            throw new Error(
                "One or more selected monsters do not exist."
            );
        }
    }

    return true;
}

// ================================
// SAVE TEAM
// ================================

function updateTeam(username, team) {

    if (hasActiveBattle(username)) {

        throw new Error(
            "Finish your current battle before changing your team."
        );
    }

    const account = getAccount(username);

    validateTeam(account, team);

    account.team = [...team];

    saveAccount(account);

    return getInventoryState(username);
}

// ================================
// EXPORTS
// ================================

module.exports = {

    MIN_TEAM_SIZE,

    MAX_TEAM_SIZE,

    getInventoryState,

    validateTeam,

    updateTeam
};