const {
    createGame,
    startGame,
    confirmClueNumber,
    toggleCardSelection,
    getRemainingAgents,
    revealSelectedCards
} = require("../engine/gameEngine");

const game = createGame("classic", 60);

startGame(game);
confirmClueNumber(game, 3);

const friendlyCards = game.board.cards
    .filter(card => card.identity === game.currentTeam)
    .slice(0, 3);

console.log("Starting team:", game.currentTeam);
console.log("Before:", getRemainingAgents(game));

friendlyCards.forEach(card => {
    toggleCardSelection(game, card.id);
});

revealSelectedCards(game);

console.log("After:", getRemainingAgents(game));
console.log("Current team:", game.currentTeam);
console.log("Turn:", game.turnNumber);
console.log("Phase:", game.phase);
console.log("Deadline:", game.timerDeadline);
console.log("History:", game.history);