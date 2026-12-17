const TYPE_CHART = {
    Fire: {
        Fire: 1,
        Water: 0.5,
        Grass: 2
    },

    Water: {
        Fire: 2,
        Water: 1,
        Grass: 0.5
    },

    Grass: {
        Fire: 0.5,
        Water: 2,
        Grass: 1
    },

    Normal: {
        Fire: 1,
        Water: 1,
        Grass: 1
    }
};

const WIN_REWARD = 100;

// Determine type effectiveness
function getTypeMultiplier(attackType, defenderType) {
    return TYPE_CHART[attackType]?.[defenderType] ?? 1;
}

// Calculate damage
function calculateDamage(move, defender) {
    const multiplier = getTypeMultiplier(
        move.type,
        defender.type
    );

    return Math.max(
        1,
        Math.floor(move.power * multiplier)
    );
}

// Create an independent battle monster
function createBattleMonster(monster) {
    return {
        id: monster.id,
        name: monster.name,
        type: monster.type,
        icon: monster.icon,
        image: monster.image || null,

        maxHP: monster.maxHP,
        hp: monster.maxHP,

        speed: monster.speed,

        fainted: false,

        moves: monster.moves.map(move => ({
            name: move.name,
            type: move.type,
            power: move.power,
            maxPP: move.pp,
            pp: move.pp
        }))
    };
}

// Create a battle team from monster IDs
function createBattleTeam(teamIds, monsters) {
    if (
        !Array.isArray(teamIds) ||
        teamIds.length < 1 ||
        teamIds.length > 3
    ) {
        throw new Error(
            "A battle team must contain 1-3 monsters."
        );
    }

    if (new Set(teamIds).size !== teamIds.length) {
        throw new Error(
            "Duplicate monsters are not allowed."
        );
    }

    return teamIds.map(id => {
        const monster = monsters.find(entry =>
            entry.id === id
        );

        if (!monster) {
            throw new Error(`Monster not found: ${id}`);
        }

        return createBattleMonster(monster);
    });
}

// Create a participant
function createParticipant(
    username,
    teamIds,
    monsters,
    inventory = {}
) {
    return {
        username: username,

        team: createBattleTeam(
            teamIds,
            monsters
        ),

        activeIndex: 0,

        inventory: {
            potion: inventory.potion ?? 0,
            superPotion: inventory.superPotion ?? 0
        },

        action: null
    };
}

// Create a new battle
function createBattle(
    player,
    opponent,
    monsters,
    mode = "computer"
) {
    if (!["computer", "pvp"].includes(mode)) {
        throw new Error("Invalid battle mode.");
    }

    return {
        mode: mode,

        turn: 1,

        status: "active",

        winner: null,

        finishReason: null,

        reward: 0,

        players: [
            createParticipant(
                player.username,
                player.team,
                monsters,
                player.inventory
            ),

            createParticipant(
                opponent.username,
                opponent.team,
                monsters,
                opponent.inventory
            )
        ],

        log: [
            `${player.username} challenged ${opponent.username}!`
        ],

        events: [],

        createdAt: Date.now()
    };
}

// Get the currently active monster
function getActiveMonster(player) {
    return player.team[player.activeIndex];
}

// Determine whether a player has remaining monsters
function hasAvailableMonsters(player) {
    return player.team.some(monster =>
        !monster.fainted
    );
}

// Add a message to the battle log
function addLog(battle, message) {
    battle.log.push(message);
}

// Add an animation event
function addEvent(battle, event) {
    battle.events.push(event);
}

// Check whether all moves have exhausted their PP
function hasUsableMoves(monster) {
    return monster.moves.some(move =>
        move.pp > 0
    );
}

// Validate a player's action
function validateAction(battle, playerIndex, action) {
    if (battle.status !== "active") {
        return {
            valid: false,
            message: "This battle is not active."
        };
    }

    const player = battle.players[playerIndex];

    if (!player || !action || typeof action !== "object") {
        return {
            valid: false,
            message: "Invalid action."
        };
    }

    const monster = getActiveMonster(player);

    if (monster.fainted) {
        return {
            valid: false,
            message: "Your active monster has fainted."
        };
    }

    switch (action.type) {

        case "attack": {
            if (
                !Number.isInteger(action.moveIndex) ||
                action.moveIndex < 0 ||
                action.moveIndex >= monster.moves.length
            ) {
                return {
                    valid: false,
                    message: "Invalid move."
                };
            }

            const move = monster.moves[action.moveIndex];

            if (move.pp <= 0) {
                return {
                    valid: false,
                    message: "This move has no PP remaining."
                };
            }

            break;
        }

        case "switch": {
            if (
                !Number.isInteger(action.monsterIndex) ||
                action.monsterIndex < 0 ||
                action.monsterIndex >= player.team.length
            ) {
                return {
                    valid: false,
                    message: "Invalid monster."
                };
            }

            if (action.monsterIndex === player.activeIndex) {
                return {
                    valid: false,
                    message: "This monster is already active."
                };
            }

            if (player.team[action.monsterIndex].fainted) {
                return {
                    valid: false,
                    message: "This monster has fainted."
                };
            }

            break;
        }

        case "item": {
            const allowedItems = [
                "potion",
                "superPotion"
            ];

            if (!allowedItems.includes(action.itemId)) {
                return {
                    valid: false,
                    message: "Invalid battle item."
                };
            }

            if (player.inventory[action.itemId] <= 0) {
                return {
                    valid: false,
                    message: "You do not own this item."
                };
            }

            if (monster.hp >= monster.maxHP) {
                return {
                    valid: false,
                    message: "Your monster already has full HP."
                };
            }

            break;
        }

        case "struggle": {
            if (hasUsableMoves(monster)) {
                return {
                    valid: false,
                    message: "You still have usable moves."
                };
            }

            break;
        }

        default:
            return {
                valid: false,
                message: "Unknown battle action."
            };
    }

    return {
        valid: true
    };
}

// Determine action priority
function getActionPriority(action) {
    switch (action.type) {
        case "switch":
            return 3;

        case "item":
            return 2;

        case "attack":
        case "struggle":
            return 1;

        default:
            return 0;
    }
}

// Determine which participant acts first
function determineTurnOrder(battle) {
    const firstPlayer = battle.players[0];
    const secondPlayer = battle.players[1];

    const firstPriority = getActionPriority(
        firstPlayer.action
    );

    const secondPriority = getActionPriority(
        secondPlayer.action
    );

    if (firstPriority > secondPriority) {
        return [0, 1];
    }

    if (secondPriority > firstPriority) {
        return [1, 0];
    }

    const firstMonster = getActiveMonster(firstPlayer);
    const secondMonster = getActiveMonster(secondPlayer);

    if (firstMonster.speed > secondMonster.speed) {
        return [0, 1];
    }

    if (secondMonster.speed > firstMonster.speed) {
        return [1, 0];
    }

    // Randomly resolve speed ties
    return Math.random() < 0.5
        ? [0, 1]
        : [1, 0];
}

// Check whether a monster has fainted
function checkFainted(battle, playerIndex) {
    const player = battle.players[playerIndex];
    const monster = getActiveMonster(player);

    if (monster.hp <= 0 && !monster.fainted) {
        monster.hp = 0;
        monster.fainted = true;

        addLog(
            battle,
            `${monster.name} fainted!`
        );

        addEvent(battle, {
            type: "faint",
            playerIndex: playerIndex,
            monsterId: monster.id
        });
    }
}

// Execute an attack
function executeAttack(
    battle,
    attackerIndex,
    moveIndex,
    struggle = false
) {
    const defenderIndex = attackerIndex === 0 ? 1 : 0;

    const attacker = getActiveMonster(
        battle.players[attackerIndex]
    );

    const defender = getActiveMonster(
        battle.players[defenderIndex]
    );

    if (attacker.fainted || defender.fainted) {
        return;
    }

    let move;

    if (struggle) {
        move = {
            name: "Struggle",
            type: "Normal",
            power: 10
        };

    } else {
        move = attacker.moves[moveIndex];

        if (!move || move.pp <= 0) {
            return;
        }

        move.pp--;
    }

    const multiplier = getTypeMultiplier(
        move.type,
        defender.type
    );

    const damage = calculateDamage(
        move,
        defender
    );

    const previousHP = defender.hp;

    defender.hp = Math.max(
        0,
        defender.hp - damage
    );

    addLog(
        battle,
        `${attacker.name} used ${move.name}!`
    );

    addEvent(battle, {
        type: "attack",

        attackerIndex: attackerIndex,
        defenderIndex: defenderIndex,

        attackerId: attacker.id,
        defenderId: defender.id,

        move: move.name,
        moveType: move.type,

        damage: previousHP - defender.hp,

        previousHP: previousHP,
        remainingHP: defender.hp,
        maxHP: defender.maxHP,

        multiplier: multiplier
    });

    addLog(
        battle,
        `${defender.name} took ${previousHP - defender.hp} damage.`
    );

    if (multiplier > 1) {
        addLog(battle, "It's super effective!");
    }

    if (multiplier < 1) {
        addLog(battle, "It's not very effective.");
    }

    checkFainted(battle, defenderIndex);
}

// Switch the active monster
function executeSwitch(
    battle,
    playerIndex,
    monsterIndex
) {
    const player = battle.players[playerIndex];

    const previousMonster = getActiveMonster(player);

    player.activeIndex = monsterIndex;

    const newMonster = getActiveMonster(player);

    addLog(
        battle,
        `${player.username} switched to ${newMonster.name}!`
    );

    addEvent(battle, {
        type: "switch",

        playerIndex: playerIndex,

        previousMonsterId: previousMonster.id,

        monsterId: newMonster.id,

        monsterIndex: monsterIndex
    });
}

// Execute a healing item
function executeItem(
    battle,
    playerIndex,
    itemId
) {
    const player = battle.players[playerIndex];

    const monster = getActiveMonster(player);

    const items = {
        potion: {
            name: "Potion",
            healing: 30
        },

        superPotion: {
            name: "Super Potion",
            healing: 60
        }
    };

    const item = items[itemId];

    if (!item || player.inventory[itemId] <= 0) {
        return;
    }

    const previousHP = monster.hp;

    monster.hp = Math.min(
        monster.maxHP,
        monster.hp + item.healing
    );

    player.inventory[itemId]--;

    const restoredHP = monster.hp - previousHP;

    addLog(
        battle,
        `${player.username} used a ${item.name}!`
    );

    addLog(
        battle,
        `${monster.name} recovered ${restoredHP} HP.`
    );

    addEvent(battle, {
        type: "heal",

        playerIndex: playerIndex,

        monsterId: monster.id,

        itemId: itemId,

        previousHP: previousHP,

        remainingHP: monster.hp,

        maxHP: monster.maxHP,

        restoredHP: restoredHP
    });
}

// Finish a battle
function finishBattle(
    battle,
    winnerIndex,
    reason = "victory"
) {
    if (battle.status !== "active") {
        return;
    }

    battle.status = "finished";

    battle.winner = winnerIndex;

    battle.finishReason = reason;

    battle.reward = winnerIndex === null
        ? 0
        : WIN_REWARD;

    if (winnerIndex !== null) {
        const winner = battle.players[winnerIndex];

        addLog(
            battle,
            `${winner.username} won the battle!`
        );

    } else {
        addLog(
            battle,
            "The battle ended without a winner."
        );
    }

    addEvent(battle, {
        type: "battleEnd",

        winner: winnerIndex,

        reason: reason,

        reward: battle.reward
    });
}

// Check for a winner
function checkBattleEnd(battle) {
    const firstAlive = hasAvailableMonsters(
        battle.players[0]
    );

    const secondAlive = hasAvailableMonsters(
        battle.players[1]
    );

    if (!firstAlive && !secondAlive) {
        finishBattle(battle, null, "draw");
        return true;
    }

    if (!firstAlive) {
        finishBattle(battle, 1);
        return true;
    }

    if (!secondAlive) {
        finishBattle(battle, 0);
        return true;
    }

    return false;
}

// Execute a selected action
function executeAction(battle, playerIndex) {
    const player = battle.players[playerIndex];

    const monster = getActiveMonster(player);

    const action = player.action;

    if (!action || monster.fainted) {
        return;
    }

    switch (action.type) {

        case "attack":
            executeAttack(
                battle,
                playerIndex,
                action.moveIndex
            );
            break;

        case "switch":
            executeSwitch(
                battle,
                playerIndex,
                action.monsterIndex
            );
            break;

        case "item":
            executeItem(
                battle,
                playerIndex,
                action.itemId
            );
            break;

        case "struggle":
            executeAttack(
                battle,
                playerIndex,
                null,
                true
            );
            break;
    }
}

// Automatically replace fainted monsters
function replaceFaintedMonsters(battle) {
    battle.players.forEach((player, index) => {
        const activeMonster = getActiveMonster(player);

        if (!activeMonster.fainted) {
            return;
        }

        const replacementIndex = player.team.findIndex(
            monster => !monster.fainted
        );

        if (replacementIndex !== -1) {
            executeSwitch(
                battle,
                index,
                replacementIndex
            );
        }
    });
}

// Resolve both participants' selected actions
function resolveTurn(battle) {
    if (battle.status !== "active") {
        return false;
    }

    if (
        !battle.players[0].action ||
        !battle.players[1].action
    ) {
        return false;
    }

    battle.events = [];

    addLog(
        battle,
        `--- Turn ${battle.turn} ---`
    );

    const order = determineTurnOrder(battle);

    for (const playerIndex of order) {

        executeAction(
            battle,
            playerIndex
        );

        if (checkBattleEnd(battle)) {
            break;
        }
    }

    // Clear selected actions
    battle.players.forEach(player => {
        player.action = null;
    });

    if (battle.status === "active") {

        replaceFaintedMonsters(battle);

        battle.turn++;
    }

    return true;
}

// Submit an action
function submitAction(
    battle,
    playerIndex,
    action
) {
    const validation = validateAction(
        battle,
        playerIndex,
        action
    );

    if (!validation.valid) {
        return validation;
    }

    const player = battle.players[playerIndex];

    if (player.action !== null) {
        return {
            valid: false,
            message: "You have already selected an action."
        };
    }

    // Store only recognized action fields
    player.action = {
        type: action.type,
        moveIndex: action.moveIndex,
        monsterIndex: action.monsterIndex,
        itemId: action.itemId
    };

    const resolved = resolveTurn(battle);

    return {
        valid: true,

        resolved: resolved,

        status: battle.status
    };
}

// Deliberately leave a battle
function forfeitBattle(battle, playerIndex) {
    if (
        battle.status !== "active" ||
        ![0, 1].includes(playerIndex)
    ) {
        return false;
    }

    battle.events = [];

    const winnerIndex = playerIndex === 0 ? 1 : 0;

    addLog(
        battle,
        `${battle.players[playerIndex].username} forfeited.`
    );

    finishBattle(
        battle,
        winnerIndex,
        "forfeit"
    );

    return true;
}

// End a battle because of a connection loss
function disconnectBattle(battle) {
    if (battle.status !== "active") {
        return false;
    }

    battle.events = [];

    finishBattle(
        battle,
        null,
        "disconnect"
    );

    return true;
}

module.exports = {
    WIN_REWARD,

    getTypeMultiplier,
    calculateDamage,

    createBattleMonster,
    createBattleTeam,
    createBattle,

    getActiveMonster,
    hasAvailableMonsters,
    hasUsableMoves,

    validateAction,
    determineTurnOrder,

    submitAction,
    resolveTurn,

    forfeitBattle,
    disconnectBattle
};