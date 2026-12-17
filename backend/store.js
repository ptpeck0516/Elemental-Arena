const path = require("path");

const {
    DATA_DIR,
    readJSON
} = require("./storage");

const {
    getAccount,
    saveAccount
} = require("./accounts");

const {
    hasActiveBattle
} = require("./battleManager");

const PRODUCT_CATEGORIES = [
    "monsters",
    "items",
    "cosmetics"
];

// ================================
// PRODUCT CATALOG
// ================================

function getProducts(category) {

    if (!PRODUCT_CATEGORIES.includes(category)) {

        throw new Error(
            "Invalid product category."
        );
    }

    const products = readJSON(
        path.join(DATA_DIR, `${category}.json`)
    );

    if (category === "monsters") {

        return products.filter(
            product => !product.starter
        );
    }

    if (category === "cosmetics") {

        return products.filter(
            product => !product.default
        );
    }

    return products;
}

// ================================
// PRODUCT LOOKUP
// ================================

function getProduct(category, productId) {

    const products = getProducts(category);

    const product = products.find(
        entry => entry.id === productId
    );

    if (!product) {

        throw new Error(
            "Product not found."
        );
    }

    return product;
}

// ================================
// OWNERSHIP CHECK
// ================================

function ownsProduct(account, category, productId) {

    if (category === "monsters") {

        return account.ownedMonsters.includes(
            productId
        );
    }

    if (category === "cosmetics") {

        return (
            account.cosmetics?.owned || []
        ).includes(productId);
    }

    return false;
}

// ================================
// STORE STATE
// ================================

function getStoreState(username) {

    const account = getAccount(username);

    const catalog = {};

    PRODUCT_CATEGORIES.forEach(category => {

        catalog[category] = getProducts(category)
            .map(product => {

                const owned = ownsProduct(
                    account,
                    category,
                    product.id
                );

                return {

                    ...product,

                    owned,

                    affordable:
                        account.currency >= product.price,

                    quantity:
                        category === "items"

                            ? account.inventory[product.id] || 0

                            : owned ? 1 : 0
                };
            });
    });

    return {

        currency: account.currency,

        catalog,

        inBattle: hasActiveBattle(username)
    };
}

// ================================
// PURCHASE PRODUCT
// ================================

function purchaseProduct(
    username,
    category,
    productId,
    quantity = 1
) {

    if (hasActiveBattle(username)) {

        throw new Error(
            "Finish your current battle before purchasing products."
        );
    }

    if (!PRODUCT_CATEGORIES.includes(category)) {

        throw new Error(
            "Invalid product category."
        );
    }

    if (
        typeof productId !== "string" ||
        productId.length === 0
    ) {

        throw new Error(
            "Invalid product."
        );
    }

    if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
    ) {

        throw new Error(
            "Quantity must be between 1 and 99."
        );
    }

    if (
        category !== "items" &&
        quantity !== 1
    ) {

        throw new Error(
            "Only consumable items can be purchased in multiple quantities."
        );
    }

    const product = getProduct(
        category,
        productId
    );

    const account = getAccount(username);

    if (
        !Number.isSafeInteger(product.price) ||
        product.price <= 0
    ) {

        throw new Error(
            "Invalid product price."
        );
    }

    if (
        !Number.isSafeInteger(account.currency) ||
        account.currency < 0
    ) {

        throw new Error(
            "Invalid account balance."
        );
    }

    if (
        ownsProduct(
            account,
            category,
            productId
        )
    ) {

        throw new Error(
            "You already own this product."
        );
    }

    const totalCost = product.price * quantity;

    if (
        !Number.isSafeInteger(totalCost) ||
        account.currency < totalCost
    ) {

        throw new Error(
            "Insufficient coins."
        );
    }

    // Add purchased monster to collection.
    if (category === "monsters") {

        account.ownedMonsters.push(
            productId
        );
    }

    // Add consumable items to inventory.
    if (category === "items") {

        const currentQuantity =
            account.inventory[productId] || 0;

        const newQuantity =
            currentQuantity + quantity;

        if (!Number.isSafeInteger(newQuantity)) {

            throw new Error(
                "Inventory limit exceeded."
            );
        }

        account.inventory[productId] =
            newQuantity;
    }

    // Add cosmetic to owned backgrounds.
    if (category === "cosmetics") {

        if (!account.cosmetics) {

            account.cosmetics = {

                owned: [],

                equippedBackground: "default"
            };
        }

        if (!Array.isArray(account.cosmetics.owned)) {

            account.cosmetics.owned = [];
        }

        account.cosmetics.owned.push(
            productId
        );
    }

    // Deduct the server-calculated price.
    account.currency -= totalCost;

    // Persist ownership and balance together.
    saveAccount(account);

    return {

        product,

        quantity,

        totalCost,

        currency: account.currency,

        account
    };
}

// ================================
// EXPORTS
// ================================

module.exports = {

    PRODUCT_CATEGORIES,

    getProducts,

    getProduct,

    ownsProduct,

    getStoreState,

    purchaseProduct
};