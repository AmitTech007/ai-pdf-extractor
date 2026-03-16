const express = require("express");
const fs = require("fs");
const router = express.Router();

const { upload } = require("../middleware/uploadMiddleware");
const { extractTextFromPdf } = require("../services/pdfService");
const { analyzeWithOllama } = require("../services/ollamaService");
const { truncateText } = require("../services/textChunker");

/**
 * POST /api/process-pdf
 *
 * Accepts a PDF file upload, extracts text, and returns AI analysis.
 * The file is deleted from disk after processing.
 */
router.post("/process-pdf", upload.single("pdf"), async (req, res, next) => {
  const uploadedFilePath = req.file?.path;

  try {
    // Guard: file must be present
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error:
          'No file uploaded. Please attach a PDF file with field name "pdf".',
      });
    }

    // Step 1 — Extract text from uploaded PDF
    const { text, pageCount, metadata } =
      await extractTextFromPdf(uploadedFilePath);

    // Step 2 — Truncate if the document is very large (>15,000 chars)
    const processableText = truncateText(text, 15000);

    // Step 3 — Send to Ollama for AI analysis
    const aiResult = await analyzeWithOllama(processableText);

    // Step 4 — Create a sample text preview (first 500 characters)
    const sampleText =
      text.length > 500 ? text.substring(0, 500) + "..." : text;

    // Step 5 — Return structured response
    return res.status(200).json({
      success: true,
      data: {
        ...aiResult,
        sampleText, // Add sample text for display
        documentMetadata: {
          pageCount,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          ...metadata,
        },
      },
    });
  } catch (error) {
    // Pass error to global error handler
    next(error);
  } finally {
    // Always clean up: delete uploaded file from disk
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      fs.unlink(uploadedFilePath, (err) => {
        if (err) console.error("Failed to delete uploaded file:", err.message);
      });
    }
  }
});

module.exports = router;
