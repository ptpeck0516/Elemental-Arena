const assert = require("assert");
const fs = require("fs");
const path = require("path");

const {
    DATA_DIR,
    readJSON
} = require("./storage");

const {
    createBattleMonster
} = require("./battleEngine");

const PUBLIC_DIR = path.join(
    __dirname,
    "..",
    "public"
);

const monsters = readJSON(
    path.join(DATA_DIR, "monsters.json")
);

const items = readJSON(
    path.join(DATA_DIR, "items.json")
);

const cosmetics = readJSON(
    path.join(DATA_DIR, "cosmetics.json")
);

let passed = 0;
let failed = 0;

// ================================
// TEST RUNNER
// ================================

function test(name, callback) {

    try {

        callback();

        console.log(`PASS: ${name}`);

        passed++;

    } catch (error) {

        console.error(`FAIL: ${name}`);

        console.error(error.message);

        failed++;
    }
}

// ================================
// IMAGE VALIDATION
// ================================

function validateImage(entry, expectedPath) {

    assert.strictEqual(
        entry.image,
        expectedPath,
        `${entry.name} has an incorrect image path.`
    );

    const imagePath = path.join(
        PUBLIC_DIR,
        entry.image.replace(/^\/+/, "")
    );

    assert.ok(
        fs.existsSync(imagePath),
        `Image does not exist: ${imagePath}`
    );

    const stats = fs.statSync(imagePath);

    assert.ok(
        stats.isFile(),
        "Image path must reference a file."
    );

    assert.ok(
        stats.size > 0,
        "Image file is empty."
    );

    const buffer = fs.readFileSync(imagePath);

    if (expectedPath.endsWith(".png")) {

        assert.ok(
            buffer.subarray(0, 8).equals(
                Buffer.from([
                    137, 80, 78, 71,
                    13, 10, 26, 10
                ])
            ),
            "Invalid PNG signature."
        );

    } else if (expectedPath.endsWith(".webp")) {

        assert.strictEqual(
            buffer.toString("ascii", 0, 4),
            "RIFF"
        );

        assert.strictEqual(
            buffer.toString("ascii", 8, 12),
            "WEBP"
        );
    }
}

// ================================
// START TESTS
// ================================

console.log("==============================");
console.log("Elemental Arena Artwork Tests");
console.log("==============================");

// ================================
// CATALOG COUNTS
// ================================

test("Monster catalog contains nine monsters", () => {

    assert.strictEqual(monsters.length, 9);
});

test("Item catalog contains two items", () => {

    assert.strictEqual(items.length, 2);
});

test("Cosmetic catalog contains four backgrounds", () => {

    assert.strictEqual(cosmetics.length, 4);
});

// ================================
// MONSTER ARTWORK
// ================================

for (const monster of monsters) {

    test(`${monster.name} artwork is valid`, () => {

        validateImage(

            monster,

            `/images/monsters/${monster.id}.png`
        );
    });

    test(`${monster.name} retains its fallback icon`, () => {

        assert.strictEqual(
            typeof monster.icon,
            "string"
        );

        assert.ok(monster.icon.length > 0);
    });

    test(`${monster.name} artwork enters battle state`, () => {

        const battleMonster =
            createBattleMonster(monster);

        assert.strictEqual(
            battleMonster.image,
            monster.image
        );

        assert.strictEqual(
            battleMonster.icon,
            monster.icon
        );

        assert.strictEqual(
            battleMonster.hp,
            monster.maxHP
        );
    });
}

// ================================
// ITEM ARTWORK
// ================================

const itemImages = {

    potion: "potion.png",

    superPotion: "super-potion.png"
};

for (const item of items) {

    test(`${item.name} artwork is valid`, () => {

        validateImage(

            item,

            `/images/items/${itemImages[item.id]}`
        );
    });

    test(`${item.name} retains its fallback icon`, () => {

        assert.strictEqual(
            typeof item.icon,
            "string"
        );

        assert.ok(item.icon.length > 0);
    });
}

// ================================
// ARENA ARTWORK
// ================================

for (const cosmetic of cosmetics) {

    test(`${cosmetic.name} artwork is valid`, () => {

        validateImage(

            cosmetic,

            `/images/backgrounds/${cosmetic.id}.webp`
        );
    });

    test(`${cosmetic.name} retains its fallback icon`, () => {

        assert.strictEqual(
            typeof cosmetic.icon,
            "string"
        );

        assert.ok(cosmetic.icon.length > 0);
    });
}

// ================================
// ADDITIONAL VALIDATION
// ================================

test("All artwork paths are unique", () => {

    const images = [

        ...monsters,

        ...items,

        ...cosmetics

    ].map(entry => entry.image);

    assert.strictEqual(

        new Set(images).size,

        images.length
    );
});

test("All fifteen assets are referenced", () => {

    assert.strictEqual(

        monsters.length +

        items.length +

        cosmetics.length,

        15
    );
});

test("Missing monster artwork uses null fallback", () => {

    const monster = { ...monsters[0] };

    delete monster.image;

    const battleMonster =
        createBattleMonster(monster);

    assert.strictEqual(
        battleMonster.image,
        null
    );

    assert.strictEqual(
        battleMonster.icon,
        monster.icon
    );
});

// ================================
// RESULTS
// ================================

console.log("==============================");

console.log(`Passed: ${passed}`);

console.log(`Failed: ${failed}`);

console.log("==============================");

if (failed > 0) {

    process.exitCode = 1;
}