let store = null;

let selectedCategory = "monsters";

let selectedProduct = null;

let selectedProductCategory = null;

let processingPurchase = false;

let loadingStore = false;

const CATEGORY_INFORMATION = {

    monsters: {

        title: "Available Monsters",

        description:
            "Discover new monsters for your collection."
    },

    items: {

        title: "Battle Items",

        description:
            "Stock up on healing items for your next battle."
    },

    cosmetics: {

        title: "Arena Backgrounds",

        description:
            "Customize your battlefield with unique environments."
    }
};

// ================================
// DOM UTILITIES
// ================================

function setText(id, value) {

    document.getElementById(id).textContent =
        value;
}

function createElement(
    tag,
    className,
    text
) {

    const element = document.createElement(tag);

    if (className) {

        element.className = className;
    }

    if (text !== undefined) {

        element.textContent = text;
    }

    return element;
}

// ================================
// STORE MESSAGES
// ================================

function showStoreMessage(message, type) {

    const element = document.getElementById(
        "storeMessage"
    );

    element.className =
        `store-message ${type}`;

    element.textContent = message;

    element.hidden = false;
}

function clearStoreMessage() {

    document.getElementById(
        "storeMessage"
    ).hidden = true;
}

// ================================
// RENDER PRODUCT CARD
// ================================

function createProductCard(product) {

    const card = createElement(
        "article",
        "product-card"
    );

    if (selectedCategory === "monsters") {

        card.classList.add(
            product.type.toLowerCase()
        );
    }

    if (selectedCategory === "cosmetics") {

        card.classList.add(
            `cosmetic-${product.id}`
        );
    }

    const icon = createArtwork(product, `product-icon store-artwork store-artwork-${selectedCategory}`);

    const name = createElement(
        "h3",
        "product-name",
        product.name
    );

    const description = createElement(
        "p",
        "product-description",
        product.description
    );

    card.append(
        icon,
        name,
        description
    );

    // Monster statistics.
    if (selectedCategory === "monsters") {

        const stats = createElement(
            "div",
            "product-stats"
        );

        stats.append(

            createElement(
                "span",
                "element-badge",
                product.type
            ),

            createElement(
                "span",
                "",
                `❤️ ${product.maxHP} HP`
            ),

            createElement(
                "span",
                "",
                `⚡ ${product.speed} Speed`
            )
        );

        card.append(stats);

        const moves = createElement(
            "div",
            "product-moves"
        );

        moves.append(
            createElement(
                "strong",
                "",
                "Moves"
            )
        );

        product.moves.forEach(move => {

            moves.append(
                createElement(
                    "span",
                    "product-move",
                    `${move.name} · ${move.power} Power · ${move.pp} PP`
                )
            );
        });

        card.append(moves);
    }

    // Item inventory count.
    if (selectedCategory === "items") {

        card.append(

            createElement(
                "p",
                "owned-quantity",
                `In Inventory: ${product.quantity}`
            )
        );
    }

    const footer = createElement(
        "div",
        "product-footer"
    );

    const price = createElement(
        "strong",
        "product-price",
        `🪙 ${product.price}`
    );

    const button = createElement(
        "button",
        "primary-button purchase-button",
        "Purchase"
    );

    button.type = "button";

    if (product.owned) {

        button.textContent = "Owned";

        button.classList.add(
            "owned-button"
        );

        button.disabled = true;

    } else if (store.inBattle) {

        button.textContent =
            "Finish Battle First";

        button.disabled = true;

    } else {

        if (!product.affordable) {

            button.classList.add(
                "unaffordable-button"
            );
        }

        button.addEventListener(
            "click",
            () => openPurchaseDialog(product)
        );
    }

    if (processingPurchase) {

        button.disabled = true;
    }

    footer.append(
        price,
        button
    );

    card.append(footer);

    return card;
}

// ================================
// RENDER STORE
// ================================

function renderStore() {

    if (!store) {

        return;
    }

    setText(
        "currencyDisplay",
        `🪙 ${store.currency}`
    );

    setText(
        "storeBalance",
        `🪙 ${store.currency}`
    );

    const information =
        CATEGORY_INFORMATION[selectedCategory];

    setText(
        "categoryTitle",
        information.title
    );

    setText(
        "categoryDescription",
        information.description
    );

    document.querySelectorAll(
        ".store-tab"
    ).forEach(button => {

        const active =
            button.dataset.category ===
            selectedCategory;

        button.classList.toggle(
            "active",
            active
        );

        button.setAttribute(
            "aria-pressed",
            String(active)
        );
    });

    const container = document.getElementById(
        "productContainer"
    );

    container.replaceChildren();

    store.catalog[selectedCategory]
        .forEach(product => {

            container.append(
                createProductCard(product)
            );
        });
}

// ================================
// CATEGORY SELECTION
// ================================

function selectCategory(category) {

    if (
        processingPurchase ||
        !CATEGORY_INFORMATION[category]
    ) {

        return;
    }

    selectedCategory = category;

    clearStoreMessage();

    renderStore();
}

// ================================
// PURCHASE DIALOG
// ================================

function openPurchaseDialog(product) {

    if (
        processingPurchase ||
        product.owned ||
        store.inBattle
    ) {

        return;
    }

    if (store.currency < product.price) {

        alert(
            "Insufficient coins to purchase this product."
        );

        return;
    }

    selectedProduct = product;

    selectedProductCategory =
        selectedCategory;

    renderArtwork("purchaseIcon", product, `purchase-artwork purchase-artwork-${selectedProductCategory}`);

    setText(
        "purchaseName",
        product.name
    );

    setText(
        "purchaseDescription",
        product.description
    );

    const quantityInput = document.getElementById(
        "purchaseQuantity"
    );

    quantityInput.value = 1;

    document.getElementById(
        "quantityContainer"
    ).hidden =
        selectedProductCategory !== "items";

    updatePurchaseSummary();

    document.getElementById(
        "purchaseDialog"
    ).showModal();
}

function getPurchaseQuantity() {

    if (selectedProductCategory !== "items") {

        return 1;
    }

    return Number(

        document.getElementById(
            "purchaseQuantity"
        ).value
    );
}

function updatePurchaseSummary() {

    if (!selectedProduct) {

        return;
    }

    const quantity = getPurchaseQuantity();

    const validQuantity =

        Number.isInteger(quantity) &&

        quantity >= 1 &&

        quantity <= 99;

    const totalCost =
        selectedProduct.price * quantity;

    const remaining =
        store.currency - totalCost;

    setText(
        "purchaseCost",
        validQuantity ? `🪙 ${totalCost}` : "Invalid quantity"
    );

    setText(
        "remainingBalance",
        validQuantity ? `🪙 ${remaining}` : "—"
    );

    const confirmButton = document.getElementById(
        "confirmPurchaseButton"
    );

    confirmButton.disabled =

        processingPurchase ||

        !validQuantity ||

        remaining < 0;
}

function closePurchaseDialog() {

    if (processingPurchase) {

        return;
    }

    document.getElementById(
        "purchaseDialog"
    ).close();

    selectedProduct = null;

    selectedProductCategory = null;
}

// ================================
// PURCHASE PROCESSING
// ================================

async function handlePurchase(event) {

    event.preventDefault();

    if (
        processingPurchase ||
        !selectedProduct
    ) {

        return;
    }

    const quantity = getPurchaseQuantity();

    if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
    ) {

        alert(
            "Enter a valid purchase quantity."
        );

        return;
    }

    if (
        selectedProduct.price * quantity >
        store.currency
    ) {

        alert(
            "Insufficient coins."
        );

        return;
    }

    processingPurchase = true;

    updatePurchaseSummary();

    document.getElementById(
        "cancelPurchaseButton"
    ).disabled = true;

    document.getElementById(
        "purchaseQuantity"
    ).disabled = true;

    try {

        const data = await apiRequest(

            "/api/store/purchase",

            {

                method: "POST",

                body: JSON.stringify({

                    category:
                        selectedProductCategory,

                    productId:
                        selectedProduct.id,

                    quantity
                })
            }
        );

        store = data.store;

        document.getElementById(
            "purchaseDialog"
        ).close();

        selectedProduct = null;

        selectedProductCategory = null;

        showStoreMessage(
            data.message,
            "success"
        );

    } catch (error) {

        alert(error.message);

        try {

            const data = await apiRequest(
                "/api/store"
            );

            store = data.store;

        } catch (refreshError) {

            console.error(refreshError);
        }

        document.getElementById(
            "purchaseDialog"
        ).close();

        selectedProduct = null;

        selectedProductCategory = null;

    } finally {

        processingPurchase = false;

        document.getElementById(
            "cancelPurchaseButton"
        ).disabled = false;

        document.getElementById(
            "purchaseQuantity"
        ).disabled = false;

        renderStore();
    }
}

// ================================
// LOAD STORE
// ================================

async function initializeStore() {

    if (
        loadingStore ||
        processingPurchase
    ) {

        return;
    }

    loadingStore = true;

    try {

        const account = await loadAccount();

        if (!account) {

            return;
        }

        const data = await apiRequest(
            "/api/store"
        );

        store = data.store;

        renderStore();

        document.getElementById(
            "protectedContent"
        ).hidden = false;

    } catch (error) {

        alert(error.message);

        if (getSessionToken()) {

            goToMenu();
        }

    } finally {

        loadingStore = false;
    }
}

// ================================
// EVENT LISTENERS
// ================================

document.querySelectorAll(
    ".store-tab"
).forEach(button => {

    button.addEventListener(
        "click",
        () => selectCategory(
            button.dataset.category
        )
    );
});

document.getElementById(
    "purchaseForm"
).addEventListener(
    "submit",
    handlePurchase
);

document.getElementById(
    "purchaseQuantity"
).addEventListener(
    "input",
    updatePurchaseSummary
);

document.getElementById(
    "cancelPurchaseButton"
).addEventListener(
    "click",
    closePurchaseDialog
);

document.getElementById(
    "purchaseDialog"
).addEventListener(
    "cancel",
    event => {

        event.preventDefault();

        closePurchaseDialog();
    }
);

document.getElementById(
    "menuButton"
).addEventListener(
    "click",
    () => {

        if (!processingPurchase) {

            goToMenu();
        }
    }
);

document.getElementById(
    "logoutButton"
).addEventListener(
    "click",
    async () => {

        if (!processingPurchase) {

            await logout();
        }
    }
);

window.addEventListener(
    "pageshow",
    event => {

        if (event.persisted) {

            initializeStore();
        }
    }
);

initializeStore();