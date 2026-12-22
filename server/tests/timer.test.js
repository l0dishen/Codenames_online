const {
    createGame,
    startGame,
    confirmClueNumber,
    toggleCardSelection,
    processTimer
} = require("../engine/gameEngine");

const game = createGame("classic", 5);

startGame(game);
confirmClueNumber(game, 3);

// Select only one of the three required cards
toggleCardSelection(game, 0);

const interval = setInterval(() => {
    const changed = processTimer(game);

    if (changed) {
        console.log("Phase changed:", game.phase);
    }

    if (game.timerDeadline !== null) {
        const remaining = Math.max(0, Math.ceil(
            (game.timerDeadline - Date.now()) / 1000
        ));

        console.log(game.phase, remaining);
    }

    if (game.turnNumber > 1 || game.status === "finished") {
        console.log("Turn completed.");
        console.log("History:", game.history);
        console.log("Winner:", game.winner);

        clearInterval(interval);
    }
}, 1000);