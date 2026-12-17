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

    getInventoryState,

    validateTeam,

    updateTeam

} = require("./inventory");

const {

    startComputerBattle,

    hasActiveBattle,

    forfeitPlayerBattle

} = require("./battleManager");

initializeStorage();

const username =

    `inv_test_${crypto.randomBytes(4).toString("hex")}`;

let passed = 0;

let failed = 0;

// ================================
// TEMPORARY ACCOUNT
// ================================

function resetAccount() {

    if (hasActiveBattle(username)) {

        forfeitPlayerBattle(username);
    }

    saveAccount({

        username,

        starter: "emberfang",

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

            "emberfang",

            "cinderclaw",

            "tidefang",

            "vinefang"
        ],

        team: [

            "emberfang"
        ],

        inventory: {

            potion: 5,

            superPotion: 2
        },

        cosmetics: {

            owned: [

                "volcano",

                "forest"
            ],

            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt: new Date().toISOString()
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
console.log("Elemental Arena Inventory Tests");
console.log("==============================");

try {

    test("Inventory returns account username", () => {

        assert.strictEqual(

            getInventoryState(username).username,

            username
        );
    });

    test("Inventory returns current currency", () => {

        assert.strictEqual(

            getInventoryState(username).currency,

            1000
        );
    });

    test("Inventory returns all four owned monsters", () => {

        assert.strictEqual(

            getInventoryState(username).monsters.length,

            4
        );
    });

    test("Unowned monsters are excluded", () => {

        const inventory = getInventoryState(username);

        assert.ok(

            !inventory.monsters.some(

                monster => monster.id === "oakguard"
            )
        );
    });

    test("Original starter is identified", () => {

        const starter = getInventoryState(username)

            .monsters.find(

                monster => monster.id === "emberfang"
            );

        assert.strictEqual(

            starter.isStarter,

            true
        );
    });

    test("Current team is returned", () => {

        assert.deepStrictEqual(

            getInventoryState(username).teamIds,

            ["emberfang"]
        );
    });

    test("Monster team membership is identified", () => {

        const monster = getInventoryState(username)

            .monsters.find(

                monster => monster.id === "emberfang"
            );

        assert.strictEqual(

            monster.inTeam,

            true
        );
    });

    test("Potion quantity is returned", () => {

        const item = getInventoryState(username)

            .items.find(item => item.id === "potion");

        assert.strictEqual(

            item.quantity,

            5
        );
    });

    test("Super Potion quantity is returned", () => {

        const item = getInventoryState(username)

            .items.find(item => item.id === "superPotion");

        assert.strictEqual(

            item.quantity,

            2
        );
    });

    test("Default arena is included", () => {

        assert.ok(

            getInventoryState(username)

                .cosmetics.some(

                    cosmetic => cosmetic.id === "default"
                )
        );
    });

    test("Purchased cosmetics are included", () => {

        assert.strictEqual(

            getInventoryState(username).cosmetics.length,

            3
        );
    });

    test("Unowned cosmetics are excluded", () => {

        assert.ok(

            !getInventoryState(username)

                .cosmetics.some(

                    cosmetic => cosmetic.id === "ocean"
                )
        );
    });

    test("Equipped cosmetic is identified", () => {

        const cosmetic = getInventoryState(username)

            .cosmetics.find(

                cosmetic => cosmetic.id === "default"
            );

        assert.strictEqual(

            cosmetic.equipped,

            true
        );
    });

    test("One-monster team is valid", () => {

        assert.strictEqual(

            validateTeam(

                getAccount(username),

                ["emberfang"]
            ),

            true
        );
    });

    test("Two-monster team is valid", () => {

        assert.strictEqual(

            validateTeam(

                getAccount(username),

                ["emberfang", "cinderclaw"]
            ),

            true
        );
    });

    test("Three-monster team is valid", () => {

        assert.strictEqual(

            validateTeam(

                getAccount(username),

                [

                    "emberfang",

                    "cinderclaw",

                    "tidefang"
                ]
            ),

            true
        );
    });

    test("Empty team is rejected", () => {

        assert.throws(() => {

            updateTeam(username, []);
        });
    });

    test("Four-monster team is rejected", () => {

        assert.throws(() => {

            updateTeam(username, [

                "emberfang",

                "cinderclaw",

                "tidefang",

                "vinefang"
            ]);
        });
    });

    test("Duplicate monsters are rejected", () => {

        assert.throws(() => {

            updateTeam(username, [

                "emberfang",

                "emberfang"
            ]);
        });
    });

    test("Removing starter is rejected", () => {

        assert.throws(() => {

            updateTeam(username, [

                "cinderclaw",

                "tidefang"
            ]);
        });
    });

    test("Unowned monster is rejected", () => {

        assert.throws(() => {

            updateTeam(username, [

                "emberfang",

                "oakguard"
            ]);
        });
    });

    test("Invalid monster ID is rejected", () => {

        assert.throws(() => {

            updateTeam(username, [

                "emberfang",

                "fake_monster"
            ]);
        });
    });

    test("Non-string monster ID is rejected", () => {

        assert.throws(() => {

            updateTeam(username, [

                "emberfang",

                123
            ]);
        });
    });

    test("Non-array team is rejected", () => {

        assert.throws(() => {

            updateTeam(

                username,

                "emberfang"
            );
        });
    });

    test("Adding a monster persists team", () => {

        updateTeam(username, [

            "emberfang",

            "cinderclaw"
        ]);

        assert.deepStrictEqual(

            getAccount(username).team,

            [

                "emberfang",

                "cinderclaw"
            ]
        );
    });

    test("Removing non-starter persists team", () => {

        updateTeam(username, [

            "emberfang",

            "cinderclaw"
        ]);

        updateTeam(username, [

            "emberfang"
        ]);

        assert.deepStrictEqual(

            getAccount(username).team,

            ["emberfang"]
        );
    });

    test("Team ordering is preserved", () => {

        const team = [

            "tidefang",

            "emberfang",

            "cinderclaw"
        ];

        updateTeam(username, team);

        assert.deepStrictEqual(

            getAccount(username).team,

            team
        );
    });

    test("Starter does not have to lead", () => {

        updateTeam(username, [

            "cinderclaw",

            "emberfang"
        ]);

        assert.strictEqual(

            getAccount(username).team[0],

            "cinderclaw"
        );
    });

    test("Team update returns refreshed inventory", () => {

        const inventory = updateTeam(username, [

            "emberfang",

            "tidefang"
        ]);

        assert.strictEqual(

            inventory.team.length,

            2
        );
    });

    test("Team position is returned correctly", () => {

        const inventory = updateTeam(username, [

            "tidefang",

            "emberfang"
        ]);

        const starter = inventory.monsters.find(

            monster => monster.id === "emberfang"
        );

        assert.strictEqual(

            starter.teamPosition,

            1
        );
    });

    test("Invalid team does not modify saved account", () => {

        const before = getAccount(username);

        assert.throws(() => {

            updateTeam(username, [

                "emberfang",

                "oakguard"
            ]);
        });

        assert.deepStrictEqual(

            getAccount(username),

            before
        );
    });

    test("Team changes do not deduct currency", () => {

        updateTeam(username, [

            "emberfang",

            "cinderclaw"
        ]);

        assert.strictEqual(

            getAccount(username).currency,

            1000
        );
    });

    test("Team changes do not remove monster ownership", () => {

        updateTeam(username, [

            "emberfang",

            "cinderclaw"
        ]);

        assert.strictEqual(

            getAccount(username).ownedMonsters.length,

            4
        );
    });

    test("Team changes do not modify item inventory", () => {

        const before = getAccount(username).inventory;

        updateTeam(username, [

            "emberfang",

            "tidefang"
        ]);

        assert.deepStrictEqual(

            getAccount(username).inventory,

            before
        );
    });

    test("Team changes do not modify cosmetics", () => {

        const before = getAccount(username).cosmetics;

        updateTeam(username, [

            "emberfang",

            "tidefang"
        ]);

        assert.deepStrictEqual(

            getAccount(username).cosmetics,

            before
        );
    });

    test("Team changes are blocked during battle", () => {

        startComputerBattle(username, "easy");

        try {

            assert.throws(() => {

                updateTeam(username, [

                    "emberfang",

                    "tidefang"
                ]);
            });

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Inventory reports active battle", () => {

        startComputerBattle(username, "easy");

        try {

            assert.strictEqual(

                getInventoryState(username).inBattle,

                true
            );

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Computer battle uses saved three-monster team", () => {

        updateTeam(username, [

            "emberfang",

            "cinderclaw",

            "tidefang"
        ]);

        const battle = startComputerBattle(

            username,

            "easy"
        );

        try {

            assert.strictEqual(

                battle.players[0].team.length,

                3
            );

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Computer battle preserves team ordering", () => {

        const team = [

            "tidefang",

            "emberfang",

            "cinderclaw"
        ];

        updateTeam(username, team);

        const battle = startComputerBattle(

            username,

            "easy"
        );

        try {

            assert.deepStrictEqual(

                battle.players[0].team.map(

                    monster => monster.id
                ),

                team
            );

        } finally {

            forfeitPlayerBattle(username);
        }
    });

    test("Lead monster enters battle first", () => {

        updateTeam(username, [

            "cinderclaw",

            "emberfang"
        ]);

        const battle = startComputerBattle(

            username,

            "easy"
        );

        try {

            const player = battle.players[0];

            assert.strictEqual(

                player.team[player.activeIndex].id,

                "cinderclaw"
            );

        } finally {

            forfeitPlayerBattle(username);
        }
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