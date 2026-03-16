const multer = require("multer");
const path = require("path");
const crypto = require("crypto");

// ── Disk storage — files saved to /uploads with unique names ─────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "..", "..", "uploads"));
  },
  filename: (req, file, cb) => {
    const uniqueName = `${crypto.randomUUID()}.pdf`;
    cb(null, uniqueName);
  },
});

// ── File filter — only accept PDF files ──────────────────────────────
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ["application/pdf"];

  if (!allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      new Error("INVALID_FILE_TYPE: Only PDF files are allowed"),
      false,
    );
  }

  const ext = path.extname(file.originalname).toLowerCase();
  if (ext !== ".pdf") {
    return cb(
      new Error("INVALID_FILE_EXTENSION: File must have .pdf extension"),
      false,
    );
  }

  cb(null, true);
};

// ── Multer instance with limits ──────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max
    files: 1, // Only one file per request
  },
});

module.exports = { upload };
