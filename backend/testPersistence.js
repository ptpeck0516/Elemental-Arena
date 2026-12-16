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
    saveAccount,
    recordBattleResult,
    consumeBattleItem
} = require("./accounts");

initializeStorage();

let passed = 0;
let failed = 0;

const testUsername =
    "test_" + crypto.randomBytes(6).toString("hex");

const testAccountPath = path.join(
    ACCOUNTS_DIR,
    `${testUsername}.json`
);

function resetAccount() {

    const account = {
        username: testUsername,

        starter: "emberfang",

        currency: 0,

        statistics: {
            wins: 0,
            losses: 0,
            computerWins: 0,
            computerLosses: 0,
            pvpWins: 0,
            pvpLosses: 0
        },

        ownedMonsters: ["emberfang"],

        team: ["emberfang"],

        inventory: {
            potion: 3,
            superPotion: 2,
            speedBoost: 0,
            powerBoost: 0
        },

        cosmetics: {
            owned: [],
            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt: new Date().toISOString()
    };

    saveAccount(account);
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

function recordResult(
    battleId,
    outcome = "win",
    mode = "computer",
    reward = outcome === "win" ? 100 : 0,
    reason = "victory"
) {

    return recordBattleResult(
        testUsername,
        {
            battleId,
            mode,
            outcome,
            reward,
            reason
        }
    );
}

console.log("==============================");
console.log("Elemental Arena Persistence Tests");
console.log("==============================");

try {

    test("Victory increases total wins", () => {

        recordResult("battle-1");

        assert.strictEqual(
            getAccount(testUsername).statistics.wins,
            1
        );
    });

    test("Victory increases computer wins", () => {

        recordResult("battle-1");

        assert.strictEqual(
            getAccount(testUsername).statistics.computerWins,
            1
        );
    });

    test("Victory awards 100 coins", () => {

        recordResult("battle-1");

        assert.strictEqual(
            getAccount(testUsername).currency,
            100
        );
    });

    test("Defeat increases total losses", () => {

        recordResult("battle-1", "loss");

        assert.strictEqual(
            getAccount(testUsername).statistics.losses,
            1
        );
    });

    test("Defeat increases computer losses", () => {

        recordResult("battle-1", "loss");

        assert.strictEqual(
            getAccount(testUsername).statistics.computerLosses,
            1
        );
    });

    test("Defeat awards no coins", () => {

        recordResult("battle-1", "loss");

        assert.strictEqual(
            getAccount(testUsername).currency,
            0
        );
    });

    test("Duplicate victory does not award extra coins", () => {

        recordResult("battle-1");

        recordResult("battle-1");

        assert.strictEqual(
            getAccount(testUsername).currency,
            100
        );
    });

    test("Duplicate victory does not increase wins", () => {

        recordResult("battle-1");

        recordResult("battle-1");

        assert.strictEqual(
            getAccount(testUsername).statistics.wins,
            1
        );
    });

    test("Duplicate defeat does not increase losses", () => {

        recordResult("battle-1", "loss");

        recordResult("battle-1", "loss");

        assert.strictEqual(
            getAccount(testUsername).statistics.losses,
            1
        );
    });

    test("Separate victories accumulate rewards", () => {

        recordResult("battle-1");

        recordResult("battle-2");

        assert.strictEqual(
            getAccount(testUsername).currency,
            200
        );
    });

    test("Battle history records completed battles", () => {

        recordResult("battle-1");

        const account = getAccount(testUsername);

        assert.strictEqual(
            account.battleHistory.length,
            1
        );

        assert.strictEqual(
            account.battleHistory[0].battleId,
            "battle-1"
        );
    });

    test("Forfeit records a loss", () => {

        recordResult(
            "battle-1",
            "loss",
            "computer",
            0,
            "forfeit"
        );

        const account = getAccount(testUsername);

        assert.strictEqual(
            account.statistics.losses,
            1
        );

        assert.strictEqual(
            account.battleHistory[0].reason,
            "forfeit"
        );
    });

    test("Draw does not increase wins or losses", () => {

        recordResult("battle-1", "draw");

        const account = getAccount(testUsername);

        assert.strictEqual(account.statistics.wins, 0);

        assert.strictEqual(account.statistics.losses, 0);

        assert.strictEqual(account.currency, 0);
    });

    test("PvP victory updates correct statistics", () => {

        recordResult(
            "battle-1",
            "win",
            "pvp"
        );

        const account = getAccount(testUsername);

        assert.strictEqual(
            account.statistics.pvpWins,
            1
        );

        assert.strictEqual(
            account.statistics.computerWins,
            0
        );
    });

    test("PvP defeat updates correct statistics", () => {

        recordResult(
            "battle-1",
            "loss",
            "pvp"
        );

        const account = getAccount(testUsername);

        assert.strictEqual(
            account.statistics.pvpLosses,
            1
        );

        assert.strictEqual(
            account.statistics.computerLosses,
            0
        );
    });

    test("Existing accounts without battle history work", () => {

        const account = getAccount(testUsername);

        delete account.battleHistory;

        saveAccount(account);

        recordResult("battle-1");

        assert.strictEqual(
            getAccount(testUsername).battleHistory.length,
            1
        );
    });

    test("Potion consumption persists", () => {

        consumeBattleItem(
            testUsername,
            "battle-1",
            1,
            "potion"
        );

        assert.strictEqual(
            getAccount(testUsername).inventory.potion,
            2
        );
    });

    test("Super Potion consumption persists", () => {

        consumeBattleItem(
            testUsername,
            "battle-1",
            1,
            "superPotion"
        );

        assert.strictEqual(
            getAccount(testUsername).inventory.superPotion,
            1
        );
    });

    test("Duplicate item consumption is prevented", () => {

        consumeBattleItem(
            testUsername,
            "battle-1",
            1,
            "potion"
        );

        consumeBattleItem(
            testUsername,
            "battle-1",
            1,
            "potion"
        );

        assert.strictEqual(
            getAccount(testUsername).inventory.potion,
            2
        );
    });

    test("Items used on separate turns are deducted", () => {

        consumeBattleItem(
            testUsername,
            "battle-1",
            1,
            "potion"
        );

        consumeBattleItem(
            testUsername,
            "battle-1",
            2,
            "potion"
        );

        assert.strictEqual(
            getAccount(testUsername).inventory.potion,
            1
        );
    });

    test("Cannot consume an unowned item", () => {

        const account = getAccount(testUsername);

        account.inventory.potion = 0;

        saveAccount(account);

        assert.throws(() => {

            consumeBattleItem(
                testUsername,
                "battle-1",
                1,
                "potion"
            );
        });
    });

    test("Invalid items are rejected", () => {

        assert.throws(() => {

            consumeBattleItem(
                testUsername,
                "battle-1",
                1,
                "invalidItem"
            );
        });
    });

    test("Negative rewards are rejected", () => {

        assert.throws(() => {

            recordResult(
                "battle-1",
                "win",
                "computer",
                -100
            );
        });
    });

    test("Losing players cannot receive rewards", () => {

        assert.throws(() => {

            recordResult(
                "battle-1",
                "loss",
                "computer",
                100
            );
        });
    });

    test("Invalid battle modes are rejected", () => {

        assert.throws(() => {

            recordResult(
                "battle-1",
                "win",
                "invalid"
            );
        });
    });

    test("Account changes survive disk reload", () => {

        recordResult("battle-1");

        consumeBattleItem(
            testUsername,
            "battle-1",
            1,
            "potion"
        );

        const account = JSON.parse(
            fs.readFileSync(
                testAccountPath,
                "utf8"
            )
        );

        assert.strictEqual(account.currency, 100);

        assert.strictEqual(account.statistics.wins, 1);

        assert.strictEqual(account.inventory.potion, 2);
    });

} finally {

    // Remove the temporary testing account
    if (fs.existsSync(testAccountPath)) {

        fs.unlinkSync(testAccountPath);
    }
}

console.log("==============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("==============================");

if (failed > 0) {

    process.exitCode = 1;
}