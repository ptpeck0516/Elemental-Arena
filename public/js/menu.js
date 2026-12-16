const protectedContent = document.getElementById(
    "protectedContent"
);

const logoutButton = document.getElementById(
    "logoutButton"
);

async function initializeMenu() {
    try {
        const account = await loadAccount();

        if (!account) {
            return;
        }

        const response = await fetch("/api/starters");
        const data = await response.json();

        const starter = data.starters.find(monster =>
            monster.id === account.starter
        );

        document.getElementById("welcomeMessage")
            .textContent = `Welcome, ${account.username}!`;

        document.getElementById("starterDisplay")
            .textContent = starter
                ? `${starter.icon} ${starter.name}`
                : account.starter;

        document.getElementById("winsDisplay")
            .textContent = account.statistics.wins;

        document.getElementById("coinsDisplay")
            .textContent = account.currency;

        document.getElementById("currencyDisplay")
            .textContent = `🪙 ${account.currency}`;

        protectedContent.hidden = false;

    } catch (error) {
        console.error(error);

        alert("Unable to load account information.");
    }
}

logoutButton.addEventListener("click", logout);

document.querySelectorAll(".menu-card")
    .forEach(button => {
        button.addEventListener("click", () => {
            alert(
                `${button.querySelector("strong").textContent} ` +
                "will be implemented in a later phase."
            );
        });
    });

initializeMenu();