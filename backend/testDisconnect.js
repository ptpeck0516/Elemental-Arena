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
    DISCONNECT_TIMEOUT,
    getBattleState,
    hasActiveBattle,
    startComputerBattle,
    startMultiplayerBattle,
    submitMultiplayerAction,
    updatePlayerHeartbeat,
    checkDisconnectedPlayers,
    forfeitPlayerBattle
} = require("./battleManager");

initializeStorage();

let passed = 0;
let failed = 0;

const suffix = crypto.randomBytes(4).toString("hex");

const host = `dc_host_${suffix}`;
const guest = `dc_guest_${suffix}`;
const third = `dc_third_${suffix}`;

const usernames = [
    host,
    guest,
    third
];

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

function reset() {

    cleanupBattles();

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

function simulateDisconnect(
    battle,
    playerIndex
) {

    const now = Date.now();

    battle.lastHeartbeat = [
        now,
        now
    ];

    battle.lastHeartbeat[playerIndex] =
        now - DISCONNECT_TIMEOUT - 1;

    checkDisconnectedPlayers(now);
}

function attack(username, battle) {

    return submitMultiplayerAction(

        username,

        battle.id,

        {
            type: "attack",

            moveIndex: 0
        },

        battle.turn
    );
}

console.log("==============================");
console.log("Elemental Arena Disconnect Tests");
console.log("==============================");

try {

    test("PvP initializes two heartbeats", () => {

        const battle = startBattle();

        assert.strictEqual(
            battle.lastHeartbeat.length,
            2
        );

        assert.ok(
            battle.lastHeartbeat[0] > 0
        );

        assert.ok(
            battle.lastHeartbeat[1] > 0
        );
    });

    test("Host heartbeat updates independently", () => {

        const battle = startBattle();

        battle.lastHeartbeat[0] -= 1000;

        const previous =
            battle.lastHeartbeat[0];

        const guestHeartbeat =
            battle.lastHeartbeat[1];

        updatePlayerHeartbeat(battle, host);

        assert.ok(
            battle.lastHeartbeat[0] > previous
        );

        assert.strictEqual(
            battle.lastHeartbeat[1],
            guestHeartbeat
        );
    });

    test("Guest heartbeat updates independently", () => {

        const battle = startBattle();

        battle.lastHeartbeat[1] -= 1000;

        const previous =
            battle.lastHeartbeat[1];

        updatePlayerHeartbeat(battle, guest);

        assert.ok(
            battle.lastHeartbeat[1] > previous
        );
    });

    test("Nonparticipants cannot send heartbeats", () => {

        const battle = startBattle();

        assert.throws(() => {

            updatePlayerHeartbeat(
                battle,
                third
            );
        });
    });

    test("Healthy connections remain active", () => {

        const battle = startBattle();

        checkDisconnectedPlayers();

        assert.strictEqual(
            battle.status,
            "active"
        );
    });

    test("Short connection interruptions are tolerated", () => {

        const battle = startBattle();

        const now = Date.now();

        battle.lastHeartbeat[0] =
            now - DISCONNECT_TIMEOUT + 1000;

        checkDisconnectedPlayers(now);

        assert.strictEqual(
            battle.status,
            "active"
        );
    });

    test("Host timeout ends the battle", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        assert.strictEqual(
            battle.status,
            "finished"
        );

        assert.strictEqual(
            battle.finishReason,
            "disconnect"
        );
    });

    test("Guest timeout ends the battle", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 1);

        assert.strictEqual(
            battle.status,
            "finished"
        );

        assert.strictEqual(
            battle.finishReason,
            "disconnect"
        );
    });

    test("Host disconnect is identified", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        assert.deepStrictEqual(
            battle.disconnectedPlayers,
            [0]
        );
    });

    test("Guest disconnect is identified", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 1);

        assert.deepStrictEqual(
            battle.disconnectedPlayers,
            [1]
        );
    });

    test("Both disconnected players are identified", () => {

        const battle = startBattle();

        const now = Date.now();

        battle.lastHeartbeat = [

            now - DISCONNECT_TIMEOUT - 1,

            now - DISCONNECT_TIMEOUT - 1
        ];

        checkDisconnectedPlayers(now);

        assert.deepStrictEqual(
            battle.disconnectedPlayers,
            [0, 1]
        );
    });

    test("Disconnected battles have no winner", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        assert.strictEqual(
            battle.winner,
            null
        );
    });

    test("Disconnected battles award no currency", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 1);

        assert.strictEqual(
            getAccount(host).currency,
            0
        );

        assert.strictEqual(
            getAccount(guest).currency,
            0
        );
    });

    test("Disconnected battles award no wins", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        for (const username of [host, guest]) {

            const account = getAccount(username);

            assert.strictEqual(
                account.statistics.wins,
                0
            );

            assert.strictEqual(
                account.statistics.pvpWins,
                0
            );
        }
    });

    test("Disconnected battles award no losses", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 1);

        for (const username of [host, guest]) {

            const account = getAccount(username);

            assert.strictEqual(
                account.statistics.losses,
                0
            );

            assert.strictEqual(
                account.statistics.pvpLosses,
                0
            );
        }
    });

    test("Disconnect increments battle revision", () => {

        const battle = startBattle();

        const previous = battle.revision;

        simulateDisconnect(battle, 0);

        assert.strictEqual(
            battle.revision,
            previous + 1
        );
    });

    test("Repeated timeout checks do not modify results", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        const revision = battle.revision;

        checkDisconnectedPlayers();

        checkDisconnectedPlayers();

        assert.strictEqual(
            battle.revision,
            revision
        );
    });

    test("Disconnected battle state is available to both players", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 1);

        const hostState =
            getBattleState(battle, host);

        const guestState =
            getBattleState(battle, guest);

        assert.strictEqual(
            hostState.finishReason,
            "disconnect"
        );

        assert.strictEqual(
            guestState.finishReason,
            "disconnect"
        );
    });

    test("Disconnect information appears in battle state", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        const state = getBattleState(
            battle,
            guest
        );

        assert.deepStrictEqual(
            state.disconnectedPlayers,
            [0]
        );
    });

    test("Actions are rejected after disconnection", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        assert.throws(() => {

            attack(guest, battle);
        });
    });

    test("Heartbeat cannot restart a finished battle", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        updatePlayerHeartbeat(
            battle,
            host
        );

        assert.strictEqual(
            battle.status,
            "finished"
        );
    });

    test("Reconnect before timeout preserves battle", () => {

        const battle = startBattle();

        battle.lastHeartbeat[0] =
            Date.now() - 5000;

        updatePlayerHeartbeat(
            battle,
            host
        );

        checkDisconnectedPlayers();

        assert.strictEqual(
            battle.status,
            "active"
        );
    });

    test("Pending action does not prevent timeout", () => {

        const battle = startBattle();

        attack(host, battle);

        simulateDisconnect(battle, 1);

        assert.strictEqual(
            battle.finishReason,
            "disconnect"
        );
    });

    test("Intentional forfeit still awards victory", () => {

        startBattle();

        forfeitPlayerBattle(host);

        assert.strictEqual(
            getAccount(guest).statistics.pvpWins,
            1
        );
    });

    test("Intentional forfeit still records a loss", () => {

        startBattle();

        forfeitPlayerBattle(host);

        assert.strictEqual(
            getAccount(host).statistics.pvpLosses,
            1
        );
    });

    test("Intentional forfeit still awards 100 coins", () => {

        startBattle();

        forfeitPlayerBattle(host);

        assert.strictEqual(
            getAccount(guest).currency,
            100
        );
    });

    test("Disconnected battle cannot become a forfeit", () => {

        const battle = startBattle();

        simulateDisconnect(battle, 0);

        forfeitPlayerBattle(host);

        assert.strictEqual(
            battle.finishReason,
            "disconnect"
        );

        assert.strictEqual(
            getAccount(guest).currency,
            0
        );
    });

    test("Players can start new battles after disconnect", () => {

        const firstBattle = startBattle();

        simulateDisconnect(firstBattle, 0);

        const secondBattle = startBattle();

        assert.notStrictEqual(
            firstBattle.id,
            secondBattle.id
        );

        assert.strictEqual(
            secondBattle.status,
            "active"
        );
    });

    test("Computer battles are unaffected by heartbeat monitoring", () => {

        const battle = startComputerBattle(
            host,
            "easy"
        );

        checkDisconnectedPlayers(
            Date.now() + 60000
        );

        assert.strictEqual(
            battle.status,
            "active"
        );
    });

    test("Consumed items remain consumed after disconnect", () => {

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

        simulateDisconnect(battle, 1);

        assert.strictEqual(
            getAccount(host).inventory.potion,
            2
        );
    });

} finally {

    cleanupBattles();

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