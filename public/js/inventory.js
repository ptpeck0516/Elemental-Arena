let inventory = null;

let draftTeam = [];

let activePanel = "teamPanel";

let equippingBackground = false;

let savingTeam = false;

let loadingInventory = false;

// ================================
// DOM UTILITIES
// ================================

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}

function createButton(text, className, handler) {
  const button = createElement(
    "button",

    className,

    text,
  );

  button.type = "button";

  button.addEventListener("click", handler);

  return button;
}

// ================================
// MESSAGES
// ================================

function showMessage(message, type = "success") {
  const element = document.getElementById("inventoryMessage");

  element.className = `inventory-message ${type}`;

  element.textContent = message;

  element.hidden = false;
}

function clearMessage() {
  document.getElementById("inventoryMessage").hidden = true;
}

// ================================
// TEAM STATE
// ================================

function hasUnsavedChanges() {
  if (!inventory) {
    return false;
  }

  return JSON.stringify(draftTeam) !== JSON.stringify(inventory.teamIds);
}

function canEditTeam() {
  return (
    inventory && !inventory.inBattle && !savingTeam && !equippingBackground
  );
}

function getMonster(monsterId) {
  return inventory.monsters.find((monster) => monster.id === monsterId);
}

// ================================
// SUMMARY
// ================================

function renderSummary() {
  const totalItems = inventory.items.reduce(
    (total, item) => total + item.quantity,

    0,
  );

  setText(
    "currencyDisplay",

    `🪙 ${inventory.currency}`,
  );

  setText(
    "monsterCount",

    inventory.monsters.length,
  );

  setText(
    "itemCount",

    totalItems,
  );

  setText(
    "cosmeticCount",

    inventory.cosmetics.length,
  );
}

// ================================
// ADD MONSTER
// ================================

function addMonster(monsterId) {
  if (!canEditTeam()) {
    return;
  }

  if (!getMonster(monsterId)) {
    return;
  }

  if (draftTeam.includes(monsterId)) {
    return;
  }

  if (draftTeam.length >= inventory.maxTeamSize) {
    alert("Your team already contains three monsters.");

    return;
  }

  draftTeam.push(monsterId);

  clearMessage();

  renderTeam();

  renderMonsters();
}

// ================================
// REMOVE MONSTER
// ================================

function removeMonster(monsterId) {
  if (!canEditTeam()) {
    return;
  }

  if (monsterId === inventory.starter) {
    alert("Your original starter must remain on your team.");

    return;
  }

  draftTeam = draftTeam.filter((id) => id !== monsterId);

  clearMessage();

  renderTeam();

  renderMonsters();
}

// ================================
// REORDER TEAM
// ================================

function moveMonster(index, direction) {
  if (!canEditTeam()) {
    return;
  }

  const newIndex = index + direction;

  if (
    index < 0 ||
    index >= draftTeam.length ||
    newIndex < 0 ||
    newIndex >= draftTeam.length
  ) {
    return;
  }

  [draftTeam[index], draftTeam[newIndex]] = [
    draftTeam[newIndex],

    draftTeam[index],
  ];

  clearMessage();

  renderTeam();

  renderMonsters();
}

// ================================
// TEAM SLOT
// ================================

function createTeamSlot(monsterId, index) {
  const monster = getMonster(monsterId);

  const card = createElement(
    "article",

    `team-slot ${monster.type.toLowerCase()}`,
  );

  const position = createElement(
    "span",

    "team-position",

    index === 0 ? "Slot 1 · Lead Monster" : `Slot ${index + 1}`,
  );

  const icon = createElement(
    "div",

    "team-monster-icon",

    monster.icon,
  );

  const name = createElement(
    "h3",

    "",

    monster.name,
  );

  const stats = createElement(
    "p",

    "team-monster-stats",

    `${monster.type} · ${monster.maxHP} HP · ${monster.speed} Speed`,
  );

  card.append(
    position,

    icon,

    name,

    stats,
  );

  if (monster.id === inventory.starter) {
    card.append(
      createElement(
        "span",

        "starter-badge",

        "★ Original Starter",
      ),
    );
  }

  const controls = createElement(
    "div",

    "team-slot-controls",
  );

  const moveLeft = createButton(
    "← Move Left",

    "secondary-button",

    () => moveMonster(index, -1),
  );

  const moveRight = createButton(
    "Move Right →",

    "secondary-button",

    () => moveMonster(index, 1),
  );

  moveLeft.disabled = index === 0 || !canEditTeam();

  moveRight.disabled = index === draftTeam.length - 1 || !canEditTeam();

  controls.append(
    moveLeft,

    moveRight,
  );

  const removeButton = createButton(
    monster.id === inventory.starter ? "Starter Required" : "Remove",

    "danger-button",

    () => removeMonster(monster.id),
  );

  removeButton.disabled = monster.id === inventory.starter || !canEditTeam();

  card.append(
    controls,

    removeButton,
  );

  return card;
}

// ================================
// EMPTY TEAM SLOT
// ================================

function createEmptySlot(index) {
  const card = createElement(
    "article",

    "team-slot empty-slot",
  );

  card.append(
    createElement(
      "span",

      "team-position",

      `Slot ${index + 1}`,
    ),

    createElement(
      "div",

      "empty-slot-icon",

      "+",
    ),

    createElement(
      "h3",

      "",

      "Empty Slot",
    ),

    createElement(
      "p",

      "muted-text",

      "Add a monster from your collection.",
    ),
  );

  return card;
}

// ================================
// RENDER TEAM
// ================================

function renderTeam() {
  const container = document.getElementById("teamContainer");

  container.replaceChildren();

  for (let index = 0; index < inventory.maxTeamSize; index++) {
    if (draftTeam[index]) {
      container.append(
        createTeamSlot(
          draftTeam[index],

          index,
        ),
      );
    } else {
      container.append(createEmptySlot(index));
    }
  }

  setText(
    "teamCount",

    `${draftTeam.length} / ${inventory.maxTeamSize}`,
  );

  const changed = hasUnsavedChanges();

  const status = document.getElementById("teamStatus");

  status.classList.toggle(
    "unsaved",

    changed,
  );

  if (inventory.inBattle) {
    status.textContent = "Finish your current battle to edit your team.";
  } else if (savingTeam) {
    status.textContent = "Saving your battle team...";
  } else if (changed) {
    status.textContent = "You have unsaved changes.";
  } else {
    status.textContent = "All changes saved.";
  }

  document.getElementById("saveTeamButton").disabled =
    !changed || !canEditTeam();

  document.getElementById("resetTeamButton").disabled =
    !changed || !canEditTeam();
}

// ================================
// MONSTER COLLECTION CARD
// ================================

function createMonsterCard(monster) {
  const inTeam = draftTeam.includes(monster.id);

  const card = createElement(
    "article",

    `collection-card ${monster.type.toLowerCase()}`,
  );

  if (inTeam) {
    card.classList.add("selected-monster");
  }

  const icon = createElement(
    "div",

    "collection-icon",

    monster.icon,
  );

  const name = createElement(
    "h3",

    "",

    monster.name,
  );

  const description = createElement(
    "p",

    "collection-description",

    monster.description,
  );

  card.append(
    icon,

    name,

    description,
  );

  if (monster.id === inventory.starter) {
    card.append(
      createElement(
        "span",

        "starter-badge",

        "★ Original Starter",
      ),
    );
  }

  const stats = createElement(
    "div",

    "collection-stats",
  );

  stats.append(
    createElement(
      "span",

      "element-badge",

      monster.type,
    ),

    createElement(
      "span",

      "",

      `❤️ ${monster.maxHP} HP`,
    ),

    createElement(
      "span",

      "",

      `⚡ ${monster.speed} Speed`,
    ),
  );

  card.append(stats);

  const moves = createElement(
    "div",

    "collection-moves",
  );

  moves.append(
    createElement(
      "strong",

      "",

      "Moves",
    ),
  );

  monster.moves.forEach((move) => {
    moves.append(
      createElement(
        "span",

        "",

        `${move.name} · ${move.power} Power · ${move.pp} PP`,
      ),
    );
  });

  card.append(moves);

  const button = createButton(
    inTeam ? "✓ On Battle Team" : "Add to Team",

    "primary-button collection-button",

    () => addMonster(monster.id),
  );

  button.disabled = inTeam || !canEditTeam();

  if (inTeam) {
    button.classList.add("on-team-button");
  }

  card.append(button);

  return card;
}

// ================================
// RENDER MONSTER COLLECTION
// ================================

function renderMonsters() {
  const container = document.getElementById("monsterContainer");

  container.replaceChildren();

  inventory.monsters.forEach((monster) => {
    container.append(createMonsterCard(monster));
  });
}

// ================================
// RENDER ITEMS
// ================================

function renderItems() {
  const container = document.getElementById("itemContainer");

  container.replaceChildren();

  inventory.items.forEach((item) => {
    const card = createElement(
      "article",

      "collection-card",
    );

    card.append(
      createElement(
        "div",

        "collection-icon",

        item.icon,
      ),

      createElement(
        "h3",

        "",

        item.name,
      ),

      createElement(
        "p",

        "collection-description",

        item.description,
      ),

      createElement(
        "strong",

        "quantity-badge",

        `Quantity: ${item.quantity}`,
      ),
    );

    const button = createButton(
      "Visit Store",

      "secondary-button collection-button",

      visitStore,
    );

    card.append(button);

    container.append(card);
  });
}

// ================================
// RENDER COSMETICS
// ================================

function renderCosmetics() {
  const container = document.getElementById("cosmeticContainer");

  container.replaceChildren();

  const equipped = inventory.cosmetics.find((cosmetic) => cosmetic.equipped);

  setText(
    "equippedBackgroundName",

    equipped?.name || "Default Arena",
  );

  inventory.cosmetics.forEach((cosmetic) => {
    const card = createElement(
      "article",

      `collection-card cosmetic-card cosmetic-${cosmetic.id}`,
    );

    if (cosmetic.equipped) {
      card.classList.add("equipped-cosmetic");
    }

    const preview = createElement(
      "div",

      `cosmetic-preview preview-${cosmetic.id}`,
    );

    const previewIcon = createElement(
      "span",

      "cosmetic-preview-icon",

      cosmetic.icon,
    );

    const previewName = createElement(
      "span",

      "cosmetic-preview-name",

      cosmetic.name,
    );

    preview.append(
      previewIcon,

      previewName,
    );

    card.append(
      preview,

      createElement(
        "h3",

        "",

        cosmetic.name,
      ),

      createElement(
        "p",

        "collection-description",

        cosmetic.description,
      ),
    );

    const badge = createElement(
      "span",

      cosmetic.equipped ? "equipped-badge" : "owned-badge",

      cosmetic.equipped ? "✓ Currently Equipped" : "✓ Owned",
    );

    card.append(badge);

    const button = createButton(
      cosmetic.equipped ? "Equipped" : "Equip Background",

      "primary-button collection-button cosmetic-equip-button",

      () => equipCosmetic(cosmetic.id),
    );

    button.disabled =
      cosmetic.equipped ||
      inventory.inBattle ||
      savingTeam ||
      equippingBackground;

    if (cosmetic.equipped) {
      button.classList.add("on-team-button");
    }

    if (inventory.inBattle && !cosmetic.equipped) {
      button.textContent = "Finish Battle First";
    }

    card.append(button);

    if (cosmetic.equipped && cosmetic.id !== "default") {
      const unequipButton = createButton(
        "Restore Default",

        "secondary-button collection-button",

        restoreDefaultBackground,
      );

      unequipButton.disabled =
        inventory.inBattle || savingTeam || equippingBackground;

      card.append(unequipButton);
    }

    container.append(card);
  });
}

// ================================
// EQUIP COSMETIC
// ================================

async function equipCosmetic(cosmeticId) {
  if (!inventory || equippingBackground || savingTeam) {
    return;
  }

  if (inventory.inBattle) {
    alert("Finish your current battle before changing your background.");

    return;
  }

  const cosmetic = inventory.cosmetics.find((entry) => entry.id === cosmeticId);

  if (!cosmetic) {
    alert("You do not own this background.");

    return;
  }

  if (cosmetic.equipped) {
    return;
  }

  equippingBackground = true;

  clearMessage();

  renderInventory();

  try {
    const data = await apiRequest(
      "/api/inventory/cosmetics/equip",

      {
        method: "POST",

        body: JSON.stringify({
          cosmeticId,
        }),
      },
    );

    // Preserve unsaved team changes.

    inventory = data.inventory;

    showMessage(
      data.message,

      "success",
    );
  } catch (error) {
    showMessage(
      error.message,

      "error",
    );

    try {
      const data = await apiRequest("/api/inventory");

      inventory = data.inventory;
    } catch (refreshError) {
      console.error(refreshError);
    }
  } finally {
    equippingBackground = false;

    renderInventory();
  }
}

// ================================
// RESTORE DEFAULT BACKGROUND
// ================================

function restoreDefaultBackground() {
  return equipCosmetic("default");
}

// ================================
// CATEGORY NAVIGATION
// ================================

function selectPanel(panelId) {
  const panels = ["teamPanel", "itemsPanel", "cosmeticsPanel"];

  if (!panels.includes(panelId)) {
    return;
  }

  activePanel = panelId;

  panels.forEach((id) => {
    document.getElementById(id).hidden = id !== activePanel;
  });

  document.querySelectorAll(".inventory-tab").forEach((button) => {
    const active = button.dataset.panel === activePanel;

    button.classList.toggle(
      "active",

      active,
    );

    button.setAttribute(
      "aria-pressed",

      String(active),
    );
  });
}

// ================================
// RENDER COMPLETE INVENTORY
// ================================

function renderInventory() {
  renderSummary();

  renderTeam();

  renderMonsters();

  renderItems();

  renderCosmetics();

  selectPanel(activePanel);
}

// ================================
// SAVE TEAM
// ================================

async function saveTeam() {
  if (!canEditTeam() || !hasUnsavedChanges()) {
    return;
  }

  savingTeam = true;

  renderTeam();

  renderMonsters();

  try {
    const data = await apiRequest(
      "/api/inventory/team",

      {
        method: "POST",

        body: JSON.stringify({
          team: [...draftTeam],
        }),
      },
    );

    inventory = data.inventory;

    draftTeam = [...inventory.teamIds];

    showMessage(
      data.message,

      "success",
    );
  } catch (error) {
    showMessage(
      error.message,

      "error",
    );

    // Refresh server state without discarding
    // the player's draft team.

    try {
      const data = await apiRequest("/api/inventory");

      inventory = data.inventory;
    } catch (refreshError) {
      console.error(refreshError);
    }
  } finally {
    savingTeam = false;

    renderInventory();
  }
}

// ================================
// RESET UNSAVED CHANGES
// ================================

function resetTeam() {
  if (!canEditTeam()) {
    return;
  }

  draftTeam = [...inventory.teamIds];

  clearMessage();

  renderTeam();

  renderMonsters();
}

// ================================
// NAVIGATION PROTECTION
// ================================

function confirmNavigation() {
  if (savingTeam || equippingBackground) {
    return false;
  }

  if (!hasUnsavedChanges()) {
    return true;
  }

  return confirm("You have unsaved team changes. Leave without saving?");
}

function visitStore() {
  if (confirmNavigation()) {
    window.location.href = "/store.html";
  }
}

function handleMenu() {
  if (confirmNavigation()) {
    goToMenu();
  }
}

async function handleLogout() {
  if (confirmNavigation()) {
    await logout();
  }
}

// ================================
// LOAD INVENTORY
// ================================

async function initializeInventory() {
  if (loadingInventory || savingTeam || equippingBackground) {
    return;
  }

  loadingInventory = true;

  try {
    const account = await loadAccount();

    if (!account) {
      return;
    }

    const data = await apiRequest("/api/inventory");

    inventory = data.inventory;

    draftTeam = [...inventory.teamIds];

    renderInventory();

    document.getElementById("protectedContent").hidden = false;
  } catch (error) {
    alert(error.message);

    if (getSessionToken()) {
      goToMenu();
    }
  } finally {
    loadingInventory = false;
  }
}

// ================================
// EVENT LISTENERS
// ================================

document.querySelectorAll(".inventory-tab").forEach((button) => {
  button.addEventListener(
    "click",

    () => selectPanel(button.dataset.panel),
  );
});

document.getElementById("saveTeamButton").addEventListener(
  "click",

  saveTeam,
);

document.getElementById("resetTeamButton").addEventListener(
  "click",

  resetTeam,
);

document.getElementById("visitStoreButton").addEventListener(
  "click",

  visitStore,
);

document.getElementById("menuButton").addEventListener(
  "click",

  handleMenu,
);

document.getElementById("logoutButton").addEventListener(
  "click",

  handleLogout,
);

document.getElementById("cosmeticStoreButton").addEventListener(
  "click",

  visitStore,
);

window.addEventListener(
  "pageshow",

  (event) => {
    if (event.persisted) {
      initializeInventory();
    }
  },
);

initializeInventory();
