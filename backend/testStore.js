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
    getProducts,
    getProduct,
    getStoreState,
    purchaseProduct
} = require("./store");

const {
    startComputerBattle,
    hasActiveBattle,
    forfeitPlayerBattle
} = require("./battleManager");

initializeStorage();

const username =
    `store_test_${crypto.randomBytes(4).toString("hex")}`;

let passed = 0;

let failed = 0;

// ================================
// TEST ACCOUNT
// ================================

function resetAccount(currency = 1000) {

    if (hasActiveBattle(username)) {

        forfeitPlayerBattle(username);
    }

    saveAccount({

        username,

        starter: "emberfang",

        currency,

        statistics: {

            wins: 0,
            losses: 0,

            computerWins: 0,
            computerLosses: 0,

            pvpWins: 0,
            pvpLosses: 0
        },

        ownedMonsters: [
            "emberfang"
        ],

        team: [
            "emberfang"
        ],

        inventory: {

            potion: 0,

            superPotion: 0
        },

        cosmetics: {

            owned: [],

            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt:
            new Date().toISOString()
    });
}

function test(name, callback) {

    try {

        resetAccount();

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
console.log("Elemental Arena Store Tests");
console.log("==============================");

try {

    test("Store contains six purchasable monsters", () => {

        assert.strictEqual(
            getProducts("monsters").length,
            6
        );
    });

    test("Store contains two healing items", () => {

        assert.strictEqual(
            getProducts("items").length,
            2
        );
    });

    test("Store contains three purchasable cosmetics", () => {

        assert.strictEqual(
            getProducts("cosmetics").length,
            3
        );
    });

    test("Starter monsters are excluded", () => {

        assert.ok(

            getProducts("monsters")
                .every(product => !product.starter)
        );
    });

    test("Default arena is excluded", () => {

        assert.ok(

            getProducts("cosmetics")
                .every(product => product.id !== "default")
        );
    });

    test("Invalid categories are rejected", () => {

        assert.throws(() => {

            getProducts("invalid");
        });
    });

    test("Invalid products are rejected", () => {

        assert.throws(() => {

            getProduct("items", "fake");
        });
    });

    test("Store returns account balance", () => {

        assert.strictEqual(
            getStoreState(username).currency,
            1000
        );
    });

    test("Purchase adds monster to collection", () => {

        purchaseProduct(
            username,
            "monsters",
            "cinderclaw"
        );

        assert.ok(

            getAccount(username)
                .ownedMonsters
                .includes("cinderclaw")
        );
    });

    test("Monster purchase deducts correct price", () => {

        purchaseProduct(
            username,
            "monsters",
            "cinderclaw"
        );

        assert.strictEqual(
            getAccount(username).currency,
            700
        );
    });

    test("Monster purchase does not change active team", () => {

        purchaseProduct(
            username,
            "monsters",
            "cinderclaw"
        );

        assert.deepStrictEqual(

            getAccount(username).team,

            ["emberfang"]
        );
    });

    test("Duplicate monster purchase is rejected", () => {

        purchaseProduct(
            username,
            "monsters",
            "cinderclaw"
        );

        assert.throws(() => {

            purchaseProduct(
                username,
                "monsters",
                "cinderclaw"
            );
        });

        assert.strictEqual(
            getAccount(username).currency,
            700
        );
    });

    test("Insufficient funds prevent purchases", () => {

        resetAccount(0);

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion"
            );
        });
    });

    test("Exact balance purchase succeeds", () => {

        resetAccount(50);

        purchaseProduct(
            username,
            "items",
            "potion"
        );

        assert.strictEqual(
            getAccount(username).currency,
            0
        );
    });

    test("Potion purchase increases inventory", () => {

        purchaseProduct(
            username,
            "items",
            "potion"
        );

        assert.strictEqual(
            getAccount(username).inventory.potion,
            1
        );
    });

    test("Multiple potions can be purchased", () => {

        purchaseProduct(
            username,
            "items",
            "potion",
            5
        );

        const account = getAccount(username);

        assert.strictEqual(
            account.inventory.potion,
            5
        );

        assert.strictEqual(
            account.currency,
            750
        );
    });

    test("Super Potion purchase deducts 100 coins", () => {

        purchaseProduct(
            username,
            "items",
            "superPotion"
        );

        const account = getAccount(username);

        assert.strictEqual(
            account.inventory.superPotion,
            1
        );

        assert.strictEqual(
            account.currency,
            900
        );
    });

    test("Repeated item purchases accumulate", () => {

        purchaseProduct(
            username,
            "items",
            "potion",
            2
        );

        purchaseProduct(
            username,
            "items",
            "potion",
            3
        );

        assert.strictEqual(
            getAccount(username).inventory.potion,
            5
        );
    });

    test("Negative quantities are rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion",
                -1
            );
        });
    });

    test("Zero quantities are rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion",
                0
            );
        });
    });

    test("Fractional quantities are rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion",
                1.5
            );
        });
    });

    test("Excessive quantities are rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion",
                100
            );
        });
    });

    test("String quantities are rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion",
                "2"
            );
        });
    });

    test("Multiple copies of a monster are rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "monsters",
                "cinderclaw",
                2
            );
        });
    });

    test("Cosmetic purchase persists ownership", () => {

        purchaseProduct(
            username,
            "cosmetics",
            "volcano"
        );

        assert.ok(

            getAccount(username)
                .cosmetics.owned
                .includes("volcano")
        );
    });

    test("Cosmetic purchase deducts 200 coins", () => {

        purchaseProduct(
            username,
            "cosmetics",
            "forest"
        );

        assert.strictEqual(
            getAccount(username).currency,
            800
        );
    });

    test("Cosmetic purchase does not automatically equip", () => {

        purchaseProduct(
            username,
            "cosmetics",
            "ocean"
        );

        assert.strictEqual(

            getAccount(username)
                .cosmetics.equippedBackground,

            "default"
        );
    });

    test("Duplicate cosmetic purchases are rejected", () => {

        purchaseProduct(
            username,
            "cosmetics",
            "ocean"
        );

        assert.throws(() => {

            purchaseProduct(
                username,
                "cosmetics",
                "ocean"
            );
        });
    });

    test("Starter purchase is rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "monsters",
                "aquafin"
            );
        });
    });

    test("Default cosmetic purchase is rejected", () => {

        assert.throws(() => {

            purchaseProduct(
                username,
                "cosmetics",
                "default"
            );
        });
    });

    test("Store correctly reports monster ownership", () => {

        purchaseProduct(
            username,
            "monsters",
            "cinderclaw"
        );

        const product = getStoreState(username)
            .catalog.monsters.find(
                product => product.id === "cinderclaw"
            );

        assert.strictEqual(
            product.owned,
            true
        );
    });

    test("Store correctly reports affordability", () => {

        resetAccount(25);

        const product = getStoreState(username)
            .catalog.items.find(
                product => product.id === "potion"
            );

        assert.strictEqual(
            product.affordable,
            false
        );
    });

    test("Store correctly reports item quantity", () => {

        purchaseProduct(
            username,
            "items",
            "potion",
            4
        );

        const product = getStoreState(username)
            .catalog.items.find(
                product => product.id === "potion"
            );

        assert.strictEqual(
            product.quantity,
            4
        );
    });

    test("Failed purchases leave account unchanged", () => {

        resetAccount(25);

        const before = getAccount(username);

        assert.throws(() => {

            purchaseProduct(
                username,
                "items",
                "potion"
            );
        });

        assert.deepStrictEqual(
            getAccount(username),
            before
        );
    });

    test("Purchases are blocked during active battles", () => {

        startComputerBattle(
            username,
            "easy"
        );

        try {

            assert.throws(() => {

                purchaseProduct(
                    username,
                    "items",
                    "potion"
                );
            });

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Purchase does not modify battle statistics", () => {

        const before =
            getAccount(username).statistics;

        purchaseProduct(
            username,
            "monsters",
            "infernodon"
        );

        assert.deepStrictEqual(

            getAccount(username).statistics,

            before
        );
    });

} finally {

    if (hasActiveBattle(username)) {

        forfeitPlayerBattle(username);
    }

    const accountPath = path.join(

        ACCOUNTS_DIR,

        `${username}.json`
    );

    if (fs.existsSync(accountPath)) {

        fs.unlinkSync(accountPath);
    }
}

console.log("==============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("==============================");

if (failed > 0) {

    process.exitCode = 1;
}