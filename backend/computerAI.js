const {
    calculateDamage,
    getActiveMonster,
    getTypeMultiplier,
    validateAction
} = require("./battleEngine");

// Select a random entry from an array
function randomChoice(entries) {
    if (entries.length === 0) {
        return null;
    }

    return entries[
        Math.floor(Math.random() * entries.length)
    ];
}

// Retrieve available attacks
function getAvailableAttacks(monster) {
    return monster.moves
        .map((move, index) => ({
            move: move,
            moveIndex: index
        }))
        .filter(entry => entry.move.pp > 0);
}

// Evaluate available attacks
function evaluateAttacks(attacker, defender) {
    return getAvailableAttacks(attacker)
        .map(entry => {

            const damage = calculateDamage(
                entry.move,
                defender
            );

            return {
                type: "attack",

                moveIndex: entry.moveIndex,

                moveName: entry.move.name,

                damage: damage,

                pp: entry.move.pp,

                effectiveness: getTypeMultiplier(
                    entry.move.type,
                    defender.type
                ),

                knockout: damage >= defender.hp
            };
        })
        .sort((a, b) => {

            // Prioritize attacks that defeat the opponent
            if (a.knockout !== b.knockout) {
                return Number(b.knockout) -
                    Number(a.knockout);
            }

            // Conserve stronger moves when a weaker move
            // can already defeat the opponent
            if (a.knockout && b.knockout) {
                return a.damage - b.damage ||
                    b.pp - a.pp;
            }

            // Otherwise prioritize maximum damage
            return b.damage - a.damage ||
                b.pp - a.pp;
        });
}

// Estimate maximum potential damage
function estimateDamage(attacker, defender) {
    const attacks = evaluateAttacks(
        attacker,
        defender
    );

    if (attacks.length === 0) {
        return 10;
    }

    return Math.max(
        ...attacks.map(attack => attack.damage)
    );
}

// Determine whether healing would be useful
function chooseHealingAction(
    battle,
    playerIndex
) {
    const player = battle.players[playerIndex];

    const monster = getActiveMonster(player);

    const healthPercentage =
        monster.hp / monster.maxHP;

    const missingHP =
        monster.maxHP - monster.hp;

    if (healthPercentage > 0.35) {
        return null;
    }

    if (
        player.inventory.superPotion > 0 &&
        missingHP >= 45
    ) {
        const action = {
            type: "item",
            itemId: "superPotion"
        };

        if (
            validateAction(
                battle,
                playerIndex,
                action
            ).valid
        ) {
            return action;
        }
    }

    if (
        player.inventory.potion > 0 &&
        missingHP >= 25
    ) {
        const action = {
            type: "item",
            itemId: "potion"
        };

        if (
            validateAction(
                battle,
                playerIndex,
                action
            ).valid
        ) {
            return action;
        }
    }

    return null;
}

// Evaluate a monster's matchup
function evaluateMatchup(monster, opponent) {
    const outgoingDamage = estimateDamage(
        monster,
        opponent
    );

    const incomingDamage = estimateDamage(
        opponent,
        monster
    );

    const healthRatio =
        monster.hp / monster.maxHP;

    const speedBonus =
        monster.speed > opponent.speed ? 5 : 0;

    return outgoingDamage -
        incomingDamage +
        healthRatio * 20 +
        speedBonus;
}

// Determine whether switching would improve the matchup
function chooseSwitchAction(
    battle,
    playerIndex
) {
    const player = battle.players[playerIndex];

    const opponentIndex =
        playerIndex === 0 ? 1 : 0;

    const opponent = getActiveMonster(
        battle.players[opponentIndex]
    );

    const currentMonster = getActiveMonster(player);

    const currentScore = evaluateMatchup(
        currentMonster,
        opponent
    );

    let bestIndex = null;
    let bestScore = currentScore;

    player.team.forEach((monster, index) => {

        if (
            index === player.activeIndex ||
            monster.fainted
        ) {
            return;
        }

        const score = evaluateMatchup(
            monster,
            opponent
        );

        if (score > bestScore + 20) {
            bestScore = score;
            bestIndex = index;
        }
    });

    if (bestIndex === null) {
        return null;
    }

    const action = {
        type: "switch",
        monsterIndex: bestIndex
    };

    return validateAction(
        battle,
        playerIndex,
        action
    ).valid
        ? action
        : null;
}

// Easy difficulty
function chooseEasyAction(
    battle,
    playerIndex
) {
    const monster = getActiveMonster(
        battle.players[playerIndex]
    );

    const attacks = getAvailableAttacks(monster);

    if (attacks.length === 0) {
        return {
            type: "struggle"
        };
    }

    const selected = randomChoice(attacks);

    return {
        type: "attack",
        moveIndex: selected.moveIndex
    };
}

// Normal difficulty
function chooseNormalAction(
    battle,
    playerIndex
) {
    const opponentIndex =
        playerIndex === 0 ? 1 : 0;

    const monster = getActiveMonster(
        battle.players[playerIndex]
    );

    const opponent = getActiveMonster(
        battle.players[opponentIndex]
    );

    const attacks = evaluateAttacks(
        monster,
        opponent
    );

    if (attacks.length === 0) {
        return {
            type: "struggle"
        };
    }

    // Always take an available finishing attack
    if (attacks[0].knockout) {
        return {
            type: "attack",
            moveIndex: attacks[0].moveIndex
        };
    }

    // 20% chance of selecting a random attack
    if (Math.random() < 0.20) {
        return chooseEasyAction(
            battle,
            playerIndex
        );
    }

    return {
        type: "attack",
        moveIndex: attacks[0].moveIndex
    };
}

// Hard difficulty
function chooseHardAction(
    battle,
    playerIndex
) {
    const opponentIndex =
        playerIndex === 0 ? 1 : 0;

    const monster = getActiveMonster(
        battle.players[playerIndex]
    );

    const opponent = getActiveMonster(
        battle.players[opponentIndex]
    );

    const attacks = evaluateAttacks(
        monster,
        opponent
    );

    // Take a finishing attack if the monster is faster
    if (
        attacks.length > 0 &&
        attacks[0].knockout &&
        monster.speed > opponent.speed
    ) {
        return {
            type: "attack",
            moveIndex: attacks[0].moveIndex
        };
    }

    // Consider healing
    const healingAction = chooseHealingAction(
        battle,
        playerIndex
    );

    if (healingAction) {
        return healingAction;
    }

    // Consider switching
    const switchAction = chooseSwitchAction(
        battle,
        playerIndex
    );

    if (switchAction) {
        return switchAction;
    }

    // Fall back to Struggle
    if (attacks.length === 0) {
        return {
            type: "struggle"
        };
    }

    // Otherwise use the best available attack
    return {
        type: "attack",
        moveIndex: attacks[0].moveIndex
    };
}

// Main AI decision function
function chooseComputerAction(
    battle,
    playerIndex = 1,
    difficulty = "normal"
) {
    if (battle.status !== "active") {
        return null;
    }

    if (![0, 1].includes(playerIndex)) {
        return null;
    }

    const player = battle.players[playerIndex];

    const monster = getActiveMonster(player);

    if (!monster || monster.fainted) {
        return null;
    }

    let action;

    switch (difficulty) {

        case "easy":
            action = chooseEasyAction(
                battle,
                playerIndex
            );
            break;

        case "hard":
            action = chooseHardAction(
                battle,
                playerIndex
            );
            break;

        case "normal":
        default:
            action = chooseNormalAction(
                battle,
                playerIndex
            );
            break;
    }

    if (
        action &&
        validateAction(
            battle,
            playerIndex,
            action
        ).valid
    ) {
        return action;
    }

    return null;
}

// Generate a computer opponent's team
function generateComputerTeam(
    playerTeam,
    monsters
) {
    const availableMonsters = monsters.filter(
        monster => monster.starter === true
    );

    const teamSize = Math.min(
        3,
        Math.max(1, playerTeam.length),
        availableMonsters.length
    );

    const pool = [...availableMonsters];

    const team = [];

    while (
        team.length < teamSize &&
        pool.length > 0
    ) {
        const index = Math.floor(
            Math.random() * pool.length
        );

        team.push(pool[index].id);

        pool.splice(index, 1);
    }

    return team;
}

module.exports = {
    getAvailableAttacks,
    evaluateAttacks,
    estimateDamage,
    evaluateMatchup,

    chooseHealingAction,
    chooseSwitchAction,

    chooseComputerAction,
    generateComputerTeam
};