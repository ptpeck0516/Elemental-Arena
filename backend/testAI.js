const assert = require("assert");
const path = require("path");

const {
    readJSON,
    DATA_DIR
} = require("./storage");

const {
    createBattle,
    getActiveMonster,
    validateAction,
    submitAction,
    forfeitBattle
} = require("./battleEngine");

const {
    getAvailableAttacks,
    evaluateAttacks,
    chooseComputerAction,
    generateComputerTeam
} = require("./computerAI");

const monsters = readJSON(
    path.join(DATA_DIR, "monsters.json")
);

let passed = 0;
let failed = 0;

function test(name, callback) {
    try {
        callback();

        console.log(`PASS: ${name}`);

        passed++;

    } catch (error) {
        console.error(`FAIL: ${name}`);
        console.error(error.message);

        failed++;
    }
}

function newBattle(
    playerTeam = ["emberfang"],
    computerTeam = ["aquafin"],
    computerInventory = {}
) {
    return createBattle(
        {
            username: "Player",
            team: playerTeam
        },

        {
            username: "Computer",
            team: computerTeam,
            inventory: computerInventory
        },

        monsters,

        "computer"
    );
}

console.log("==============================");
console.log("Elemental Arena AI Tests");
console.log("==============================");

test("AI recognizes four available attacks", () => {
    const battle = newBattle();

    const monster = getActiveMonster(
        battle.players[1]
    );

    assert.strictEqual(
        getAvailableAttacks(monster).length,
        4
    );
});

test("AI excludes moves with zero PP", () => {
    const battle = newBattle();

    const monster = getActiveMonster(
        battle.players[1]
    );

    monster.moves[0].pp = 0;

    assert.strictEqual(
        getAvailableAttacks(monster).length,
        3
    );
});

test("AI calculates type effectiveness", () => {
    const battle = newBattle();

    const attacker = getActiveMonster(
        battle.players[1]
    );

    const defender = getActiveMonster(
        battle.players[0]
    );

    const attacks = evaluateAttacks(
        attacker,
        defender
    );

    assert.strictEqual(
        attacks[0].effectiveness,
        2
    );

    assert.strictEqual(
        attacks[0].damage,
        80
    );
});

test("Hard AI selects strongest attack", () => {
    const battle = newBattle();

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.type,
        "attack"
    );

    assert.strictEqual(
        action.moveIndex,
        2
    );
});

test("AI conserves stronger finishing attacks", () => {
    const battle = newBattle();

    battle.players[0].team[0].hp = 25;

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.moveIndex,
        0
    );
});

test("AI avoids exhausted strongest attack", () => {
    const battle = newBattle();

    battle.players[1].team[0].moves[2].pp = 0;

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.moveIndex,
        1
    );
});

test("AI uses Struggle when all PP is exhausted", () => {
    const battle = newBattle();

    battle.players[1].team[0].moves.forEach(
        move => {
            move.pp = 0;
        }
    );

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.type,
        "struggle"
    );
});

test("Easy AI selects valid attacks", () => {
    const battle = newBattle();

    for (let i = 0; i < 100; i++) {

        const action = chooseComputerAction(
            battle,
            1,
            "easy"
        );

        assert.strictEqual(
            validateAction(
                battle,
                1,
                action
            ).valid,
            true
        );
    }
});

test("Normal AI selects valid attacks", () => {
    const battle = newBattle();

    for (let i = 0; i < 100; i++) {

        const action = chooseComputerAction(
            battle,
            1,
            "normal"
        );

        assert.strictEqual(
            validateAction(
                battle,
                1,
                action
            ).valid,
            true
        );
    }
});

test("Hard AI uses Potion at low HP", () => {
    const battle = newBattle(
        ["emberfang"],
        ["aquafin"],
        { potion: 1 }
    );

    battle.players[1].team[0].hp = 20;

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.type,
        "item"
    );

    assert.strictEqual(
        action.itemId,
        "potion"
    );
});

test("Hard AI prefers Super Potion when useful", () => {
    const battle = newBattle(
        ["emberfang"],
        ["aquafin"],
        {
            potion: 1,
            superPotion: 1
        }
    );

    battle.players[1].team[0].hp = 20;

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.itemId,
        "superPotion"
    );
});

test("AI does not heal at full HP", () => {
    const battle = newBattle(
        ["emberfang"],
        ["aquafin"],
        { potion: 1 }
    );

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.type,
        "attack"
    );
});

test("Hard AI switches to a favorable matchup", () => {
    const battle = newBattle(
        ["aquafin"],
        ["emberfang", "thornling"]
    );

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.type,
        "switch"
    );

    assert.strictEqual(
        action.monsterIndex,
        1
    );
});

test("AI does not switch to fainted monsters", () => {
    const battle = newBattle(
        ["aquafin"],
        ["emberfang", "thornling"]
    );

    battle.players[1].team[1].hp = 0;

    battle.players[1].team[1].fainted = true;

    const action = chooseComputerAction(
        battle,
        1,
        "hard"
    );

    assert.strictEqual(
        action.type,
        "attack"
    );
});

test("Computer team matches one-monster player team", () => {
    const team = generateComputerTeam(
        ["emberfang"],
        monsters
    );

    assert.strictEqual(team.length, 1);
});

test("Computer team matches two-monster player team", () => {
    const team = generateComputerTeam(
        ["emberfang", "aquafin"],
        monsters
    );

    assert.strictEqual(team.length, 2);
});

test("Computer team matches three-monster player team", () => {
    const team = generateComputerTeam(
        ["emberfang", "aquafin", "thornling"],
        monsters
    );

    assert.strictEqual(team.length, 3);
});

test("Computer team contains no duplicate monsters", () => {
    const team = generateComputerTeam(
        ["emberfang", "aquafin", "thornling"],
        monsters
    );

    assert.strictEqual(
        new Set(team).size,
        team.length
    );
});

test("AI returns no action after battle ends", () => {
    const battle = newBattle();

    forfeitBattle(battle, 0);

    assert.strictEqual(
        chooseComputerAction(battle),
        null
    );
});

test("Computer AI completes a full battle", () => {
    const battle = newBattle();

    let turns = 0;

    while (
        battle.status === "active" &&
        turns < 200
    ) {
        const playerAction = chooseComputerAction(
            battle,
            0,
            "hard"
        );

        const computerAction = chooseComputerAction(
            battle,
            1,
            "hard"
        );

        assert.ok(playerAction);
        assert.ok(computerAction);

        const firstResult = submitAction(
            battle,
            0,
            playerAction
        );

        const secondResult = submitAction(
            battle,
            1,
            computerAction
        );

        assert.strictEqual(
            firstResult.valid,
            true
        );

        assert.strictEqual(
            secondResult.valid,
            true
        );

        turns++;
    }

    assert.strictEqual(
        battle.status,
        "finished"
    );

    assert.ok(
        [0, 1].includes(battle.winner)
    );
});

console.log("==============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("==============================");

if (failed > 0) {
    process.exitCode = 1;
}