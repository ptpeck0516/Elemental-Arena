function getSessionToken() {
    return sessionStorage.getItem("sessionToken");
}

// Make an authenticated API request
async function apiRequest(url, options = {}) {
    const token = getSessionToken();

    const response = await fetch(url, {
        ...options,

        headers: {
            "Content-Type": "application/json",

            ...options.headers,

            "Authorization": `Bearer ${token}`
        }
    });

    if (response.status === 401) {
        sessionStorage.removeItem("sessionToken");

        window.location.replace("/");

        throw new Error("Session expired.");
    }

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(
            data.message || "Request failed."
        );
    }

    return data;
}

// Retrieve current account
async function loadAccount() {
    if (!getSessionToken()) {
        window.location.replace("/");
        return null;
    }

    const data = await apiRequest("/api/account");

    return data.account;
}

// Return to main menu
function goToMenu() {
    window.location.href = "/menu.html";
}

// Save account and log out
async function logout() {
    try {
        await apiRequest("/api/logout", {
            method: "POST"
        });

        sessionStorage.removeItem("sessionToken");

        window.location.replace("/");

    } catch (error) {
        console.error(error);

        alert(
            "Unable to save your account. " +
            "You have not been logged out. " +
            "Please check your connection."
        );
    }
}