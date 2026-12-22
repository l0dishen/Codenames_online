const socket = io({
    auth: {
        token: getAccessToken()
    }
});

let gameState = null;

socket.on("connect", () => {
    document.getElementById("connectionStatus")
        .textContent = "Connected";
});

socket.on("disconnect", () => {
    document.getElementById("connectionStatus")
        .textContent = "Disconnected";
    renderBoard();
    renderControls();
});

socket.on("connect_error", error => {
    document.getElementById("connectionStatus")
        .textContent = error.message;
});

socket.on("gameState", state => {
    gameState = state;

    document.getElementById("teamName").textContent =
        `${state.role.toUpperCase()} SPYMASTER`;

    renderBoard();
    renderControls();
    renderTimer();
});

function isMyTurn() {
    return socket.connected &&
        gameState?.status === "playing" &&
        gameState.role === gameState.currentTeam;
}

function canSelectCards() {
    return isMyTurn() &&
        ["selection", "lockin"].includes(gameState.phase);
}

function renderBoard() {
    if (!gameState) return;

    const board = document.getElementById("board");
    board.replaceChildren();

    gameState.board.cards.forEach(card => {
        const element = document.createElement("button");

        element.className = `card ${card.identity}`;
        element.textContent = card.word;

        if (card.revealed) {
            element.classList.add("revealed");
        }

        if (gameState.selectedCards.includes(card.id)) {
            element.classList.add("selected");
        }

        element.disabled = card.revealed || !canSelectCards();
        element.addEventListener("click", () => {
            sendAction("toggleCardSelection", card.id);
        });
        board.appendChild(element);
    });
}

function sendAction(event, data = null) {
    if (!socket.connected) return;

    socket.emit(event, data, response => {
        if (!response.success) {
            alert(response.error);
        }
    });
}

document.getElementById("confirmClue")
    .addEventListener("click", () => {
        const number = Number(
            document.getElementById("clueNumber").value
        );

        sendAction("confirmClueNumber", number);
    });

document.getElementById("confirmSelections")
    .addEventListener("click", () => {
        sendAction("confirmSelections");
    });

function renderControls() {
    if (!gameState) return;

    const state = gameState;

    const preparingClue =
        isMyTurn() && state.phase === "clue";

    const selecting = canSelectCards();

    document.getElementById("clueControls").hidden =
        !preparingClue;

    document.getElementById("selectionControls").hidden =
        !selecting;

    document.getElementById("clueNumber").max =
        state.board.cards.filter(card => !card.revealed).length;

    document.getElementById("selectionCount").textContent =
        `${state.selectedCards.length} / ${state.clueNumber} selected`;

    document.getElementById("confirmSelections").disabled =
        !selecting ||
        state.selectedCards.length !== state.clueNumber;

    const messages = {
        waiting: "Waiting for host",
        clue: isMyTurn()
            ? "Prepare your clue"
            : "Opposing team is preparing a clue",

        selection: isMyTurn()
            ? "Select your team's guesses"
            : "Opposing team is guessing",

        lockin: "Final 10 seconds!",

        finished: `${state.winner?.toUpperCase()} TEAM WINS!`
    };

    document.getElementById("gameStatus").textContent =
        messages[state.phase];
}

function renderTimer() {
    const element = document.getElementById("timer");

    if (!gameState || gameState.timerDeadline === null) {
        element.textContent = "";
        return;
    }

    const remaining = Math.max(0, Math.ceil(
        (gameState.timerDeadline - Date.now()) / 1000
    ));

    const minutes = String(Math.floor(remaining / 60))
        .padStart(2, "0");

    const seconds = String(remaining % 60)
        .padStart(2, "0");

    element.textContent = `${minutes}:${seconds}`;
}

setInterval(renderTimer, 100);