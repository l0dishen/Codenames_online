# Codenames

A browser-based, multiplayer adaptation of Codenames designed for in-person game nights. The game runs on a host computer, while two spymasters use their phones to view the secret board and confirm their teams' guesses. Everyone else plays together using the shared host screen.

## Features

- Randomly generated 5 × 5 board with 25 unique words.
- Classic, Adult (18+) and Mixed word libraries.
- Separate host and spymaster interfaces with real-time synchronization.
- Configurable turn timer: 60, 120 or 180 seconds, or disabled.
- Ten-second final lock-in period and automatic card reveals.
- QR code joining and persistent browser authentication.
- Automatic Cloudflare Tunnel startup with ngrok as a fallback.
- Public connectivity checks before launching the host interface.
- Local development mode without an internet tunnel.

## Getting started

### 1. Prerequisites

- Node.js 18 or newer (a currently supported LTS release is recommended), with npm.
- A modern web browser.
- macOS for the automatic browser launcher as currently implemented.
- Cloudflare Tunnel (`cloudflared`) and/or ngrok for remote phone connections.
- An internet connection for tunnel-based play.

### 2. Install the project dependencies

Clone this repository using:

```bash
https://github.com/l0dishen/Codenames_online
```

Open a terminal in the project root (the directory containing `package.json`).

```bash
npm ci
```

The `node_modules/` directory is intentionally excluded from the repository. `npm ci` restores the dependencies using `package-lock.json`.

If the lockfile is missing, use `npm install` instead. The application uses Express, Socket.IO and QRCode; these should be declared in `package.json`.

### 3. Install the tunnel providers (macOS)

If Homebrew is installed, run:

```bash
brew install cloudflared
brew install ngrok
```

Cloudflare Quick Tunnels do not require an account or a purchased domain. For the ngrok fallback, create an account at [ngrok.com](https://ngrok.com/), obtain your authentication token from the dashboard, and configure it once:

```bash
ngrok config add-authtoken YOUR_NGROK_TOKEN
```

Replace the placeholder with your own token. Never commit your actual token or tunnel configuration files to GitHub.

For local development only, you can skip the tunnel setup entirely.

## Running the game

### Full game mode

From the project root, run:

```bash
npm start
```

The launcher starts the Node.js server, attempts to establish a Cloudflare Quick Tunnel, and verifies that the public URL reaches the game server. If Cloudflare fails or times out, it tries ngrok instead. Once startup succeeds, the host page opens in the default browser and generates the spymaster QR codes automatically.

1. Choose the game mode and timer duration.
2. Click **Apply Settings** if you changed the defaults.
3. Have each spymaster scan their team's QR code with their phone.
4. Check that both spymasters are connected, then click **Start Game**.

The ngrok free plan may display an interstitial page; select **Visit Site** to continue.

Keep the terminal open while playing. Press `Ctrl+C` to stop the launcher, game server and active tunnel.

### Local development mode

To run the server without Cloudflare or ngrok:

```bash
npm run dev
```

Alternatively:

```bash
node server/index.js
```

Open the authenticated host URL printed in the terminal. The local server runs at `http://127.0.0.1:3000`.

This mode is useful for editing and testing the interface without creating new tunnels. Automatic remote QR joining is unavailable without a tunnel. Refresh the browser after client-side changes and restart Node.js after server-side changes.

## How to play

Divide the players into two teams, Red and Blue. Each team chooses one spymaster. Only three devices are needed: the shared host screen and the two spymasters' phones.

The starting team has nine agents, the opposing team has eight, and the board also contains seven neutral cards and one assassin. Only spymasters can see the hidden identities.

1. The active spymaster gives a verbal clue and enters the number of associated words on their phone.
2. The team discusses its guesses while the turn timer runs, if enabled.
3. The spymaster selects the cards chosen by the team and confirms the selection. Exactly the declared number of cards must be selected.
4. All selected cards are revealed simultaneously, and the turn passes to the opposing team unless the game has ended.

If the timer expires, a final ten-second lock-in period begins. If selections are still incomplete at the end of that period, the game randomly fills the missing selections from unrevealed cards and reveals them all. With the timer disabled, players can take as long as needed to confirm their selections.

A team wins when all its agents are revealed. Revealing the assassin causes the active team to lose immediately, even if its final agent is revealed in the same batch. Unlike traditional Codenames, this implementation uses simultaneous reveals and does not allow an extra guess beyond the declared clue number.

## Project structure

```text
Codename/
├── client/
│   ├── host/                 # Shared game board and settings
│   ├── spymaster/            # Mobile spymaster interface
│   └── shared/               # Browser authentication
├── server/
│   ├── engine/               # Board generation and game logic
│   ├── resources/            # Classic and adult word libraries
│   ├── tests/                # Development test scripts
│   └── index.js              # Express and Socket.IO server
├── launcher.js               # Automated server and tunnel startup
├── package.json              # Dependencies and npm scripts
├── package-lock.json         # Locked dependency versions
├── .gitignore
└── README.md
```

## Development tests

Run the existing test scripts individually from the project root:

```bash
node server/tests/boardGenerator.test.js
node server/tests/gameEngine.test.js
node server/tests/timer.test.js
node server/tests/confirmation.test.js
```

These are development scripts for exercising board generation, game state transitions, timing and card confirmation. Some use timed intervals and print their results to the terminal.

## Troubleshooting

| Issue | Solution |
| --- | --- |
| `Cannot find module` | Run `npm ci` from the project root. |
| Cloudflare returns HTTP 429 or times out | Allow the launcher to attempt ngrok. Avoid repeatedly provisioning new Quick Tunnels. |
| ngrok authentication fails | Configure your own ngrok authentication token. |
| Port 3000 is already in use | Stop the previous game server before launching another instance. |
| A spymaster is asked for a token again | Scan the current team's QR code. Tokens change when the server restarts, and browser storage is specific to the tunnel URL. |
| The host browser does not open automatically | Open the authenticated host URL printed in the terminal. |

## Security and limitations

Access tokens are randomly generated at server startup for the host and each spymaster. The server sends role-specific board data so the host does not receive unrevealed card identities. Keep QR codes and authenticated URLs private to the intended players.

The game state is held in memory, so restarting the server resets the game. Tunnel availability is not guaranteed, and automatic fallback is intended for startup rather than seamless mid-game recovery. The launcher currently uses the macOS `open` command for automatic browser opening.

This is a personal project inspired by Codenames, not an official Codenames product.
