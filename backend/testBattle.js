const assert = require("assert");
const path = require("path");

const {
    readJSON,
    DATA_DIR
} = require("./storage");

const {
    getTypeMultiplier,
    calculateDamage,
    createBattle,
    getActiveMonster,
    submitAction,
    forfeitBattle,
    disconnectBattle
} = require("./battleEngine");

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

// Create a fresh battle for each test
function newBattle(
    firstTeam = ["emberfang"],
    secondTeam = ["aquafin"],
    inventory = {}
) {
    return createBattle(
        {
            username: "PlayerOne",
            team: firstTeam,
            inventory: inventory
        },

        {
            username: "PlayerTwo",
            team: secondTeam
        },

        monsters,

        "computer"
    );
}

// Submit attacks for both participants
function attackTurn(
    battle,
    firstMove = 0,
    secondMove = 0
) {
    submitAction(battle, 0, {
        type: "attack",
        moveIndex: firstMove
    });

    return submitAction(battle, 1, {
        type: "attack",
        moveIndex: secondMove
    });
}

console.log("==============================");
console.log("Elemental Arena Battle Tests");
console.log("==============================");

// Type effectiveness

test("Fire is effective against Grass", () => {
    assert.strictEqual(
        getTypeMultiplier("Fire", "Grass"),
        2
    );
});

test("Water is effective against Fire", () => {
    assert.strictEqual(
        getTypeMultiplier("Water", "Fire"),
        2
    );
});

test("Grass is effective against Water", () => {
    assert.strictEqual(
        getTypeMultiplier("Grass", "Water"),
        2
    );
});

test("Fire is weak against Water", () => {
    assert.strictEqual(
        getTypeMultiplier("Fire", "Water"),
        0.5
    );
});

test("Water is weak against Grass", () => {
    assert.strictEqual(
        getTypeMultiplier("Water", "Grass"),
        0.5
    );
});

test("Grass is weak against Fire", () => {
    assert.strictEqual(
        getTypeMultiplier("Grass", "Fire"),
        0.5
    );
});

test("Same-type attacks are neutral", () => {
    assert.strictEqual(
        getTypeMultiplier("Fire", "Fire"),
        1
    );
});

test("Normal attacks are neutral", () => {
    assert.strictEqual(
        getTypeMultiplier("Normal", "Grass"),
        1
    );
});

// Damage

test("Super-effective damage calculation", () => {
    const damage = calculateDamage(
        {
            type: "Fire",
            power: 40
        },

        {
            type: "Grass"
        }
    );

    assert.strictEqual(damage, 80);
});

test("Resistant damage calculation", () => {
    const damage = calculateDamage(
        {
            type: "Fire",
            power: 40
        },

        {
            type: "Water"
        }
    );

    assert.strictEqual(damage, 20);
});

// Battle initialization

test("Battle starts with full HP", () => {
    const battle = newBattle();

    const monster = getActiveMonster(
        battle.players[0]
    );

    assert.strictEqual(
        monster.hp,
        monster.maxHP
    );
});

test("Battle starts with full PP", () => {
    const battle = newBattle();

    const monster = getActiveMonster(
        battle.players[0]
    );

    monster.moves.forEach(move => {
        assert.strictEqual(move.pp, move.maxPP);
    });
});

test("Three-monster teams are supported", () => {
    const battle = newBattle([
        "emberfang",
        "aquafin",
        "thornling"
    ]);

    assert.strictEqual(
        battle.players[0].team.length,
        3
    );
});

test("Empty teams are rejected", () => {
    assert.throws(() => newBattle([]));
});

test("Duplicate monsters are rejected", () => {
    assert.throws(() => newBattle([
        "emberfang",
        "emberfang"
    ]));
});

// Turn resolution

test("Turn waits for both players", () => {
    const battle = newBattle();

    const result = submitAction(battle, 0, {
        type: "attack",
        moveIndex: 0
    });

    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.resolved, false);

    assert.strictEqual(battle.turn, 1);
});

test("Duplicate actions are rejected", () => {
    const battle = newBattle();

    submitAction(battle, 0, {
        type: "attack",
        moveIndex: 0
    });

    const result = submitAction(battle, 0, {
        type: "attack",
        moveIndex: 1
    });

    assert.strictEqual(result.valid, false);
});

test("Faster monster attacks first", () => {
    const battle = newBattle();

    attackTurn(battle);

    const firstAttack = battle.events.find(event =>
        event.type === "attack"
    );

    assert.strictEqual(
        firstAttack.attackerIndex,
        0
    );
});

test("Attacks reduce HP correctly", () => {
    const battle = newBattle();

    attackTurn(battle, 2, 2);

    assert.strictEqual(
        battle.players[0].team[0].hp,
        20
    );

    assert.strictEqual(
        battle.players[1].team[0].hp,
        90
    );
});

test("Attacks consume PP", () => {
    const battle = newBattle();

    attackTurn(battle, 2, 2);

    assert.strictEqual(
        battle.players[0].team[0].moves[2].pp,
        4
    );

    assert.strictEqual(
        battle.players[1].team[0].moves[2].pp,
        4
    );
});

test("Completed turns increment turn counter", () => {
    const battle = newBattle();

    attackTurn(battle);

    assert.strictEqual(battle.turn, 2);
});

test("Moves with no PP are rejected", () => {
    const battle = newBattle();

    battle.players[0].team[0].moves[0].pp = 0;

    const result = submitAction(battle, 0, {
        type: "attack",
        moveIndex: 0
    });

    assert.strictEqual(result.valid, false);
});

test("Struggle is available when all PP is exhausted", () => {
    const battle = newBattle();

    battle.players[0].team[0].moves.forEach(move => {
        move.pp = 0;
    });

    const result = submitAction(battle, 0, {
        type: "struggle"
    });

    assert.strictEqual(result.valid, true);
});

test("Struggle is rejected when moves remain", () => {
    const battle = newBattle();

    const result = submitAction(battle, 0, {
        type: "struggle"
    });

    assert.strictEqual(result.valid, false);
});

// Switching

test("Player can switch monsters", () => {
    const battle = newBattle([
        "emberfang",
        "thornling"
    ]);

    submitAction(battle, 0, {
        type: "switch",
        monsterIndex: 1
    });

    submitAction(battle, 1, {
        type: "attack",
        moveIndex: 0
    });

    assert.strictEqual(
        getActiveMonster(battle.players[0]).id,
        "thornling"
    );
});

test("Cannot switch to active monster", () => {
    const battle = newBattle();

    const result = submitAction(battle, 0, {
        type: "switch",
        monsterIndex: 0
    });

    assert.strictEqual(result.valid, false);
});

test("Cannot switch to fainted monster", () => {
    const battle = newBattle([
        "emberfang",
        "thornling"
    ]);

    battle.players[0].team[1].fainted = true;
    battle.players[0].team[1].hp = 0;

    const result = submitAction(battle, 0, {
        type: "switch",
        monsterIndex: 1
    });

    assert.strictEqual(result.valid, false);
});

// Items

test("Potion restores 30 HP", () => {
    const battle = newBattle(
        ["emberfang"],
        ["aquafin"],
        { potion: 1 }
    );

    battle.players[0].team[0].hp = 40;

    submitAction(battle, 0, {
        type: "item",
        itemId: "potion"
    });

    submitAction(battle, 1, {
        type: "attack",
        moveIndex: 0
    });

    const healEvent = battle.events.find(event =>
        event.type === "heal"
    );

    assert.strictEqual(
        healEvent.restoredHP,
        30
    );

    assert.strictEqual(
        battle.players[0].inventory.potion,
        0
    );
});

test("Healing cannot exceed maximum HP", () => {
    const battle = newBattle(
        ["emberfang"],
        ["aquafin"],
        { superPotion: 1 }
    );

    battle.players[0].team[0].hp = 90;

    submitAction(battle, 0, {
        type: "item",
        itemId: "superPotion"
    });

    submitAction(battle, 1, {
        type: "attack",
        moveIndex: 0
    });

    const healEvent = battle.events.find(event =>
        event.type === "heal"
    );

    assert.strictEqual(
        healEvent.remainingHP,
        100
    );

    assert.strictEqual(
        healEvent.restoredHP,
        10
    );
});

test("Cannot use unowned items", () => {
    const battle = newBattle();

    battle.players[0].team[0].hp = 50;

    const result = submitAction(battle, 0, {
        type: "item",
        itemId: "potion"
    });

    assert.strictEqual(result.valid, false);
});

// Fainting and victory

test("Monster faints at zero HP", () => {
    const battle = newBattle();

    battle.players[1].team[0].hp = 5;

    attackTurn(battle);

    assert.strictEqual(
        battle.players[1].team[0].hp,
        0
    );

    assert.strictEqual(
        battle.players[1].team[0].fainted,
        true
    );
});

test("Fainted monster cannot execute its attack", () => {
    const battle = newBattle();

    battle.players[1].team[0].hp = 5;

    const originalPP =
        battle.players[1].team[0].moves[0].pp;

    attackTurn(battle);

    assert.strictEqual(
        battle.players[1].team[0].moves[0].pp,
        originalPP
    );

    assert.strictEqual(
        battle.players[0].team[0].hp,
        100
    );
});

test("Fainted monsters are replaced automatically", () => {
    const battle = newBattle(
        ["emberfang"],
        ["aquafin", "thornling"]
    );

    battle.players[1].team[0].hp = 5;

    attackTurn(battle);

    assert.strictEqual(
        battle.status,
        "active"
    );

    assert.strictEqual(
        getActiveMonster(battle.players[1]).id,
        "thornling"
    );
});

test("Defeating all monsters ends battle", () => {
    const battle = newBattle();

    battle.players[1].team[0].hp = 5;

    attackTurn(battle);

    assert.strictEqual(
        battle.status,
        "finished"
    );

    assert.strictEqual(battle.winner, 0);
});

test("Victory awards 100 coins", () => {
    const battle = newBattle();

    battle.players[1].team[0].hp = 5;

    attackTurn(battle);

    assert.strictEqual(battle.reward, 100);
});

test("Finished battles reject further actions", () => {
    const battle = newBattle();

    battle.players[1].team[0].hp = 5;

    attackTurn(battle);

    const result = submitAction(battle, 0, {
        type: "attack",
        moveIndex: 0
    });

    assert.strictEqual(result.valid, false);
});

// Forfeits and disconnections

test("Forfeiting awards opponent victory", () => {
    const battle = newBattle();

    forfeitBattle(battle, 0);

    assert.strictEqual(battle.winner, 1);

    assert.strictEqual(
        battle.finishReason,
        "forfeit"
    );
});

test("Disconnect produces no winner", () => {
    const battle = newBattle();

    disconnectBattle(battle);

    assert.strictEqual(battle.winner, null);

    assert.strictEqual(battle.reward, 0);

    assert.strictEqual(
        battle.finishReason,
        "disconnect"
    );
});

console.log("==============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("==============================");

if (failed > 0) {
    process.exitCode = 1;
}