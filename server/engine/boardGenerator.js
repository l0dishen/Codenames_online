const classicWords = require("../resources/words.json");
const adultWords = require("../resources/words_adult.json");

function getWordBank(mode = "classic") {
    switch (mode) {
        case "classic":
            return [...classicWords];

        case "adult":
            return [...adultWords];

        case "mixed":
            return [...new Set([...classicWords, ...adultWords])];

        default:
            throw new Error("Invalid game mode");
    }
}

function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

function generateWords(mode = "classic") {
    const wordBank = getWordBank(mode);

    if (wordBank.length < 25) {
        throw new Error("Not enough words in the word bank");
    }

    return shuffle(wordBank).slice(0, 25);
}

function generateKeyMap(startingTeam) {
    const redCount = startingTeam === "red" ? 9 : 8;
    const blueCount = startingTeam === "blue" ? 9 : 8;

    const identities = [
        ...Array(redCount).fill("red"),
        ...Array(blueCount).fill("blue"),
        ...Array(7).fill("neutral"),
        "assassin"
    ];

    return shuffle(identities);
}

function generateBoard(mode = "classic") {
    const startingTeam = Math.random() < 0.5 ? "red" : "blue";

    const words = generateWords(mode);
    const identities = generateKeyMap(startingTeam);

    const cards = words.map((word, index) => ({
        id: index,
        word: word,
        identity: identities[index],
        revealed: false
    }));

    return {
        mode,
        startingTeam,
        cards
    };
}

function getPublicBoard(board) {
    return {
        mode: board.mode,
        startingTeam: board.startingTeam,
        cards: board.cards.map(card => ({
            id: card.id,
            word: card.word,
            identity: card.revealed ? card.identity : null,
            revealed: card.revealed
        }))
    };
}

function getSpymasterBoard(board) {
    return {
        mode: board.mode,
        startingTeam: board.startingTeam,
        cards: board.cards.map(card => ({ ...card }))
    };
}


module.exports = {
    generateBoard,
    getPublicBoard,
    getSpymasterBoard
};
