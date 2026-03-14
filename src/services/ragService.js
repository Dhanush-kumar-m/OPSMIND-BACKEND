const axios = require("axios");
const Document = require("../models/Document");
const generateEmbedding = require("./embeddingService");

/* ---------------- COSINE SIMILARITY ---------------- */

function cosineSimilarity(vecA, vecB) {
  const allKeys = new Set([
    ...Object.keys(vecA),
    ...Object.keys(vecB),
  ]);

  let dot = 0;
  let magA = 0;
  let magB = 0;

  allKeys.forEach(key => {
    const a = vecA[key] || 0;
    const b = vecB[key] || 0;

    dot += a * b;
    magA += a * a;
    magB += b * b;
  });

  return dot / (Math.sqrt(magA) * Math.sqrt(magB) + 1e-10);
}

/* ---------------- MAIN RAG FUNCTION ---------------- */

async function askQuestion(question) {

  if (!question) {
    return "Question is required.";
  }

  const questionEmbedding = generateEmbedding(question);

  const documents = await Document.find();

  if (!documents.length) {
    return "No documents uploaded yet.";
  }

  const rankedDocs = documents
    .map(doc => ({
      content: doc.content,
      score: cosineSimilarity(questionEmbedding, doc.embedding),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const context = rankedDocs.map(d => d.content).join("\n");

  const prompt = `
You are an AI assistant.

Answer the question using only the provided context.

Context:
${context}

Question:
${question}

Answer clearly:
`;

  try {

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [
          {
            parts: [{ text: prompt }]
          }
        ]
      },
      {
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    return response.data.candidates[0].content.parts[0].text;

  } catch (error) {
    console.error("Gemini API Error:", error.response?.data || error.message);
    return "AI generation failed. Please check API key.";
  }
}

module.exports = askQuestion;
