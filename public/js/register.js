const registerForm = document.getElementById("registerForm");

const usernameInput = document.getElementById("username");

const passwordInput = document.getElementById("password");

const confirmPasswordInput = document.getElementById(
    "confirmPassword"
);

const starterContainer = document.getElementById(
    "starterContainer"
);

const selectedStarterText = document.getElementById(
    "selectedStarterText"
);

const backToLogin = document.getElementById("backToLogin");

let selectedStarter = null;

// Load starter monsters from server

async function loadStarters() {
    try {
        const response = await fetch("/api/starters");

        if (!response.ok) {
            throw new Error("Unable to load starters.");
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.message);
        }

        displayStarters(data.starters);

    } catch (error) {
        starterContainer.textContent =
            "Unable to load starter monsters.";

        console.error(error);
    }
}

// Display starter monster cards

function displayStarters(starters) {
    starterContainer.innerHTML = "";

    starters.forEach(monster => {
        const card = document.createElement("button");

        card.type = "button";

        card.className =
            `starter-card ${monster.type.toLowerCase()}`;

        card.setAttribute("aria-pressed", "false");

        card.innerHTML = `
            <span class="starter-icon">
                ${monster.icon}
            </span>

            <span class="starter-name">
                ${monster.name}
            </span>

            <span class="starter-type">
                ${monster.type}
            </span>

            <span class="monster-stat">
                <span>HP</span>
                <strong>${monster.maxHP}</strong>
            </span>

            <span class="monster-stat">
                <span>Speed</span>
                <strong>${monster.speed}</strong>
            </span>

            <span class="monster-description">
                ${monster.description}
            </span>
        `;

        card.addEventListener("click", () => {
            selectStarter(monster, card);
        });

        starterContainer.appendChild(card);
    });
}

// Select a starter monster

function selectStarter(monster, card) {
    selectedStarter = monster.id;

    document.querySelectorAll(".starter-card")
        .forEach(element => {
            element.classList.remove("selected");
            element.setAttribute("aria-pressed", "false");
        });

    card.classList.add("selected");
    card.setAttribute("aria-pressed", "true");

    selectedStarterText.textContent =
        `Selected Starter: ${monster.name}`;
}

// Validate registration form

registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!username || !password || !confirmPassword) {
        alert("Please complete all required fields.");
        return;
    }

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        alert(
            "Username must be 3-20 characters and contain " +
            "only letters, numbers, or underscores."
        );

        return;
    }

    if (password.length < 6 || password.length > 128) {
        alert("Password must contain 6-128 characters.");
    return;
}

    if (password !== confirmPassword) {
        alert("Passwords do not match.");
        return;
    }

    if (!selectedStarter) {
        alert("Please select a starter monster.");
        return;
    }

    try {
    const response = await fetch("/api/register", {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            username: username,
            password: password,
            starter: selectedStarter
        })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        alert(data.message);
        return;
    }

    sessionStorage.setItem(
        "sessionToken",
        data.token
    );

    if (localStorage.getItem("rememberUsername") === "true") {
        localStorage.setItem("savedUsername", data.account.username);
    }

    window.location.href = "/menu.html";

} catch (error) {
    console.error(error);

    alert(
        "Unable to connect to the server. Please try again."
    );
}
});

// Return to login

backToLogin.addEventListener("click", function () {
    window.location.href = "/";
});

// Initialize page

loadStarters();