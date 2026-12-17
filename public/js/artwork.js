// ================================
// CREATE ARTWORK ELEMENT
// ================================

function createArtwork(
    entry,
    className = "game-artwork"
) {
    const container = document.createElement("div");

    container.className = className;

    const fallback = document.createElement("span");

    fallback.className = "artwork-fallback";
    fallback.textContent = entry?.icon || "❔";

    fallback.setAttribute(
        "aria-label",
        entry?.name || "Game artwork"
    );

    // Use fallback when no image exists.

    if (!entry?.image) {
        container.appendChild(fallback);
        return container;
    }

    const image = document.createElement("img");

    image.className = "artwork-image";
    image.alt = entry.name || "Game artwork";
    image.decoding = "async";
    image.draggable = false;

    // Restore emoji if the image fails to load.

    image.addEventListener("error", () => {
        container.replaceChildren(fallback);
    }, { once: true });

    image.src = entry.image;

    container.appendChild(image);

    return container;
}

// ================================
// RENDER ARTWORK IN EXISTING ELEMENT
// ================================

function renderArtwork(
    target,
    entry,
    className = "game-artwork"
) {
    const container =
        typeof target === "string"
            ? document.getElementById(target)
            : target;

    if (!container) {
        return;
    }

    container.replaceChildren(
        createArtwork(entry, className)
    );
}

// ================================
// PRELOAD ARTWORK
// ================================

function preloadArtwork(entries) {
    if (!Array.isArray(entries)) {
        return;
    }

    entries.forEach(entry => {
        if (entry?.image) {
            const image = new Image();
            image.src = entry.image;
        }
    });
}