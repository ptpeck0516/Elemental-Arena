const protectedContent = document.getElementById(
    "protectedContent"
);

const leaderboardBody = document.getElementById(
    "leaderboardBody"
);

const refreshButton = document.getElementById(
    "refreshButton"
);

// Create a table cell safely
function createCell(value) {
    const cell = document.createElement("td");

    cell.textContent = value;

    return cell;
}

// Get a rank label
function getRankLabel(rank) {
    if (rank === 1) {
        return "🥇 1";
    }

    if (rank === 2) {
        return "🥈 2";
    }

    if (rank === 3) {
        return "🥉 3";
    }

    return `#${rank}`;
}

// Display leaderboard rows
function displayLeaderboard(
    leaderboard,
    currentUsername,
    monsters
) {
    leaderboardBody.innerHTML = "";

    leaderboard.forEach(player => {
        const row = document.createElement("tr");

        if (player.rank === 1) {
            row.classList.add("rank-gold");
        }

        if (player.rank === 2) {
            row.classList.add("rank-silver");
        }

        if (player.rank === 3) {
            row.classList.add("rank-bronze");
        }

        const isCurrentPlayer =
            player.username === currentUsername;

        if (isCurrentPlayer) {
            row.classList.add("current-player");
        }

        const starter = monsters.find(monster =>
            monster.id === player.starter
        );

        const starterName = starter
            ? `${starter.icon} ${starter.name}`
            : player.starter;

        row.appendChild(
            createCell(getRankLabel(player.rank))
        );

        row.appendChild(
            createCell(
                isCurrentPlayer
                    ? `${player.username} (You)`
                    : player.username
            )
        );

        row.appendChild(createCell(starterName));

        row.appendChild(createCell(player.wins));

        row.appendChild(createCell(player.losses));

        row.appendChild(
            createCell(`${player.winRate}%`)
        );

        leaderboardBody.appendChild(row);
    });
}

// Load current rankings from server
async function loadLeaderboard() {
    try {
        if (!getSessionToken()) {
            window.location.replace("/");
            return;
        }

        refreshButton.disabled = true;

        refreshButton.textContent = "Refreshing...";

        const [rankingData, monsterData, account] =
            await Promise.all([
                apiRequest("/api/leaderboard"),
                apiRequest("/api/monsters"),
                loadAccount()
            ]);

        const leaderboard = rankingData.leaderboard;

        const currentUsername =
            rankingData.currentUsername;

        const currentPlayer = leaderboard.find(player =>
            player.username === currentUsername
        );

        document.getElementById("yourRank")
            .textContent = currentPlayer
                ? `#${currentPlayer.rank}`
                : "---";

        document.getElementById("yourWins")
            .textContent = currentPlayer
                ? currentPlayer.wins
                : 0;

        document.getElementById("totalTrainers")
            .textContent = leaderboard.length;

        document.getElementById("currencyDisplay")
            .textContent = `🪙 ${account.currency}`;

        displayLeaderboard(
            leaderboard,
            currentUsername,
            monsterData.monsters
        );

        document.getElementById("lastUpdated")
            .textContent =
                `Last updated: ${
                    new Date().toLocaleTimeString()
                }`;

        protectedContent.hidden = false;

    } catch (error) {
        console.error(error);

        if (getSessionToken()) {
            alert("Unable to load leaderboard.");
        }

    } finally {
        refreshButton.disabled = false;

        refreshButton.textContent = "Refresh Rankings";
    }
}

document.getElementById("menuButton")
    .addEventListener("click", goToMenu);

document.getElementById("logoutButton")
    .addEventListener("click", logout);

refreshButton.addEventListener(
    "click",
    loadLeaderboard
);

// Refresh when the page opens or is restored
window.addEventListener("pageshow", loadLeaderboard);