const assert = require("node:assert/strict");

const {
    createGame,
    startGame,
    confirmClueNumber,
    toggleCardSelection,
    confirmSelections
} = require("../engine/gameEngine");

for (const duration of [0, 60]) {
    const game = createGame("classic", duration);

    startGame(game);
    confirmClueNumber(game, 3);

    const cards = game.board.cards
        .filter(card => card.identity === game.currentTeam)
        .slice(0, 3);

    toggleCardSelection(game, cards[0].id);

    // Incomplete selection must be rejected
    assert.throws(() => confirmSelections(game));

    toggleCardSelection(game, cards[1].id);
    toggleCardSelection(game, cards[2].id);

    confirmSelections(game);

    assert.equal(game.timerDeadline, null);
    assert.equal(game.turnNumber, 2);
    assert.equal(game.phase, "clue");
    assert.ok(cards.every(card => card.revealed));

    console.log(`PASS: Timer ${duration === 0 ? "OFF" : "ON"}`);
}