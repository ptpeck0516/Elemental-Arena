# Elemental Arena

**Author:** Payton Peckenpaugh
**Course:** CS316
**Project:** Final Project
**University:** University of Kentucky

## Project Overview

Elemental Arena is an interactive online monster-battling game
inspired by turn-based elemental combat games.

Players create an account, select a starter monster, battle
computer-controlled opponents or other players, earn currency,
purchase monsters and items, and customize their battle experience.

Player progress is saved using server-side JSON files.

## Features

- Account registration and authentication
- Secure password hashing
- Remember username functionality
- Persistent player accounts
- Single-player battles
- Three computer difficulty levels
- Live multiplayer battles
- Private multiplayer room codes
- Turn-based elemental combat
- Custom monster artwork
- Combat animations
- Global leaderboard
- Player statistics
- Currency and reward system
- In-game store
- Monster and item inventory
- Customizable battle teams
- Unlockable arena backgrounds
- Responsive user interface

## Technologies Used

- HTML
- CSS
- JavaScript
- JSON
- Node.js
- Express
- Git
- GitHub

## Installation

Node.js and npm must be installed.

Install the project dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

Open the application in a web browser:

http://localhost:3000

## Gameplay

### Getting Started

1. Create an account.
2. Select one of the three starter monsters.
3. Enter the main menu.
4. Start a computer battle or join a multiplayer room.
5. Earn coins by winning battles.
6. Purchase additional monsters, items, and arena backgrounds.

### Starter Monsters

| Monster | Element | HP | Speed |
|---|---|---:|---:|
| Emberfang | Fire | 100 | 65 |
| Aquafin | Water | 110 | 50 |
| Thornling | Grass | 120 | 40 |

### Elemental Advantages

| Attacking Element | Strong Against | Weak Against |
|---|---|---|
| Fire | Grass | Water |
| Water | Fire | Grass |
| Grass | Water | Fire |

Super-effective attacks deal twice their normal damage.

Resisted attacks deal half their normal damage.

Normal-type attacks deal neutral damage.

### Battle Rules

- Players may use teams containing one to three monsters.
- Each monster has four moves with limited power points (PP).
- Players may attack, switch monsters, or use an item each turn.
- Monster speed determines attack order.
- Monsters faint when their HP reaches zero.
- A battle ends when all monsters on one team have fainted.
- Winning a battle awards 100 coins.
- Losing a battle awards no coins.
- HP and PP are restored for new battles.

### Computer Battles

Three difficulty levels are available:

- Easy: Uses randomized valid actions.
- Normal: Uses a combination of strategic and randomized actions.
- Hard: Evaluates damage, elemental advantages, healing,
  and switching opportunities.

### Multiplayer Battles

1. Select Multiplayer Battle from the main menu.
2. Create a private room or enter an existing room code.
3. Share the room code with another player.
4. The host starts the battle when both players have joined.
5. Both players select their actions before each turn resolves.

Intentional forfeits award the opposing player a victory.

Unexpected connection losses end the battle without awarding
wins, losses, or currency.

## Store and Inventory

Players can spend earned currency on additional monsters,
healing items, and cosmetic arena backgrounds.

### Healing Items

| Item | Effect | Price |
|---|---|---:|
| Potion | Restores up to 30 HP | 50 coins |
| Super Potion | Restores up to 60 HP | 100 coins |

### Purchasable Monsters

| Monster | Element | Price |
|---|---|---:|
| Cinderclaw | Fire | 300 coins |
| Infernodon | Fire | 500 coins |
| Tidefang | Water | 300 coins |
| Abysshell | Water | 500 coins |
| Vinefang | Grass | 300 coins |
| Oakguard | Grass | 500 coins |

### Arena Backgrounds

| Background | Price |
|---|---:|
| Default Arena | Free |
| Volcanic Arena | 200 coins |
| Ocean Arena | 200 coins |
| Forest Arena | 200 coins |

Players can manage their battle teams and equip purchased
arena backgrounds through the inventory page.

## Application Pages

| Page | Purpose |
|---|---|
| Login | Authenticate existing players |
| Registration | Create accounts and select starters |
| Main Menu | Access game features |
| Battle | Play computer and multiplayer battles |
| Lobby | Create and join multiplayer rooms |
| Leaderboard | View player rankings |
| Account | View player information and statistics |
| Inventory | Manage monsters, teams, items, and cosmetics |
| Store | Purchase monsters, items, and cosmetics |

## Project Structure

```text
Elemental-Arena/
├── backend/
│   ├── accounts.js
│   ├── authentication.js
│   ├── battleEngine.js
│   ├── battleManager.js
│   ├── computerAI.js
│   ├── cosmetics.js
│   ├── inventory.js
│   ├── multiplayer.js
│   ├── storage.js
│   ├── store.js
│   └── Automated test files
├── data/
│   ├── accounts/
│   ├── accounts.json
│   ├── cosmetics.json
│   ├── items.json
│   └── monsters.json
├── public/
│   ├── css/
│   ├── images/
│   ├── js/
│   └── HTML pages
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
└── server.js
```

## Account Persistence

Player accounts are stored in individual JSON files on the server.

Saved information includes:

- Starter monster
- Currency
- Wins and losses
- Computer battle statistics
- Multiplayer battle statistics
- Owned monsters
- Active battle team
- Item inventory
- Owned cosmetics
- Equipped arena background
- Battle history

Passwords are stored as salted hashes rather than plaintext.

Private account files are excluded from the Git repository.
Required account storage files and directories are initialized
automatically when the server starts.

## Automated Testing

Run the complete automated test suite:

```bash
npm test
```

### Final Test Results

| Test Suite | Passed | Failed |
|---|---:|---:|
| Battle Engine | 38 | 0 |
| Computer AI | 20 | 0 |
| Persistence | 26 | 0 |
| Multiplayer | 26 | 0 |
| PvP | 35 | 0 |
| Disconnect Handling | 30 | 0 |
| Store | 36 | 0 |
| Inventory | 40 | 0 |
| Cosmetics | 34 | 0 |
| Artwork | 45 | 0 |
| **Total** | **330** | **0** |

The application was also manually tested through web browsers
to verify navigation, authentication, gameplay, multiplayer,
purchases, inventory management, and visual behavior.

## Deployment

Hosting platform: Render

Live application URL: https://elemental-arena-lgbi.onrender.com/

## Known Limitations

- Active battles and authentication sessions are stored in
  server memory and do not survive server restarts.
- Multiplayer requires both players to maintain a connection
  to the server.
- Persistent account storage depends on the hosting
  environment's filesystem configuration.
- The application is designed to run on a single server instance.
- The application is hosted on Render's free tier.
  Account data may be lost when the hosting instance
  restarts or is redeployed because its filesystem
  is ephemeral.

## Author

Payton Peckenpaugh

University of Kentucky

CS316 Final Project
