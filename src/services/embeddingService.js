const natural = require("natural");

const tokenizer = new natural.WordTokenizer();

/*
  Generate simple term-frequency embedding
*/
function generateEmbedding(text) {
  if (!text) return {};

  const tokens = tokenizer.tokenize(text.toLowerCase());

  const vector = {};

  tokens.forEach(token => {
    vector[token] = (vector[token] || 0) + 1;
  });

  return vector;
}

module.exports = generateEmbedding;
