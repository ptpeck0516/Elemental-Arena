const loginForm = document.getElementById("loginForm");

const usernameInput = document.getElementById("username");

const passwordInput = document.getElementById("password");

const rememberUsername = document.getElementById(
    "rememberUsername"
);

const createAccountButton = document.getElementById(
    "createAccountButton"
);

const serverStatus = document.getElementById("serverStatus");

// Load remembered username settings

function loadRememberedUsername() {
    const remembered =
        localStorage.getItem("rememberUsername") === "true";

    rememberUsername.checked = remembered;

    if (remembered) {
        usernameInput.value =
            localStorage.getItem("savedUsername") || "";
    } else {
        usernameInput.value = "";
    }

    passwordInput.value = "";
}

// Save username settings

function saveRememberedUsername() {
    localStorage.setItem(
        "rememberUsername",
        rememberUsername.checked
    );

    if (rememberUsername.checked) {
        localStorage.setItem(
            "savedUsername",
            usernameInput.value.trim()
        );
    } else {
        localStorage.removeItem("savedUsername");
    }
}

// Check server connection

async function checkServer() {
    try {
        const response = await fetch("/api/health");

        if (!response.ok) {
            throw new Error("Server unavailable");
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error("Server unavailable");
        }

        serverStatus.textContent = "● Server Online";
        serverStatus.className = "status-online";

    } catch (error) {
        serverStatus.textContent = "● Server Offline";
        serverStatus.className = "status-offline";

        console.error(error);
    }
}

// Remember username event listeners

rememberUsername.addEventListener(
    "change",
    saveRememberedUsername
);

usernameInput.addEventListener(
    "input",
    saveRememberedUsername
);

// Login form

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
        alert("Please enter your username and password.");
        return;
    }

    saveRememberedUsername();

    try {
        const response = await fetch("/api/login", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                username: username,
                password: password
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

        window.location.href = "/menu.html";

    } catch (error) {
        console.error(error);

        alert(
            "Unable to connect to the server. Please try again."
        );
    }
});

// Account creation navigation

createAccountButton.addEventListener("click", function () {
    window.location.href = "/register.html";
});

// Initialize page

loadRememberedUsername();
checkServer();