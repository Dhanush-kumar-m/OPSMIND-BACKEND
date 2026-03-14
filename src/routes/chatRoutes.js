const express = require("express");
const askQuestion = require("../services/ragService");
const ChatHistory = require("../models/ChatHistory");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", authMiddleware, async (req, res) => {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({
        message: "Question is required ❌",
      });
    }

    const answer = await askQuestion(question);

    await ChatHistory.create({
      question,
      answer,
    });

    res.json({
      answer,
    });

  } catch (error) {
    console.error("Chat Error:", error);

    res.status(500).json({
      message: "Error generating response ❌",
      error: error.message,
    });
  }
});

module.exports = router;
