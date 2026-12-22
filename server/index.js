const QRCode = require("qrcode");
const path = require("path");
const crypto = require("node:crypto");
const {
    createGame,
    startGame,
    confirmClueNumber,
    toggleCardSelection,
    confirmSelections,
    getRemainingAgents,
    processTimer
} = require("./engine/gameEngine");

const {
    getPublicBoard,
    getSpymasterBoard
} = require("./engine/boardGenerator");

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3000;

let game = createGame("classic", 60);
const accessTokens = {
    host: crypto.randomBytes(32).toString("hex"),
    red: crypto.randomBytes(32).toString("hex"),
    blue: crypto.randomBytes(32).toString("hex")
};

let tunnelUrl = null;

process.on("message", message => {
    if (message.type === "tunnelReady") {
        tunnelUrl = message.publicUrl;

        broadcastGameState();
    }
});

function getConnectedSpymasters() {
    const roles = [...io.sockets.sockets.values()]
        .map(socket => socket.data.role);

    return {
        red: roles.includes("red"),
        blue: roles.includes("blue")
    };
}

function getPublicGameState() {
    return {
        board: getPublicBoard(game.board),
        settings: { ...game.settings },
        status: game.status,
        phase: game.phase,
        currentTeam: game.currentTeam,
        turnNumber: game.turnNumber,
        clueNumber: game.clueNumber,
        selectedCards: [...game.selectedCards],
        timerDeadline: game.timerDeadline,
        remainingAgents: getRemainingAgents(game),
        winner: game.winner,
        connectedSpymasters: getConnectedSpymasters(),
        tunnelUrl: tunnelUrl,
    };
}
function getGameStateForRole(role) {
    const state = getPublicGameState();

    if (role === "red" || role === "blue") {
        state.board = getSpymasterBoard(game.board);
    }

    return {
        ...state,
        role
    };
}
function broadcastGameState() {
    for (const socket of io.sockets.sockets.values()) {
        socket.emit(
            "gameState",
            getGameStateForRole(socket.data.role)
        );
    }
}

setInterval(() => {
    if (processTimer(game)) {
        broadcastGameState();
    }
}, 100);

app.get("/", (req, res) => {
    res.send("Codenames server is running!");
});
app.get("/health", (req, res) => {
    res.set("Cache-Control", "no-store");

    res.json({
        application: "codenames",
        status: "ok"
    });
});
io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    const role = Object.keys(accessTokens).find(
        role => accessTokens[role] === token
    );

    if (!role) {
        return next(new Error("Unauthorized"));
    }

    socket.data.role = role;

    next();
});
function requireHost(socket) {
    if (socket.data.role !== "host") {
        throw new Error("Host permission required");
    }
}

function requireActiveSpymaster(socket) {
    if (!["red", "blue"].includes(socket.data.role)) {
        throw new Error("Spymaster permission required");
    }

    if (game.status !== "playing") {
        throw new Error("Game is not active");
    }

    if (socket.data.role !== game.currentTeam) {
        throw new Error("Not your team's turn");
    }
}
function handleAction(socket, event, action) {
    socket.on(event, (data, callback) => {
        try {
            processTimer(game);

            action(data);

            if (typeof callback === "function") {
                callback({ success: true });
            }
        } catch (error) {
            if (typeof callback === "function") {
                callback({
                    success: false,
                    error: error.message
                });
            }
        } finally {
            broadcastGameState();
        }
    });
}

async function generateJoinCodes(publicUrl) {
    const baseUrl = publicUrl.replace(/\/+$/, "");

    const redUrl =
        `${baseUrl}/spymaster/#token=${accessTokens.red}`;

    const blueUrl =
        `${baseUrl}/spymaster/#token=${accessTokens.blue}`;

    return {
        red: await QRCode.toDataURL(redUrl),
        blue: await QRCode.toDataURL(blueUrl)
    };
}

io.on("connection", (socket) => {
    console.log("Device connected:", socket.id);

    socket.on("disconnect", () => {
        console.log("Device disconnected:", socket.id);
        broadcastGameState();
    });
    handleAction(socket, "startGame", () => {
        requireHost(socket);
        startGame(game);
    });

    handleAction(socket, "confirmClueNumber", number => {
        requireActiveSpymaster(socket);
        confirmClueNumber(game, number);
    });

    handleAction(socket, "toggleCardSelection", cardId => {
        requireActiveSpymaster(socket);
        toggleCardSelection(game, cardId);
    });

    handleAction(socket, "confirmSelections", () => {
        requireActiveSpymaster(socket);
        confirmSelections(game);
    });

    handleAction(socket, "configureGame", data => {
        requireHost(socket);

        if (game.status !== "lobby") {
            throw new Error("Cannot change settings during a game");
        }

        const { mode, turnDuration } = data;

        if (!["classic", "adult", "mixed"].includes(mode)) {
            throw new Error("Invalid game mode");
        }

        if (!Number.isInteger(turnDuration) ||
            turnDuration < 0 ||
            turnDuration > 600) {
            throw new Error("Invalid turn duration");
        }

        game = createGame(mode, turnDuration);
    });

    handleAction(socket, "restartGame", () => {
        requireHost(socket);

        game = createGame(
            game.board.mode,
            game.settings.turnDuration
        );
    });

    socket.on("generateJoinCodes", async (publicUrl, callback) => {
        if (typeof callback !== "function") return;

        try {
            requireHost(socket);

            const url = new URL(publicUrl);

            const allowedDomains = [
                ".trycloudflare.com",
                ".ngrok-free.app",
                ".ngrok-free.dev",
                ".ngrok-free.io",
                ".ngrok.app"
            ];

            const validDomain = allowedDomains.some(domain =>
                url.hostname.endsWith(domain)
            );

            if (url.protocol !== "https:" || !validDomain) {
                throw new Error("Invalid tunnel URL");
            }

            const codes = await generateJoinCodes(url.origin);

            callback({
                success: true,
                codes
            });

        } catch (error) {
            callback({
                success: false,
                error: error.message
            });
        }
    });

    socket.emit(
        "gameState",
        getGameStateForRole(socket.data.role)
    );

    broadcastGameState();
});

app.use(express.static(
    path.join(__dirname, "../client")
));

server.listen(PORT, "127.0.0.1", () => {
    const hostUrl =
        `http://127.0.0.1:${PORT}/host/#token=${accessTokens.host}`;

    console.log(`Server running at http://127.0.0.1:${PORT}`);
    console.log("Host:", hostUrl);

    if (process.send) {
        process.send({
            type: "serverReady",
            hostUrl
        });
    }
});
