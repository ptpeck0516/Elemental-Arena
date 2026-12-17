const protectedContent = document.getElementById(
    "protectedContent"
);

const logoutButton = document.getElementById(
    "logoutButton"
);

// ================================
// INITIALIZE MAIN MENU
// ================================

async function initializeMenu() {
    try {
        const account = await loadAccount();

        if (!account) {
            return;
        }

        // Retrieve starter monster information.

        const response = await fetch("/api/starters");

        if (!response.ok) {
            throw new Error(
                "Unable to load starter information."
            );
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error(
                data.message ||
                "Unable to load starter information."
            );
        }

        const starter = data.starters.find(
            monster => monster.id === account.starter
        );

        // Display welcome message.

        document.getElementById(
            "welcomeMessage"
        ).textContent =
            `Welcome, ${account.username}!`;

        // Display starter monster artwork.

        if (starter) {
            renderArtwork(
                "starterArtwork",
                starter,
                "menu-starter-artwork"
            );

        } else {
            renderArtwork(
                "starterArtwork",
                {
                    name: "Unknown Monster",
                    icon: "❔"
                },
                "menu-starter-artwork"
            );
        }

        // Display starter monster name.

        document.getElementById(
            "starterDisplay"
        ).textContent = starter
            ? starter.name
            : account.starter;

        // Display total wins.

        document.getElementById(
            "winsDisplay"
        ).textContent =
            account.statistics.wins;

        // Display account currency.

        document.getElementById(
            "coinsDisplay"
        ).textContent =
            account.currency;

        document.getElementById(
            "currencyDisplay"
        ).textContent =
            `🪙 ${account.currency}`;

        // Reveal authenticated page content.

        protectedContent.hidden = false;

    } catch (error) {
        console.error(error);

        if (getSessionToken()) {
            alert(
                "Unable to load account information."
            );
        }
    }
}

// ================================
// LOGOUT
// ================================

logoutButton.addEventListener(
    "click",
    logout
);

// ================================
// MAIN MENU NAVIGATION
// ================================

document.querySelectorAll(".menu-card")
    .forEach(button => {

        button.addEventListener("click", () => {

            const page = button.dataset.page;

            switch (page) {

                case "computer":

                    window.location.href =
                        "/battle.html";

                    break;

                case "pvp":

                    window.location.href =
                        "/lobby.html";

                    break;

                case "leaderboard":

                    window.location.href =
                        "/leaderboard.html";

                    break;

                case "account":

                    window.location.href =
                        "/account.html";

                    break;

                case "inventory":

                    window.location.href =
                        "/inventory.html";

                    break;

                case "store":

                    window.location.href =
                        "/store.html";

                    break;

                default:

                    alert("Invalid menu option.");
            }
        });
    });

// ================================
// INITIALIZE PAGE
// ================================

window.addEventListener(
    "pageshow",
    initializeMenu
);