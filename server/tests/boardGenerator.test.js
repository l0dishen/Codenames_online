const {
    generateBoard,
    getPublicBoard,
    getSpymasterBoard
} = require("../engine/boardGenerator");

const board = generateBoard("classic");

// Simulate revealing a card
board.cards[0].revealed = true;

console.log("PUBLIC BOARD");
console.table(getPublicBoard(board).cards);

console.log("SPYMASTER BOARD");
console.table(getSpymasterBoard(board).cards);