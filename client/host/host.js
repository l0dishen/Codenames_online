const socket = io({
    auth: {
        token: getAccessToken()
    }
});
let lastTunnelUrl = null;
let gameState = null;

socket.on("connect", () => {
    document.getElementById("connectionStatus")
        .textContent = "Connected";
});

socket.on("disconnect", () => {
    document.getElementById("connectionStatus")
        .textContent = "Disconnected";
});

socket.on("connect_error", error => {
    document.getElementById("connectionStatus")
        .textContent = error.message;
});

socket.on("gameState", state => {
    gameState = state;
    renderBoard();
    renderGameInfo();
    renderTimer();
    autoGenerateJoinCodes();
});

function renderBoard() {
    const board = document.getElementById("board");

    board.replaceChildren();

    gameState.board.cards.forEach(card => {
        const element = document.createElement("div");

        element.className = "card";
        element.textContent = card.word;

        if (card.revealed) {
            element.classList.add(card.identity);
        }

        board.appendChild(element);
    });
}

function renderGameInfo() {
    const state = gameState;

    document.getElementById("redScore").textContent =
        state.remainingAgents.red;

    document.getElementById("blueScore").textContent =
        state.remainingAgents.blue;

    const gameStatus = document.getElementById("gameStatus");

    if (state.phase === "clue" || state.phase === "selection") {
        const team = state.currentTeam?.toUpperCase() || "";

        const phaseLabel = state.phase === "clue"
            ? "Preparing clue"
            : "Discussing";

        const teamColor = state.currentTeam === "red"
            ? "#ef4444"
            : "#3b82f6";

        gameStatus.innerHTML =
            `<span style="color: ${teamColor}; font-weight: bold;">${team}</span> — ${phaseLabel}`;
    } else if (state.phase === "lockin") {
        gameStatus.textContent = "Final 10 seconds!";
    } else if (state.phase === "finished") {
        gameStatus.textContent =
            `${state.winner?.toUpperCase()} TEAM WINS!`;
    } else {
        gameStatus.textContent = "Waiting to start";
    }

    document.getElementById("clueNumber").textContent =
        state.clueNumber === null
            ? ""
            : `Agents to find: ${state.clueNumber}`;

    document.getElementById("joinControls").hidden =
        state.status !== "lobby";

    const inLobby = state.status === "lobby";

    for (const id of [
        "gameMode",
        "turnDuration",
        "applySettings",
        "startGame"
    ]) {
        document.getElementById(id).disabled = !inLobby;
    }

    for (const team of ["red", "blue"]) {
        const connected = state.connectedSpymasters[team];

        const element = document.getElementById(
            `${team}Connection`
        );

        element.textContent = connected
            ? "Connected"
            : "Not connected";

        element.style.color = connected
            ? "#4ade80"
            : "#ef4444";
    }

    updateApplySettingsButton();
}

function sendAction(event, data = null) {
    socket.emit(event, data, response => {
        if (!response.success) {
            alert(response.error);
        }
    });
}

document.getElementById("applySettings")
    .addEventListener("click", () => {
        sendAction("configureGame", {
            mode: document.getElementById("gameMode").value,
            turnDuration: Number(
                document.getElementById("turnDuration").value
            )
        });
    });

document.getElementById("startGame")
    .addEventListener("click", () => {
        sendAction("startGame");
    });

document.getElementById("restartGame")
    .addEventListener("click", () => {
        if (confirm("Restart the game?")) {
            sendAction("restartGame");
        }
    });

function renderTimer() {
    const element = document.getElementById("timer");

    if (!gameState || gameState.timerDeadline === null) {
        element.textContent = "";
        element.classList.remove("urgent");
        document.body.classList.remove("timer-warning");
        return;
    }

    const remaining = Math.max(0, Math.ceil(
        (gameState.timerDeadline - Date.now()) / 1000
    ));

    element.classList.toggle("urgent", remaining <= 10);

    document.body.classList.toggle(
        "timer-warning",
        remaining <= 5 && remaining > 0
    );

    const minutes = String(Math.floor(remaining / 60))
        .padStart(2, "0");

    const seconds = String(remaining % 60)
        .padStart(2, "0");

    element.textContent = `${minutes}:${seconds}`;
}

setInterval(renderTimer, 100);

document.getElementById("generateCodes")
    .addEventListener("click", () => {
        const publicUrl = document
            .getElementById("publicUrl").value.trim();

        socket.emit("generateJoinCodes", publicUrl, response => {
            if (!response.success) {
                alert(response.error);
                return;
            }

            document.getElementById("redQR").src =
                response.codes.red;

            document.getElementById("blueQR").src =
                response.codes.blue;

            document.getElementById("joinCodes").hidden = false;
        });
    });

function autoGenerateJoinCodes() {
    const url = gameState?.tunnelUrl;

    if (!url || url === lastTunnelUrl) return;

    document.getElementById("publicUrl").value = url;

    document.getElementById("generateCodes").click();

    lastTunnelUrl = url;
}

function updateApplySettingsButton() {
    const button = document.getElementById("applySettings");

    if (!gameState || gameState.status !== "lobby") {
        button.disabled = true;
        return;
    }

    const selectedMode =
        document.getElementById("gameMode").value;

    const selectedDuration = Number(
        document.getElementById("turnDuration").value
    );

    const settingsChanged =
        selectedMode !== gameState.board.mode ||
        selectedDuration !== gameState.settings.turnDuration;

    button.disabled = !settingsChanged;
}

document.getElementById("gameMode")
    .addEventListener("change", updateApplySettingsButton);

document.getElementById("turnDuration")
    .addEventListener("change", updateApplySettingsButton);
