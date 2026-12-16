let currentRoom = null;

let currentAccount = null;

let processingRequest = false;

let pollingRequest = false;

let pollingTimer = null;

let stateVersion = 0;

const protectedContent =
    document.getElementById("protectedContent");

const lobbySelection =
    document.getElementById("lobbySelection");

const waitingRoom =
    document.getElementById("waitingRoom");

const roomCodeInput =
    document.getElementById("roomCodeInput");

const connectionStatus =
    document.getElementById("connectionStatus");

const startBattleButton =
    document.getElementById("startBattleButton");

// ================================
// UTILITY FUNCTIONS
// ================================

function setText(id, text) {

    document.getElementById(id).textContent = text;
}

function setConnectionStatus(message, isError = false) {

    connectionStatus.textContent = message;

    connectionStatus.className = isError
        ? "connection-error"
        : "connection-online";
}

function setProcessing(value) {

    processingRequest = value;

    document.querySelectorAll(
        ".lobby-container button, " +
        "#menuButton, #logoutButton"
    ).forEach(button => {

        button.disabled = value;
    });

    if (!value) {

        startBattleButton.disabled =
            !currentRoom?.canStart;
    }
}

// ================================
// PLAYER CARD
// ================================

function renderPlayerCard(container, player, isHost) {

    container.replaceChildren();

    container.classList.remove("waiting-player");

    if (!player) {

        container.classList.add("waiting-player");

        const icon = document.createElement("div");

        icon.className = "waiting-icon";

        icon.textContent = "👤";

        const title = document.createElement("h2");

        title.textContent = "Waiting for Player";

        const message = document.createElement("p");

        message.textContent =
            "Share your room code with a friend.";

        container.append(icon, title, message);

        return;
    }

    const badge = document.createElement("span");

    badge.className = "player-role";

    badge.textContent = isHost
        ? "👑 Host"
        : "⚔️ Challenger";

    const name = document.createElement("h2");

    name.textContent = player.username;

    const stats = document.createElement("p");

    stats.textContent =
        `${player.wins} Wins | ${player.losses} Losses`;

    const teamTitle = document.createElement("h3");

    teamTitle.textContent = "Battle Team";

    const team = document.createElement("div");

    team.className = "lobby-team";

    player.team.forEach(monster => {

        const card = document.createElement("div");

        card.className =
            `lobby-monster ${monster.type.toLowerCase()}`;

        const icon = document.createElement("span");

        icon.className = "lobby-monster-icon";

        icon.textContent = monster.icon;

        const monsterName =
            document.createElement("strong");

        monsterName.textContent = monster.name;

        const type = document.createElement("span");

        type.textContent = monster.type;

        const hp = document.createElement("span");

        hp.textContent = `HP: ${monster.maxHP}`;

        const speed = document.createElement("span");

        speed.textContent = `Speed: ${monster.speed}`;

        card.append(
            icon,
            monsterName,
            type,
            hp,
            speed
        );

        team.appendChild(card);
    });

    container.append(
        badge,
        name,
        stats,
        teamTitle,
        team
    );
}

// ================================
// RENDER LOBBY
// ================================

function renderLobby() {

    if (!currentRoom) {

        lobbySelection.hidden = false;

        waitingRoom.hidden = true;

        return;
    }

    lobbySelection.hidden = true;

    waitingRoom.hidden = false;

    setText(
        "roomCode",
        currentRoom.code
    );

    const host = currentRoom.players.find(player =>

        player.username === currentRoom.host
    );

    const guest = currentRoom.players.find(player =>

        player.username !== currentRoom.host
    );

    renderPlayerCard(
        document.getElementById("hostPlayer"),
        host,
        true
    );

    renderPlayerCard(
        document.getElementById("guestPlayer"),
        guest,
        false
    );

    if (currentRoom.playerCount === 2) {

        setText(
            "roomStatus",
            "Both players connected!"
        );

    } else {

        setText(
            "roomStatus",
            "Waiting for opponent..."
        );
    }

    startBattleButton.hidden =
        !currentRoom.isHost;

    startBattleButton.disabled =
        processingRequest ||
        !currentRoom.canStart;

    if (currentRoom.isHost) {

        setText(
            "startStatus",
            currentRoom.canStart
                ? "Your opponent is ready."
                : "Waiting for another player to join."
        );

    } else {

        setText(
            "startStatus",
            "Waiting for the host to start the battle."
        );
    }

    setText(
        "leaveRoomButton",
        currentRoom.isHost
            ? "Close Room"
            : "Leave Room"
    );
}

// ================================
// CREATE ROOM
// ================================

async function handleCreateRoom() {

    if (processingRequest) {
        return;
    }

    stateVersion++;

    setProcessing(true);

    try {

        const data = await apiRequest(
            "/api/multiplayer/create",
            {
                method: "POST"
            }
        );

        currentRoom = data.room;

        renderLobby();

        setConnectionStatus("Room created successfully.");

    } catch (error) {

        console.error(error);

        alert(error.message);

    } finally {

        setProcessing(false);
    }
}

// ================================
// JOIN ROOM
// ================================

async function handleJoinRoom(event) {

    event.preventDefault();

    if (processingRequest) {
        return;
    }

    const code = roomCodeInput.value
        .trim()
        .toUpperCase();

    if (!/^[A-Z0-9]{6}$/.test(code)) {

        alert("Enter a valid six-character room code.");

        return;
    }

    stateVersion++;

    setProcessing(true);

    try {

        const data = await apiRequest(
            "/api/multiplayer/join",
            {
                method: "POST",

                body: JSON.stringify({
                    code: code
                })
            }
        );

        currentRoom = data.room;

        roomCodeInput.value = "";

        renderLobby();

        setConnectionStatus("Joined room successfully.");

    } catch (error) {

        console.error(error);

        alert(error.message);

    } finally {

        setProcessing(false);
    }
}

// ================================
// LEAVE ROOM
// ================================

async function leaveCurrentRoom() {

    if (!currentRoom) {
        return;
    }

    await apiRequest(
        "/api/multiplayer/leave",
        {
            method: "POST"
        }
    );

    currentRoom = null;

    renderLobby();
}

async function handleLeaveRoom() {

    if (processingRequest) {
        return;
    }

    const message = currentRoom?.isHost

        ? "Closing this room will remove both players. Continue?"

        : "Are you sure you want to leave this room?";

    if (!confirm(message)) {
        return;
    }

    stateVersion++;

    setProcessing(true);

    try {

        await leaveCurrentRoom();

        setConnectionStatus("Room left successfully.");

    } catch (error) {

        console.error(error);

        alert(error.message);

    } finally {

        setProcessing(false);
    }
}

// ================================
// COPY ROOM CODE
// ================================

async function copyRoomCode() {

    if (!currentRoom) {
        return;
    }

    try {

        await navigator.clipboard.writeText(
            currentRoom.code
        );

        setConnectionStatus("Invite code copied!");

    } catch (error) {

        setConnectionStatus(
            `Invite code: ${currentRoom.code}. Copy it manually.`,
            true
        );
    }
}

// ================================
// START BATTLE VALIDATION
// ================================

async function handleStartBattle() {

    if (
        processingRequest ||
        !currentRoom?.canStart
    ) {
        return;
    }

    stateVersion++;

    setProcessing(true);

    try {

        const data = await apiRequest(
            "/api/multiplayer/start",
            {
                method: "POST"
            }
        );

        currentRoom = data.room;

        alert(
            "Both players are ready! " +
            "Live combat will be enabled in Phase 5.2."
        );

        renderLobby();

    } catch (error) {

        console.error(error);

        alert(error.message);

    } finally {

        setProcessing(false);
    }
}

// ================================
// AUTOMATIC LOBBY UPDATES
// ================================

async function refreshLobby() {

    if (
        processingRequest ||
        pollingRequest
    ) {
        return;
    }

    pollingRequest = true;

    const requestVersion = stateVersion;

    try {

        const data = await apiRequest(
            "/api/multiplayer/current"
        );

        // Ignore outdated responses from earlier requests.
        if (
            requestVersion !== stateVersion ||
            processingRequest
        ) {
            return;
        }

        const previouslyInRoom =
            currentRoom !== null;

        currentRoom = data.room;

        renderLobby();

        if (previouslyInRoom && !currentRoom) {

            setConnectionStatus(
                "The room was closed or expired.",
                true
            );

        } else {

            setConnectionStatus("● Connected");
        }

    } catch (error) {

        console.error(error);

        setConnectionStatus(
            "Connection interrupted. Retrying...",
            true
        );

    } finally {

        pollingRequest = false;
    }
}

// ================================
// NAVIGATION
// ================================

async function handleMenu() {

    if (processingRequest) {
        return;
    }

    if (currentRoom) {

        if (!confirm(
            "Returning to the main menu will leave your room. Continue?"
        )) {
            return;
        }
    }

    stateVersion++;

    setProcessing(true);

    try {

        await leaveCurrentRoom();

        goToMenu();

    } catch (error) {

        console.error(error);

        alert(error.message);

        setProcessing(false);
    }
}

async function handleLogout() {

    if (processingRequest) {
        return;
    }

    if (currentRoom) {

        if (!confirm(
            "Logging out will leave your room. Continue?"
        )) {
            return;
        }
    }

    stateVersion++;

    setProcessing(true);

    try {

        await logout();

    } finally {

        setProcessing(false);

        if (getSessionToken()) {

            await refreshLobby();
        }
    }
}

// ================================
// INITIALIZATION
// ================================

async function initializeLobby() {

    try {

        currentAccount = await loadAccount();

        if (!currentAccount) {
            return;
        }

        setText(
            "currencyDisplay",
            `🪙 ${currentAccount.currency}`
        );

        const data = await apiRequest(
            "/api/multiplayer/current"
        );

        currentRoom = data.room;

        renderLobby();

        protectedContent.hidden = false;

        setConnectionStatus("● Connected");

        pollingTimer = setInterval(
            refreshLobby,
            2000
        );

    } catch (error) {

        console.error(error);

        if (getSessionToken()) {

            alert("Unable to load multiplayer lobby.");
        }
    }
}

// ================================
// EVENT LISTENERS
// ================================

document.getElementById("createRoomButton")
    .addEventListener("click", handleCreateRoom);

document.getElementById("joinRoomForm")
    .addEventListener("submit", handleJoinRoom);

document.getElementById("leaveRoomButton")
    .addEventListener("click", handleLeaveRoom);

document.getElementById("copyCodeButton")
    .addEventListener("click", copyRoomCode);

document.getElementById("startBattleButton")
    .addEventListener("click", handleStartBattle);

document.getElementById("menuButton")
    .addEventListener("click", handleMenu);

document.getElementById("logoutButton")
    .addEventListener("click", handleLogout);

roomCodeInput.addEventListener("input", () => {

    roomCodeInput.value = roomCodeInput.value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");
});

window.addEventListener("pagehide", () => {

    clearInterval(pollingTimer);
});

window.addEventListener("pageshow", event => {

    if (event.persisted && getSessionToken()) {

        clearInterval(pollingTimer);

        refreshLobby();

        pollingTimer = setInterval(
            refreshLobby,
            2000
        );
    }
});

initializeLobby();