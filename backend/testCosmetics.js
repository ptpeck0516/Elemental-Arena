const assert = require("assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const {

    ACCOUNTS_DIR,

    initializeStorage

} = require("./storage");

const {

    getAccount,

    saveAccount

} = require("./accounts");

const {

    DEFAULT_BACKGROUND,

    getCosmetics,

    getCosmetic,

    ownsCosmetic,

    getEquippedBackground,

    equipBackground,

    unequipBackground

} = require("./cosmetics");

const {

    getInventoryState

} = require("./inventory");

const {

    purchaseProduct

} = require("./store");

const {

    startComputerBattle,

    startMultiplayerBattle,

    getBattleState,

    hasActiveBattle,

    forfeitPlayerBattle

} = require("./battleManager");

initializeStorage();

const suffix =
    crypto.randomBytes(4).toString("hex");

const username =
    `cos_test_${suffix}`;

const opponentUsername =
    `cos_opp_${suffix}`;

let passed = 0;

let failed = 0;

// ================================
// TEST ACCOUNT
// ================================

function resetAccount(

    name = username,

    starter = "emberfang",

    owned = ["volcano", "forest"]

) {

    if (hasActiveBattle(name)) {

        forfeitPlayerBattle(name);
    }

    saveAccount({

        username: name,

        starter,

        currency: 1000,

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

            potion: 5,

            superPotion: 2
        },

        cosmetics: {

            owned: [...owned],

            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt: new Date().toISOString()
    });
}

// ================================
// TEST RUNNER
// ================================

function test(name, callback) {

    try {

        resetAccount();

        resetAccount(

            opponentUsername,

            "aquafin",

            ["ocean"]
        );

        callback();

        console.log(`PASS: ${name}`);

        passed++;

    } catch (error) {

        console.error(`FAIL: ${name}`);

        console.error(error.message);

        failed++;
    }
}

console.log("==============================");
console.log("Elemental Arena Cosmetics Tests");
console.log("==============================");

try {

    test("Default background ID is correct", () => {

        assert.strictEqual(

            DEFAULT_BACKGROUND,

            "default"
        );
    });

    test("Catalog contains four backgrounds", () => {

        assert.strictEqual(

            getCosmetics().length,

            4
        );
    });

    test("Volcanic background can be retrieved", () => {

        assert.strictEqual(

            getCosmetic("volcano").id,

            "volcano"
        );
    });

    test("Invalid background lookup is rejected", () => {

        assert.throws(() => {

            getCosmetic("invalid");
        });
    });

    test("Default background is always owned", () => {

        assert.strictEqual(

            ownsCosmetic(

                getAccount(username),

                "default"
            ),

            true
        );
    });

    test("Purchased background is recognized", () => {

        assert.strictEqual(

            ownsCosmetic(

                getAccount(username),

                "volcano"
            ),

            true
        );
    });

    test("Unowned background is recognized", () => {

        assert.strictEqual(

            ownsCosmetic(

                getAccount(username),

                "ocean"
            ),

            false
        );
    });

    test("Account initially uses default background", () => {

        assert.strictEqual(

            getEquippedBackground(username),

            "default"
        );
    });

    test("Owned volcanic background can be equipped", () => {

        equipBackground(

            username,

            "volcano"
        );

        assert.strictEqual(

            getEquippedBackground(username),

            "volcano"
        );
    });

    test("Owned forest background can be equipped", () => {

        equipBackground(

            username,

            "forest"
        );

        assert.strictEqual(

            getEquippedBackground(username),

            "forest"
        );
    });

    test("Unowned background cannot be equipped", () => {

        assert.throws(() => {

            equipBackground(

                username,

                "ocean"
            );
        });
    });

    test("Invalid background cannot be equipped", () => {

        assert.throws(() => {

            equipBackground(

                username,

                "fake_background"
            );
        });
    });

    test("Empty background ID is rejected", () => {

        assert.throws(() => {

            equipBackground(

                username,

                ""
            );
        });
    });

    test("Numeric background ID is rejected", () => {

        assert.throws(() => {

            equipBackground(

                username,

                123
            );
        });
    });

    test("Null background ID is rejected", () => {

        assert.throws(() => {

            equipBackground(

                username,

                null
            );
        });
    });

    test("Default background can be restored", () => {

        equipBackground(

            username,

            "volcano"
        );

        unequipBackground(username);

        assert.strictEqual(

            getEquippedBackground(username),

            "default"
        );
    });

    test("Switching backgrounds preserves ownership", () => {

        equipBackground(

            username,

            "volcano"
        );

        equipBackground(

            username,

            "forest"
        );

        assert.deepStrictEqual(

            getAccount(username).cosmetics.owned,

            ["volcano", "forest"]
        );
    });

    test("Equipping a background does not deduct currency", () => {

        equipBackground(

            username,

            "volcano"
        );

        assert.strictEqual(

            getAccount(username).currency,

            1000
        );
    });

    test("Equipping a background does not change team", () => {

        const before =
            getAccount(username).team;

        equipBackground(

            username,

            "forest"
        );

        assert.deepStrictEqual(

            getAccount(username).team,

            before
        );
    });

    test("Equipping a background does not change inventory", () => {

        const before =
            getAccount(username).inventory;

        equipBackground(

            username,

            "forest"
        );

        assert.deepStrictEqual(

            getAccount(username).inventory,

            before
        );
    });

    test("Equipping a background does not change statistics", () => {

        const before =
            getAccount(username).statistics;

        equipBackground(

            username,

            "volcano"
        );

        assert.deepStrictEqual(

            getAccount(username).statistics,

            before
        );
    });

    test("Equipped background is persisted to account", () => {

        equipBackground(

            username,

            "volcano"
        );

        assert.strictEqual(

            getAccount(username)
                .cosmetics
                .equippedBackground,

            "volcano"
        );
    });

    test("Inventory identifies equipped background", () => {

        equipBackground(

            username,

            "forest"
        );

        const inventory =
            getInventoryState(username);

        const equipped =
            inventory.cosmetics.find(

                cosmetic => cosmetic.equipped
            );

        assert.strictEqual(

            equipped.id,

            "forest"
        );
    });

    test("Only one background is equipped", () => {

        equipBackground(

            username,

            "volcano"
        );

        equipBackground(

            username,

            "forest"
        );

        const equipped =
            getInventoryState(username)
                .cosmetics.filter(

                    cosmetic => cosmetic.equipped
                );

        assert.strictEqual(

            equipped.length,

            1
        );
    });

    test("Failed equipment attempt preserves account", () => {

        const before =
            getAccount(username);

        assert.throws(() => {

            equipBackground(

                username,

                "ocean"
            );
        });

        assert.deepStrictEqual(

            getAccount(username),

            before
        );
    });

    test("Newly purchased background can be equipped", () => {

        purchaseProduct(

            username,

            "cosmetics",

            "ocean"
        );

        equipBackground(

            username,

            "ocean"
        );

        assert.strictEqual(

            getEquippedBackground(username),

            "ocean"
        );

        assert.strictEqual(

            getAccount(username).currency,

            800
        );
    });

    test("Background changes are blocked during battle", () => {

        startComputerBattle(

            username,

            "easy"
        );

        try {

            assert.throws(() => {

                equipBackground(

                    username,

                    "volcano"
                );
            });

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Computer battle uses equipped background", () => {

        equipBackground(

            username,

            "volcano"
        );

        const battle = startComputerBattle(

            username,

            "easy"
        );

        try {

            const state = getBattleState(

                battle,

                username
            );

            assert.strictEqual(

                state.equippedBackground,

                "volcano"
            );

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Computer battle uses default when restored", () => {

        equipBackground(

            username,

            "forest"
        );

        unequipBackground(username);

        const battle = startComputerBattle(

            username,

            "easy"
        );

        try {

            const state = getBattleState(

                battle,

                username
            );

            assert.strictEqual(

                state.equippedBackground,

                "default"
            );

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Multiplayer players have independent backgrounds", () => {

        equipBackground(

            username,

            "volcano"
        );

        equipBackground(

            opponentUsername,

            "ocean"
        );

        const battle = startMultiplayerBattle(

            username,

            opponentUsername
        );

        try {

            const hostState = getBattleState(

                battle,

                username
            );

            const guestState = getBattleState(

                battle,

                opponentUsername
            );

            assert.strictEqual(

                hostState.equippedBackground,

                "volcano"
            );

            assert.strictEqual(

                guestState.equippedBackground,

                "ocean"
            );

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Changing one account does not affect another", () => {

        equipBackground(

            username,

            "forest"
        );

        assert.strictEqual(

            getEquippedBackground(opponentUsername),

            "default"
        );
    });

    test("Missing equipped background falls back to default", () => {

        const account =
            getAccount(username);

        delete account.cosmetics.equippedBackground;

        saveAccount(account);

        assert.strictEqual(

            getEquippedBackground(username),

            "default"
        );
    });

    test("Unknown saved background falls back to default", () => {

        const account =
            getAccount(username);

        account.cosmetics.equippedBackground =
            "invalid";

        saveAccount(account);

        assert.strictEqual(

            getEquippedBackground(username),

            "default"
        );
    });

    test("Unowned saved background falls back to default", () => {

        const account =
            getAccount(username);

        account.cosmetics.equippedBackground =
            "ocean";

        saveAccount(account);

        assert.strictEqual(

            getEquippedBackground(username),

            "default"
        );
    });

} finally {

    for (const name of [

        username,

        opponentUsername

    ]) {

        if (hasActiveBattle(name)) {

            forfeitPlayerBattle(name);
        }

        const accountPath = path.join(

            ACCOUNTS_DIR,

            `${name}.json`
        );

        if (fs.existsSync(accountPath)) {

            fs.unlinkSync(accountPath);
        }
    }
}

console.log("==============================");

console.log(`Passed: ${passed}`);

console.log(`Failed: ${failed}`);

console.log("==============================");

if (failed > 0) {

    process.exitCode = 1;
}