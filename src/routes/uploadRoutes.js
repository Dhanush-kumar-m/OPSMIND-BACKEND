const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const pdfParseModule = require("pdf-parse");
const pdfParse = pdfParseModule.default || pdfParseModule;

const generateEmbedding = require("../services/embeddingService");
const Document = require("../models/Document");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

/* -------------------- MULTER CONFIG -------------------- */

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 }
});

/* -------------------- TEXT CHUNKING -------------------- */

function splitTextIntoChunks(text, chunkSize = 1000) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = start + chunkSize;

    if (end < text.length) {
      end = text.lastIndexOf(" ", end);
      if (end === -1) end = start + chunkSize;
    }

    const chunk = text.slice(start, end).trim();
    if (chunk.length > 0) chunks.push(chunk);

    start = end;
  }

  return chunks;
}

/* -------------------- ADMIN ONLY UPLOAD -------------------- */

router.post(
  "/",
  authMiddleware,
  upload.single("file"),
  async (req, res) => {

    try {
      // 🔐 Role Check
      if (req.user.role !== "admin") {
        return res.status(403).json({
          message: "Access denied. Admins only."
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "No file uploaded ❌"
        });
      }

      const filePath = req.file.path;
      const fileExt = path.extname(req.file.originalname).toLowerCase();

      let text = "";

      if (fileExt === ".pdf") {
        const dataBuffer = fs.readFileSync(filePath);
        const pdfData = await pdfParse(dataBuffer);
        text = pdfData.text;
      } else if (fileExt === ".txt") {
        text = fs.readFileSync(filePath, "utf-8");
      } else {
        return res.status(400).json({
          message: "Only PDF and TXT files allowed ❌"
        });
      }

      if (!text.trim()) {
        return res.status(400).json({
          message: "File has no readable content ❌"
        });
      }

      // Optional: Clear old documents
      await Document.deleteMany({});

      const chunks = splitTextIntoChunks(text, 1000);

      for (let i = 0; i < chunks.length; i++) {
        const embedding = await generateEmbedding(chunks[i]); // 🔥 FIXED await

        await Document.create({
          filename: req.file.originalname,
          pageNumber: i + 1,
          content: chunks[i],
          embedding
        });
      }

      fs.unlinkSync(filePath);

      res.status(200).json({
        message: "File processed successfully ✅",
        chunksStored: chunks.length
      });

    } catch (error) {
      console.error("Upload Error:", error);

      res.status(500).json({
        message: "Error processing file ❌",
        error: error.message
      });
    }
  }
);

module.exports = router;