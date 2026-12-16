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
    getPlayerBattle,
    getBattleState,
    hasActiveBattle,
    startComputerBattle,
    startMultiplayerBattle,
    submitMultiplayerAction,
    submitBattleAction,
    forfeitPlayerBattle
} = require("./battleManager");

const {
    createRoom,
    joinRoom,
    getPlayerRoom,
    startRoomBattle,
    deleteRoom
} = require("./multiplayer");

initializeStorage();

let passed = 0;
let failed = 0;

const suffix = crypto.randomBytes(4).toString("hex");

const host = `pvp_host_${suffix}`;

const guest = `pvp_guest_${suffix}`;

const third = `pvp_third_${suffix}`;

const usernames = [host, guest, third];

function resetAccount(username, starter) {

    saveAccount({

        username: username,

        starter: starter,

        currency: 0,

        statistics: {

            wins: 0,
            losses: 0,

            computerWins: 0,
            computerLosses: 0,

            pvpWins: 0,
            pvpLosses: 0
        },

        ownedMonsters: [starter],

        team: [starter],

        inventory: {

            potion: 3,

            superPotion: 2
        },

        cosmetics: {

            owned: [],

            equippedBackground: "default"
        },

        battleHistory: [],

        createdAt: new Date().toISOString()
    });
}

function cleanupBattles() {

    usernames.forEach(username => {

        if (hasActiveBattle(username)) {

            forfeitPlayerBattle(username);
        }
    });
}

function cleanupRooms() {

    usernames.forEach(username => {

        const room = getPlayerRoom(username);

        if (room) {

            deleteRoom(room.code);
        }
    });
}

function reset() {

    cleanupBattles();

    cleanupRooms();

    resetAccount(host, "emberfang");

    resetAccount(guest, "thornling");

    resetAccount(third, "aquafin");
}

function test(name, callback) {

    try {

        reset();

        callback();

        console.log(`PASS: ${name}`);

        passed++;

    } catch (error) {

        console.error(`FAIL: ${name}`);

        console.error(error.message);

        failed++;
    }
}

function startBattle() {

    return startMultiplayerBattle(
        host,
        guest
    );
}

function attack(
    username,
    battle,
    moveIndex = 0
) {

    return submitMultiplayerAction(

        username,

        battle.id,

        {
            type: "attack",

            moveIndex: moveIndex
        },

        battle.turn
    );
}

function finishBattle(battle) {

    let turns = 0;

    while (
        battle.status === "active" &&
        turns < 100
    ) {

        for (const username of [host, guest]) {

            if (battle.status !== "active") {

                break;
            }

            const index =
                username === host ? 0 : 1;

            const player = battle.players[index];

            if (player.action !== null) {

                continue;
            }

            const monster =
                player.team[player.activeIndex];

            let moveIndex = monster.moves.findIndex(

                move => move.pp > 0 &&
                move.power === 40
            );

            if (moveIndex === -1) {

                moveIndex = monster.moves.findIndex(
                    move => move.pp > 0
                );
            }

            const action = moveIndex === -1

                ? {
                    type: "struggle"
                }

                : {
                    type: "attack",
                    moveIndex: moveIndex
                };

            submitMultiplayerAction(

                username,

                battle.id,

                action,

                battle.turn
            );
        }

        turns++;
    }

    assert.strictEqual(
        battle.status,
        "finished"
    );
}

console.log("==============================");
console.log("Elemental Arena PvP Tests");
console.log("==============================");

try {

    test("Multiplayer battle can be created", () => {

        const battle = startBattle();

        assert.strictEqual(battle.mode, "pvp");

        assert.strictEqual(battle.status, "active");
    });

    test("Both players share the same battle ID", () => {

        const battle = startBattle();

        assert.strictEqual(
            getPlayerBattle(host).id,
            battle.id
        );

        assert.strictEqual(
            getPlayerBattle(guest).id,
            battle.id
        );
    });

    test("Host has player index zero", () => {

        const battle = startBattle();

        assert.strictEqual(
            getBattleState(battle, host).playerIndex,
            0
        );
    });

    test("Guest has player index one", () => {

        const battle = startBattle();

        assert.strictEqual(
            getBattleState(battle, guest).playerIndex,
            1
        );
    });

    test("Players cannot battle themselves", () => {

        assert.throws(() => {

            startMultiplayerBattle(host, host);
        });
    });

    test("Active players cannot start another battle", () => {

        startBattle();

        assert.throws(() => {

            startMultiplayerBattle(host, third);
        });
    });

    test("Active PvP player cannot start computer battle", () => {

        startBattle();

        assert.throws(() => {

            startComputerBattle(host, "easy");
        });
    });

    test("First action waits for opponent", () => {

        const battle = startBattle();

        const state = attack(host, battle);

        assert.strictEqual(state.turn, 1);

        assert.strictEqual(
            state.players[0].actionSelected,
            true
        );

        assert.strictEqual(
            state.players[1].actionSelected,
            false
        );
    });

    test("HP remains unchanged before both actions", () => {

        const battle = startBattle();

        attack(host, battle);

        assert.strictEqual(
            battle.players[0].team[0].hp,
            100
        );

        assert.strictEqual(
            battle.players[1].team[0].hp,
            120
        );
    });

    test("Opponent action details remain hidden", () => {

        const battle = startBattle();

        attack(host, battle);

        const state = getBattleState(
            battle,
            guest
        );

        assert.strictEqual(
            state.players[0].action,
            undefined
        );

        assert.strictEqual(
            state.players[0].actionSelected,
            true
        );
    });

    test("Opponent inventory remains hidden", () => {

        const battle = startBattle();

        const state = getBattleState(
            battle,
            host
        );

        assert.strictEqual(
            state.players[1].inventory,
            undefined
        );
    });

    test("Second action resolves the turn", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        assert.strictEqual(battle.turn, 2);
    });

    test("Resolved turn increases revision", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        assert.strictEqual(battle.revision, 1);
    });

    test("Resolved actions are cleared", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        assert.strictEqual(
            battle.players[0].action,
            null
        );

        assert.strictEqual(
            battle.players[1].action,
            null
        );
    });

    test("Duplicate actions are rejected", () => {

        const battle = startBattle();

        attack(host, battle);

        assert.throws(() => {

            attack(host, battle);
        });
    });

    test("Outdated turn submissions are rejected", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        assert.throws(() => {

            submitMultiplayerAction(

                host,

                battle.id,

                {
                    type: "attack",

                    moveIndex: 0
                },

                1
            );
        });
    });

    test("Nonparticipants cannot submit actions", () => {

        const battle = startBattle();

        assert.throws(() => {

            attack(third, battle);
        });
    });

    test("Nonparticipants cannot retrieve battle state", () => {

        const battle = startBattle();

        assert.throws(() => {

            getBattleState(battle, third);
        });
    });

    test("Guest can submit an action first", () => {

        const battle = startBattle();

        attack(guest, battle);

        attack(host, battle);

        assert.strictEqual(battle.turn, 2);
    });

    test("Both players receive identical HP values", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        const hostState = getBattleState(
            battle,
            host
        );

        const guestState = getBattleState(
            battle,
            guest
        );

        assert.deepStrictEqual(

            hostState.players.map(
                player => player.team
            ),

            guestState.players.map(
                player => player.team
            )
        );
    });

    test("Elemental damage is applied in PvP", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        assert.strictEqual(
            battle.players[1].team[0].hp,
            90
        );
    });

    test("PP decreases after resolving actions", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        assert.strictEqual(
            battle.players[0].team[0].moves[0].pp,
            14
        );
    });

    test("Multiplayer battle can reach completion", () => {

        const battle = startBattle();

        finishBattle(battle);

        assert.strictEqual(
            battle.status,
            "finished"
        );
    });

    test("PvP winner receives 100 coins", () => {

        const battle = startBattle();

        finishBattle(battle);

        const winner =
            battle.players[battle.winner].username;

        assert.strictEqual(
            getAccount(winner).currency,
            100
        );
    });

    test("PvP winner receives a win", () => {

        const battle = startBattle();

        finishBattle(battle);

        const winner =
            battle.players[battle.winner].username;

        const account = getAccount(winner);

        assert.strictEqual(
            account.statistics.wins,
            1
        );

        assert.strictEqual(
            account.statistics.pvpWins,
            1
        );
    });

    test("PvP loser receives a loss", () => {

        const battle = startBattle();

        finishBattle(battle);

        const loser =
            battle.players[1 - battle.winner].username;

        const account = getAccount(loser);

        assert.strictEqual(
            account.statistics.losses,
            1
        );

        assert.strictEqual(
            account.statistics.pvpLosses,
            1
        );

        assert.strictEqual(
            account.currency,
            0
        );
    });

    test("PvP does not modify computer statistics", () => {

        const battle = startBattle();

        finishBattle(battle);

        for (const username of [host, guest]) {

            const account = getAccount(username);

            assert.strictEqual(
                account.statistics.computerWins,
                0
            );

            assert.strictEqual(
                account.statistics.computerLosses,
                0
            );
        }
    });

    test("PvP rewards cannot be duplicated", () => {

        const battle = startBattle();

        finishBattle(battle);

        const winner =
            battle.players[battle.winner].username;

        for (let i = 0; i < 5; i++) {

            getBattleState(battle, winner);
        }

        assert.strictEqual(
            getAccount(winner).currency,
            100
        );
    });

    test("Forfeiting awards opponent victory", () => {

        startBattle();

        forfeitPlayerBattle(host);

        assert.strictEqual(
            getAccount(guest).statistics.pvpWins,
            1
        );

        assert.strictEqual(
            getAccount(host).statistics.pvpLosses,
            1
        );
    });

    test("Completed battle remains available to opponent", () => {

        const battle = startBattle();

        finishBattle(battle);

        startComputerBattle(host, "easy");

        assert.strictEqual(
            getPlayerBattle(guest).id,
            battle.id
        );
    });

    test("Room can launch a multiplayer battle", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        startRoomBattle(host);

        assert.strictEqual(
            room.status,
            "started"
        );

        assert.ok(room.battleId);
    });

    test("Guest cannot launch room battle", () => {

        const room = createRoom(host);

        joinRoom(guest, room.code);

        assert.throws(() => {

            startRoomBattle(guest);
        });
    });

    test("Unified action function supports PvP", () => {

        const battle = startBattle();

        const state = submitBattleAction(

            host,

            battle.id,

            {
                type: "attack",

                moveIndex: 0
            },

            battle.turn
        );

        assert.strictEqual(
            state.players[0].actionSelected,
            true
        );
    });

    test("PvP item consumption persists", () => {

        const battle = startBattle();

        attack(host, battle);

        attack(guest, battle);

        submitMultiplayerAction(

            host,

            battle.id,

            {
                type: "item",

                itemId: "potion"
            },

            battle.turn
        );

        attack(guest, battle);

        assert.strictEqual(
            getAccount(host).inventory.potion,
            2
        );
    });

    test("New PvP battle restores HP and PP", () => {

        const firstBattle = startBattle();

        finishBattle(firstBattle);

        const secondBattle = startBattle();

        for (const player of secondBattle.players) {

            for (const monster of player.team) {

                assert.strictEqual(
                    monster.hp,
                    monster.maxHP
                );

                for (const move of monster.moves) {

                    assert.strictEqual(
                        move.pp,
                        move.maxPP
                    );
                }
            }
        }
    });

} finally {

    cleanupBattles();

    cleanupRooms();

    usernames.forEach(username => {

        const accountPath = path.join(
            ACCOUNTS_DIR,
            `${username}.json`
        );

        if (fs.existsSync(accountPath)) {

            fs.unlinkSync(accountPath);
        }
    });
}

console.log("==============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("==============================");

if (failed > 0) {

    process.exitCode = 1;
}