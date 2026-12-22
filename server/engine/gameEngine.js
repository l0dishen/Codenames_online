const { generateBoard } = require("./boardGenerator");

function createGame(mode = "classic", turnDuration = 60) {
    return {
        board: generateBoard(mode),

        settings: {
            turnDuration,
            lockInDuration: 10
        },

        status: "lobby",
        phase: "waiting",

        currentTeam: null,
        turnNumber: 1,

        spymasters: {
            red: null,
            blue: null
        },

        clueNumber: null,
        selectedCards: [],

        timerDeadline: null,

        winner: null,
        history: []
    };
}

function startGame(game) {
    if (game.status !== "lobby") {
        throw new Error("Game already started");
    }

    game.status = "playing";
    game.phase = "clue";
    game.currentTeam = game.board.startingTeam;
}

function confirmClueNumber(game, number) {
    if (game.status !== "playing" || game.phase !== "clue") {
        throw new Error("Cannot confirm clue right now");
    }

    const remainingCards = game.board.cards.filter(
        card => !card.revealed
    ).length;

    if (!Number.isInteger(number) || number < 1 || number > remainingCards) {
        throw new Error("Invalid clue number");
    }

    game.clueNumber = number;
    game.selectedCards = [];
    game.phase = "selection";

    game.timerDeadline = game.settings.turnDuration > 0
        ? Date.now() + game.settings.turnDuration * 1000
        : null;
}

function nextTurn(game) {
    if (game.status !== "playing") {
        throw new Error("Game is not active");
    }

    game.currentTeam = game.currentTeam === "red"
        ? "blue"
        : "red";

    game.turnNumber++;
    game.phase = "clue";
    game.clueNumber = null;
    game.selectedCards = [];
    game.timerDeadline = null;
}

function toggleCardSelection(game, cardId) {

    processTimer(game);

    if (game.phase === "clue" || game.status === "finished") {
        throw new Error("Selection period has ended");
    }

    if (game.status !== "playing" ||
        !["selection", "lockin"].includes(game.phase)) {
        throw new Error("Card selection is not allowed");
    }

    const card = game.board.cards.find(card => card.id === cardId);

    if (!card || card.revealed) {
        throw new Error("Invalid card");
    }

    const index = game.selectedCards.indexOf(cardId);

    // Deselect an already selected card
    if (index !== -1) {
        game.selectedCards.splice(index, 1);
        return;
    }

    // Prevent selecting too many cards
    if (game.selectedCards.length >= game.clueNumber) {
        throw new Error("Selection limit reached");
    }

    game.selectedCards.push(cardId);
}

function startLockIn(game) {
    if (game.status !== "playing" ||
        game.phase !== "selection" ||
        game.timerDeadline === null ||
        Date.now() < game.timerDeadline) {
        throw new Error("Cannot start lock-in period");
    }

    game.phase = "lockin";
    game.timerDeadline += game.settings.lockInDuration * 1000;
}

function fillMissingSelections(game) {
    const availableCards = game.board.cards.filter(card =>
        !card.revealed &&
        !game.selectedCards.includes(card.id)
    );

    while (game.selectedCards.length < game.clueNumber) {
        const index = Math.floor(
            Math.random() * availableCards.length
        );

        const [card] = availableCards.splice(index, 1);

        game.selectedCards.push(card.id);
    }
}

function getRemainingAgents(game) {
    return {
        red: game.board.cards.filter(card =>
            card.identity === "red" && !card.revealed
        ).length,

        blue: game.board.cards.filter(card =>
            card.identity === "blue" && !card.revealed
        ).length
    };
}

function finishGame(game, winner) {
    game.status = "finished";
    game.phase = "finished";
    game.winner = winner;
    game.timerDeadline = null;
}

function revealSelectedCards(game) {
    if (game.status !== "playing" ||
        !["selection", "lockin"].includes(game.phase)) {
        throw new Error("Cannot reveal cards right now");
    }

    if (game.selectedCards.length !== game.clueNumber) {
        throw new Error("Incomplete card selection");
    }

    const activeTeam = game.currentTeam;
    const opposingTeam = activeTeam === "red" ? "blue" : "red";

    const revealedCards = game.selectedCards.map(id =>
        game.board.cards.find(card => card.id === id)
    );

    // Reveal all selected cards
    revealedCards.forEach(card => {
        card.revealed = true;
    });

    game.timerDeadline = null;

    // Record the turn
    game.history.push({
        turnNumber: game.turnNumber,
        team: activeTeam,
        clueNumber: game.clueNumber,
        cards: revealedCards.map(card => ({ ...card }))
    });

    const remaining = getRemainingAgents(game);

    // Assassin takes priority
    if (revealedCards.some(card => card.identity === "assassin")) {
        finishGame(game, opposingTeam);
    } else if (remaining[activeTeam] === 0) {
        finishGame(game, activeTeam);
    } else if (remaining[opposingTeam] === 0) {
        finishGame(game, opposingTeam);
    } else {
        nextTurn(game);
    }
}

function processTimer(game) {
    if (game.status !== "playing" ||
        game.timerDeadline === null) {
        return false;
    }

    let changed = false;

    if (game.phase === "selection" &&
        Date.now() >= game.timerDeadline) {
        startLockIn(game);
        changed = true;
    }

    if (game.phase === "lockin" &&
        Date.now() >= game.timerDeadline) {
        fillMissingSelections(game);
        revealSelectedCards(game);
        changed = true;
    }

    return changed;
}

function confirmSelections(game) {
    processTimer(game);

    if (game.status !== "playing" ||
        !["selection", "lockin"].includes(game.phase)) {
        throw new Error("Cannot confirm selections right now");
    }

    if (game.selectedCards.length !== game.clueNumber) {
        throw new Error("Incomplete card selection");
    }

    revealSelectedCards(game);
}

module.exports = {
    createGame,
    startGame,
    confirmClueNumber,
    nextTurn,
    toggleCardSelection,
    startLockIn,
    fillMissingSelections,
    getRemainingAgents,
    revealSelectedCards,
    processTimer,
    confirmSelections
};