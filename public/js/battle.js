let battle = null;

let selectedDifficulty = "normal";

let processingAction = false;

let selectedPanel = "attackPanel";

const protectedContent =
    document.getElementById("protectedContent");

const battleSetup =
    document.getElementById("battleSetup");

const battleScreen =
    document.getElementById("battleScreen");

const battleControls =
    document.getElementById("battleControls");

const resultPanel =
    document.getElementById("resultPanel");

const battleMessage =
    document.getElementById("battleMessage");

// ================================
// UTILITY FUNCTIONS
// ================================

function setText(id, text) {
    document.getElementById(id).textContent = text;
}

function delay(milliseconds) {
    return new Promise(resolve =>
        setTimeout(resolve, milliseconds)
    );
}

function getPlayer() {
    return battle.players[battle.playerIndex];
}

function getOpponent() {
    return battle.players[
        battle.playerIndex === 0 ? 1 : 0
    ];
}

function getActiveMonster(player) {
    return player.team[player.activeIndex];
}

function getSide(playerIndex) {
    return playerIndex === battle.playerIndex
        ? "player"
        : "opponent";
}

function capitalize(text) {
    return text.charAt(0).toUpperCase() +
        text.slice(1);
}

function setProcessing(value) {
    processingAction = value;

    document.querySelectorAll(
        "#battleControls button, " +
        "#battleSetup button, " +
        "#resultPanel button, " +
        "#menuButton, #logoutButton"
    ).forEach(button => {

        if (value) {
            button.dataset.previousDisabled =
                String(button.disabled);

            button.disabled = true;

        } else {
            button.disabled =
                button.dataset.previousDisabled === "true";

            delete button.dataset.previousDisabled;
        }
    });
}

// ================================
// DIFFICULTY SELECTION
// ================================

document.querySelectorAll(".difficulty-card")
    .forEach(button => {

        button.addEventListener("click", () => {

            selectedDifficulty =
                button.dataset.difficulty;

            document.querySelectorAll(".difficulty-card")
                .forEach(card => {
                    card.classList.remove("selected");
                    card.setAttribute("aria-pressed", "false");
                });

            button.classList.add("selected");

            button.setAttribute("aria-pressed", "true");
        });
    });

// ================================
// HEALTH BAR
// ================================

function updateHealthBar(side, hp, maxHP) {

    const bar = document.getElementById(
        `${side}HPBar`
    );

    const percentage = Math.max(
        0,
        Math.min(100, hp / maxHP * 100)
    );

    bar.style.width = `${percentage}%`;

    bar.classList.remove(
        "health-high",
        "health-medium",
        "health-low"
    );

    if (percentage > 50) {

        bar.classList.add("health-high");

    } else if (percentage > 25) {

        bar.classList.add("health-medium");

    } else {

        bar.classList.add("health-low");
    }

    setText(
        `${side}HPText`,
        `${hp} / ${maxHP} HP`
    );
}

// ================================
// TEAM INDICATORS
// ================================

function renderTeamIndicators(side, player) {

    const container = document.getElementById(
        `${side}Team`
    );

    container.innerHTML = "";

    player.team.forEach((monster, index) => {

        const indicator = document.createElement("span");

        indicator.className = "team-indicator";

        indicator.textContent = monster.icon;

        indicator.title =
            `${monster.name}: ${monster.hp}/${monster.maxHP} HP`;

        if (index === player.activeIndex) {
            indicator.classList.add("active");
        }

        if (monster.fainted) {
            indicator.classList.add("fainted");
        }

        container.appendChild(indicator);
    });
}

// ================================
// MONSTER DISPLAY
// ================================

function renderFighter(side, player) {

    const monster = getActiveMonster(player);

    setText(`${side}Name`, player.username);

    setText(
        `${side}MonsterName`,
        monster.name
    );

    const typeBadge = document.getElementById(
        `${side}Type`
    );

    typeBadge.textContent = monster.type;

    typeBadge.className =
        `element-badge ${monster.type.toLowerCase()}`;

    const sprite = document.getElementById(
        `${side}Sprite`
    );

    sprite.textContent = monster.icon;

    sprite.className =
        `monster-sprite ${side}-sprite ` +
        monster.type.toLowerCase();

    if (monster.fainted) {
        sprite.classList.add("is-fainted");
    }

    updateHealthBar(
        side,
        monster.hp,
        monster.maxHP
    );

    renderTeamIndicators(side, player);
}

// ================================
// ATTACK BUTTONS
// ================================

function renderMoves() {

    const container =
        document.getElementById("moveContainer");

    container.innerHTML = "";

    const monster = getActiveMonster(getPlayer());

    let usableMoves = 0;

    monster.moves.forEach((move, index) => {

        const button = document.createElement("button");

        button.className =
            `move-button ${move.type.toLowerCase()}`;

        button.innerHTML = `
            <strong>${move.name}</strong>

            <span class="move-type">
                ${move.type}
            </span>

            <span>Power: ${move.power}</span>

            <span>PP: ${move.pp}/${move.maxPP}</span>
        `;

        button.disabled =
            move.pp <= 0 || monster.fainted;

        if (move.pp > 0) {
            usableMoves++;
        }

        button.addEventListener("click", () => {

            submitBattleAction({
                type: "attack",
                moveIndex: index
            });
        });

        container.appendChild(button);
    });

    // Prevent a battle from becoming stuck
    // when all moves have exhausted their PP.

    if (usableMoves === 0 && !monster.fainted) {

        const button = document.createElement("button");

        button.className = "move-button normal";

        button.innerHTML = `
            <strong>Struggle</strong>
            <span>Normal</span>
            <span>Power: 10</span>
            <span>Unlimited PP</span>
        `;

        button.addEventListener("click", () => {

            submitBattleAction({
                type: "struggle"
            });
        });

        container.appendChild(button);
    }
}

// ================================
// SWITCH BUTTONS
// ================================

function renderSwitchOptions() {

    const container =
        document.getElementById("switchContainer");

    container.innerHTML = "";

    const player = getPlayer();

    player.team.forEach((monster, index) => {

        const button = document.createElement("button");

        button.className =
            `switch-button ${monster.type.toLowerCase()}`;

        let status = "Available";

        if (index === player.activeIndex) {
            status = "Currently Active";
        }

        if (monster.fainted) {
            status = "Fainted";
        }

        button.innerHTML = `
            <span class="switch-icon">
                ${monster.icon}
            </span>

            <strong>${monster.name}</strong>

            <span>${monster.type}</span>

            <span>${monster.hp}/${monster.maxHP} HP</span>

            <span>${status}</span>
        `;

        button.disabled =
            index === player.activeIndex ||
            monster.fainted;

        button.addEventListener("click", () => {

            submitBattleAction({
                type: "switch",
                monsterIndex: index
            });
        });

        container.appendChild(button);
    });

    if (player.team.length === 1) {

        const message = document.createElement("p");

        message.className = "muted-text";

        message.textContent =
            "Purchase additional monsters in the store " +
            "to unlock more switching options.";

        container.appendChild(message);
    }
}

// ================================
// ITEM BUTTONS
// ================================

function renderItems() {

    const container =
        document.getElementById("itemContainer");

    container.innerHTML = "";

    const player = getPlayer();

    const monster = getActiveMonster(player);

    const items = [
        {
            id: "potion",
            name: "Potion",
            icon: "🧪",
            description: "Restore up to 30 HP."
        },

        {
            id: "superPotion",
            name: "Super Potion",
            icon: "💖",
            description: "Restore up to 60 HP."
        }
    ];

    items.forEach(item => {

        const quantity =
            player.inventory?.[item.id] || 0;

        const button = document.createElement("button");

        button.className = "battle-item-button";

        button.innerHTML = `
            <span class="item-icon">${item.icon}</span>

            <strong>${item.name}</strong>

            <span>${item.description}</span>

            <span>Owned: ${quantity}</span>
        `;

        button.disabled =
            quantity <= 0 ||
            monster.hp >= monster.maxHP ||
            monster.fainted;

        button.addEventListener("click", () => {

            submitBattleAction({
                type: "item",
                itemId: item.id
            });
        });

        container.appendChild(button);
    });
}

// ================================
// ACTION TABS
// ================================

function selectPanel(panelId) {

    selectedPanel = panelId;

    document.querySelectorAll(".action-panel")
        .forEach(panel => {

            panel.hidden = panel.id !== panelId;
        });

    document.querySelectorAll(".action-tab")
        .forEach(button => {

            const selected =
                button.dataset.panel === panelId;

            button.classList.toggle(
                "selected",
                selected
            );

            button.setAttribute(
                "aria-pressed",
                String(selected)
            );
        });
}

document.querySelectorAll(".action-tab")
    .forEach(button => {

        button.addEventListener("click", () => {

            if (processingAction) {
                return;
            }

            selectPanel(button.dataset.panel);
        });
    });

// ================================
// BATTLE LOG
// ================================

function renderBattleLog() {

    const container =
        document.getElementById("battleLog");

    container.innerHTML = "";

    battle.log.forEach(message => {

        const entry = document.createElement("div");

        entry.className = "log-entry";

        entry.textContent = message;

        if (message.startsWith("--- Turn")) {

            entry.classList.add("log-turn");

        } else if (message.includes("super effective")) {

            entry.classList.add("log-effective");

        } else if (message.includes("fainted")) {

            entry.classList.add("log-faint");
        }

        container.appendChild(entry);
    });

    container.scrollTop = container.scrollHeight;
}

// ================================
// RESULTS SCREEN
// ================================

function renderResults() {

    battleControls.hidden = true;

    resultPanel.hidden = false;

    resultPanel.classList.remove(
        "victory",
        "defeat"
    );

    if (battle.winner === null) {

        setText("resultIcon", "🤝");

        setText("resultTitle", "Battle Ended");

        setText(
            "resultMessage",
            "The battle ended without a winner."
        );

        setText("resultReward", "No reward");

    } else if (battle.winner === battle.playerIndex) {

        resultPanel.classList.add("victory");

        setText("resultIcon", "🏆");

        setText("resultTitle", "Victory!");

        setText(
            "resultMessage",
            "You defeated your opponent!"
        );

        setText(
            "resultReward",
            battle.resultsSaved
                ? `🪙 +${battle.reward} coins earned`
                : `🪙 ${battle.reward} coins pending`
        );

    } else {

        resultPanel.classList.add("defeat");

        setText("resultIcon", "💀");

        setText("resultTitle", "Defeat");

        setText(
            "resultMessage",
            battle.finishReason === "forfeit"
                ? "You forfeited the battle."
                : "All of your monsters have fainted."
        );

        setText("resultReward", "🪙 0 coins earned");
    }

    battleMessage.textContent = "Battle complete.";
}

// ================================
// RENDER BATTLE
// ================================

function renderBattle() {

    if (!battle) {
        return;
    }

    battleSetup.hidden = true;

    battleScreen.hidden = false;

    setText(
        "turnDisplay",
        `Turn ${battle.turn}`
    );

    setText(
        "difficultyDisplay",
        capitalize(battle.difficulty || "normal")
    );

    document.getElementById("battleArena").dataset.background =
        battle.equippedBackground || "default";

    renderFighter("player", getPlayer());

    renderFighter("opponent", getOpponent());

    renderBattleLog();

    if (battle.status === "finished") {

        renderResults();

    } else {

        resultPanel.hidden = true;

        battleControls.hidden = false;

        renderMoves();

        renderSwitchOptions();

        renderItems();

        selectPanel(selectedPanel);

        battleMessage.textContent =
            "Choose your next action.";
    }
}

// ================================
// ANIMATION HELPERS
// ================================

async function animateElement(element, animation, duration) {

    element.classList.remove(animation);

    // Force the browser to restart the animation.
    void element.offsetWidth;

    element.classList.add(animation);

    await delay(duration);

    element.classList.remove(animation);
}

async function animateAttack(event) {

    const attackerSide = getSide(
        event.attackerIndex
    );

    const defenderSide = getSide(
        event.defenderIndex
    );

    const attacker = document.getElementById(
        `${attackerSide}Sprite`
    );

    const defender = document.getElementById(
        `${defenderSide}Sprite`
    );

    battleMessage.textContent =
        `${event.move} dealt ${event.damage} damage!`;

    const animation = attackerSide === "player"
        ? "attack-forward"
        : "attack-backward";

    const attackAnimation = animateElement(
        attacker,
        animation,
        450
    );

    await delay(180);

    updateHealthBar(
        defenderSide,
        event.remainingHP,
        event.maxHP
    );

    const damageAnimation = animateElement(
        defender,
        "damage-flash",
        450
    );

    await Promise.all([
        attackAnimation,
        damageAnimation
    ]);

    if (event.multiplier > 1) {

        battleMessage.textContent =
            "It's super effective!";

        await delay(350);

    } else if (event.multiplier < 1) {

        battleMessage.textContent =
            "It's not very effective.";

        await delay(350);
    }
}

async function animateFaint(event) {

    const side = getSide(event.playerIndex);

    const sprite = document.getElementById(
        `${side}Sprite`
    );

    battleMessage.textContent =
        `${document.getElementById(
            `${side}MonsterName`
        ).textContent} fainted!`;

    await animateElement(
        sprite,
        "faint-animation",
        700
    );

    sprite.classList.add("is-fainted");
}

async function animateSwitch(event, nextBattle) {

    const side = getSide(event.playerIndex);

    const sprite = document.getElementById(
        `${side}Sprite`
    );

    const participant =
        nextBattle.players[event.playerIndex];

    const monster =
        participant.team[event.monsterIndex];

    if (!monster) {
        return;
    }

    await animateElement(
        sprite,
        "switch-out",
        250
    );

    sprite.classList.remove("is-fainted");

    sprite.textContent = monster.icon;

    sprite.className =
        `monster-sprite ${side}-sprite ` +
        monster.type.toLowerCase();

    setText(
        `${side}MonsterName`,
        monster.name
    );

    const typeBadge = document.getElementById(
        `${side}Type`
    );

    typeBadge.textContent = monster.type;

    typeBadge.className =
        `element-badge ${monster.type.toLowerCase()}`;

    // Use the monster's HP at the time it switched in.
    const subsequentAttack = nextBattle.events.find(entry =>
        entry.type === "attack" &&
        entry.defenderIndex === event.playerIndex &&
        entry.defenderId === event.monsterId
    );

    const switchHP = subsequentAttack
        ? subsequentAttack.previousHP
        : monster.hp;

    updateHealthBar(
        side,
        switchHP,
        monster.maxHP
    );

    battleMessage.textContent =
        `${participant.username} sent out ${monster.name}!`;

    await animateElement(
        sprite,
        "switch-in",
        400
    );
}

async function animateHeal(event) {

    const side = getSide(event.playerIndex);

    const sprite = document.getElementById(
        `${side}Sprite`
    );

    battleMessage.textContent =
        `Recovered ${event.restoredHP} HP!`;

    updateHealthBar(
        side,
        event.remainingHP,
        event.maxHP
    );

    await animateElement(
        sprite,
        "heal-animation",
        650
    );
}

async function playBattleEvents(nextBattle) {

    for (const event of nextBattle.events) {

        switch (event.type) {

            case "attack":
                await animateAttack(event);
                break;

            case "faint":
                await animateFaint(event);
                break;

            case "switch":
                await animateSwitch(event, nextBattle);
                break;

            case "heal":
                await animateHeal(event);
                break;

            case "battleEnd":
                await delay(400);
                break;
        }
    }
}

// ================================
// START BATTLE
// ================================

async function startBattle() {

    if (processingAction) {
        return;
    }

    setProcessing(true);

    try {

        const data = await apiRequest(
            "/api/battle/computer/start",
            {
                method: "POST",

                body: JSON.stringify({
                    difficulty: selectedDifficulty
                })
            }
        );

        battle = data.battle;

        selectedPanel = "attackPanel";

    } catch (error) {

        console.error(error);

        alert(error.message);

    } finally {

        setProcessing(false);

        if (battle) {
            renderBattle();
        }
    }
}

// ================================
// SUBMIT BATTLE ACTION
// ================================

async function submitBattleAction(action) {

    if (
        processingAction ||
        !battle ||
        battle.status !== "active"
    ) {
        return;
    }

    setProcessing(true);

    battleMessage.textContent =
        "Resolving turn...";

    try {

        const data = await apiRequest(
            `/api/battle/${battle.id}/action`,
            {
                method: "POST",

                body: JSON.stringify({
                    turn: battle.turn,
                    action: action
                })
            }
        );

        const nextBattle = data.battle;

        try {

            await playBattleEvents(nextBattle);

        } catch (animationError) {

            console.error(animationError);
        }

        battle = nextBattle;

    } catch (error) {

        console.error(error);

        alert(error.message);

        // Recover the authoritative server state.
        try {

            const data = await apiRequest(
                "/api/battle/current"
            );

            battle = data.battle;

        } catch (refreshError) {

            console.error(refreshError);
        }

    } finally {

        setProcessing(false);

        if (battle) {
            renderBattle();
        }
    }
}

// ================================
// FORFEIT
// ================================

async function forfeitCurrentBattle() {

    if (!battle || battle.status !== "active") {
        return true;
    }

    const data = await apiRequest(
        "/api/battle/forfeit",
        {
            method: "POST"
        }
    );

    battle = data.battle;

    return true;
}

async function handleForfeit() {

    if (processingAction) {
        return;
    }

    if (!confirm("Are you sure you want to forfeit?")) {
        return;
    }

    setProcessing(true);

    try {

        await forfeitCurrentBattle();

    } catch (error) {

        console.error(error);

        alert(error.message);

    } finally {

        setProcessing(false);

        renderBattle();
    }
}

// ================================
// NAVIGATION
// ================================

async function handleMenu() {

    if (processingAction) {
        return;
    }

    if (battle && battle.status === "active") {

        const confirmed = confirm(
            "Returning to the main menu will forfeit " +
            "your current battle. Continue?"
        );

        if (!confirmed) {
            return;
        }

        setProcessing(true);

        try {

            await forfeitCurrentBattle();

        } catch (error) {

            console.error(error);

            alert(error.message);

            setProcessing(false);

            return;
        }
    }

    goToMenu();
}

async function handleLogout() {

    if (processingAction) {
        return;
    }

    if (battle && battle.status === "active") {

        const confirmed = confirm(
            "Logging out will forfeit your current battle. " +
            "Continue?"
        );

        if (!confirmed) {
            return;
        }
    }

    setProcessing(true);

    try {

        await logout();

    } finally {

        setProcessing(false);
    }
}

function returnToSetup() {

    if (processingAction) {
        return;
    }

    battle = null;

    battleScreen.hidden = true;

    battleSetup.hidden = false;

    resultPanel.hidden = true;
}

// ================================
// INITIALIZATION
// ================================

async function initializeBattlePage() {

    try {

        const account = await loadAccount();

        if (!account) {
            return;
        }

        setText(
            "currencyDisplay",
            `🪙 ${account.currency}`
        );

        const data = await apiRequest(
            "/api/battle/current"
        );

        if (
            data.battle &&
            data.battle.status === "active"
        ) {

            battle = data.battle;

            renderBattle();

        } else {

            battle = null;

            battleSetup.hidden = false;

            battleScreen.hidden = true;
        }

        protectedContent.hidden = false;

    } catch (error) {

        console.error(error);

        if (getSessionToken()) {

            alert("Unable to load the battle page.");
        }
    }
}

// ================================
// EVENT LISTENERS
// ================================

document.getElementById("startBattleButton")
    .addEventListener("click", startBattle);

document.getElementById("forfeitButton")
    .addEventListener("click", handleForfeit);

document.getElementById("menuButton")
    .addEventListener("click", handleMenu);

document.getElementById("logoutButton")
    .addEventListener("click", handleLogout);

document.getElementById("rematchButton")
    .addEventListener("click", returnToSetup);

document.getElementById("resultMenuButton")
    .addEventListener("click", handleMenu);

initializeBattlePage();