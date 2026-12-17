const protectedContent = document.getElementById(
    "protectedContent"
);

// Set the text of an element
function setText(id, value) {
    document.getElementById(id).textContent = value;
}

// Display starter information
function displayStarter(monster) {
    const container = document.getElementById(
        "starterDetails"
    );

    if (!monster) {
        container.textContent = "Starter unavailable.";
        return;
    }

    container.innerHTML = `
        <div class="starter-profile ${monster.type.toLowerCase()}">

            <div class="starter-profile-icon"></div>

            <div class="starter-profile-info">

                <h2>${monster.name}</h2>

                <p class="element-text">
                    ${monster.type} Type
                </p>

                <p>${monster.description}</p>

                <div class="detail-row">
                    <span>Maximum HP</span>
                    <strong>${monster.maxHP}</strong>
                </div>

                <div class="detail-row">
                    <span>Speed</span>
                    <strong>${monster.speed}</strong>
                </div>

                <div class="detail-row">
                    <span>Moves</span>
                    <strong>${monster.moves.length}</strong>
                </div>

            </div>

        </div>
    `;
    renderArtwork(container.querySelector(".starter-profile-icon"), monster, "account-profile-artwork");
}

// Display the player's current team
function displayTeam(account, monsters) {
    const container = document.getElementById(
        "teamContainer"
    );

    container.innerHTML = "";

    for (let index = 0; index < 3; index++) {
        const monsterId = account.team[index];

        const monster = monsters.find(entry =>
            entry.id === monsterId
        );

        const card = document.createElement("article");

        card.className = "team-card";

        if (!monster) {
            card.classList.add("empty-slot");

            card.innerHTML = `
                <span class="team-icon">＋</span>
                <h3>Empty Slot</h3>
                <p>No monster equipped</p>
            `;

        } else {
            card.classList.add(
                monster.type.toLowerCase()
            );

            card.innerHTML = `
                <div class="team-icon"></div>

                <h3>${monster.name}</h3>

                <p class="element-text">
                    ${monster.type}
                </p>

                <p>HP: ${monster.maxHP}</p>

                <p>Speed: ${monster.speed}</p>

                ${
                    monster.id === account.starter
                        ? '<span class="starter-badge">Starter</span>'
                        : ''
                }
            `;
            renderArtwork(card.querySelector(".team-icon"), monster, "account-team-artwork");
        }

        container.appendChild(card);
    }

    setText(
        "ownedMonsterCount",
        `Monsters owned: ${account.ownedMonsters.length}`
    );
}

// Initialize account details page
async function initializeAccount() {
    try {
        if (!getSessionToken()) {
            window.location.replace("/");
            return;
        }

        const [details, monsterData] = await Promise.all([
            apiRequest("/api/account/details"),
            apiRequest("/api/monsters")
        ]);

        const account = details.account;
        const stats = account.statistics;
        const monsters = monsterData.monsters;

        setText(
            "usernameDisplay",
            account.username
        );

        setText(
            "rankDisplay",
            `Rank #${details.rank} of ${details.totalPlayers}`
        );

        setText(
            "memberSince",
            `Member since: ${
                new Date(account.createdAt)
                    .toLocaleDateString()
            }`
        );

        setText(
            "currencyDisplay",
            `🪙 ${account.currency}`
        );

        setText("totalWins", stats.wins);
        setText("totalLosses", stats.losses);

        setText(
            "winRate",
            `${details.winRate}%`
        );

        setText(
            "totalCurrency",
            account.currency
        );

        setText(
            "computerWins",
            stats.computerWins
        );

        setText(
            "computerLosses",
            stats.computerLosses
        );

        setText("pvpWins", stats.pvpWins);
        setText("pvpLosses", stats.pvpLosses);

        const starter = monsters.find(monster =>
            monster.id === account.starter
        );

        displayStarter(starter);

        displayTeam(account, monsters);

        protectedContent.hidden = false;

    } catch (error) {
        console.error(error);

        if (getSessionToken()) {
            alert("Unable to load account details.");
        }
    }
}

document.getElementById("menuButton")
    .addEventListener("click", goToMenu);

document.getElementById("logoutButton")
    .addEventListener("click", logout);

initializeAccount();