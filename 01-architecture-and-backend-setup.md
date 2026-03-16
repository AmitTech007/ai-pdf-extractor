# Part 1 — System Architecture & Node.js Backend Setup

> **Implementation Order:** Complete this file first before moving to Part 2 (AI Integration) and Part 3 (React Frontend).

---

## Table of Contents
1. [Full System Architecture](#1-full-system-architecture)
2. [Technology Stack](#2-technology-stack)
3. [Project Folder Structure](#3-project-folder-structure)
4. [Backend Prerequisites & Installation](#4-backend-prerequisites--installation)
5. [Express Server Setup](#5-express-server-setup)
6. [File Upload with Multer](#6-file-upload-with-multer)
7. [PDF Text Extraction](#7-pdf-text-extraction)
8. [Main API Route — `/api/process-pdf`](#8-main-api-route--apiprocess-pdf)
9. [Error Handling Middleware](#9-error-handling-middleware)
10. [Environment Configuration](#10-environment-configuration)
11. [Security Best Practices](#11-security-best-practices)
12. [Testing the Backend](#12-testing-the-backend)

---

## 1. Full System Architecture

### Architecture Flow (Text Diagram)

```
┌─────────────────────────────────────────────────────────────────────┐
│                        REACT FRONTEND (Port 3000)                   │
│                                                                     │
│   [PDF File Input] → [Validate] → [FormData] → [Axios POST]         │
│          ↑                                              ↓           │
│   [Display Results]  ←─────────────────  [JSON Response]           │
└─────────────────────────────────────────────────────────────────────┘
                              │  HTTP POST /api/process-pdf
                              │  Content-Type: multipart/form-data
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      NODE.JS BACKEND (Port 5000)                    │
│                                                                     │
│  [Express Router]                                                   │
│       ↓                                                             │
│  [Multer Middleware] → Validate MIME + Size → Store in /uploads     │
│       ↓                                                             │
│  [pdf-parse Service] → Extract raw text from PDF buffer             │
│       ↓                                                             │
│  [Text Chunker]      → Split large text into manageable chunks      │
│       ↓                                                             │
│  [Ollama Service]    → Build structured prompt → POST to Ollama     │
│       ↓                                                             │
│  [Response Builder]  → Parse AI JSON → Return to client             │
└─────────────────────────────────────────────────────────────────────┘
                              │  HTTP POST /api/chat
                              │  { model, messages, format: "json" }
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    OLLAMA SERVER (Port 11434)                       │
│                                                                     │
│   [LLM Model: llama3.1 / mistral / phi3]                           │
│   Input:  Structured prompt + extracted PDF text                    │
│   Output: { summary, keyInsights, entities, metadata }              │
└─────────────────────────────────────────────────────────────────────┘
```

### Data Flow — Step by Step

| Step | Component | Action |
|------|-----------|--------|
| 1 | React | User selects PDF → validates file type and size → creates `FormData` |
| 2 | React → Express | POST `/api/process-pdf` with `multipart/form-data` |
| 3 | Multer | Validates file, stores to `/uploads` with unique name |
| 4 | pdf-parse | Reads file buffer → extracts plain text from all pages |
| 5 | Text Chunker | If text > 12,000 chars, split into chunks (handles large PDFs) |
| 6 | Ollama Service | Sends structured prompt to Ollama's local REST API |
| 7 | Ollama | LLM processes text → returns structured JSON response |
| 8 | Response Builder | Parses and validates AI output → sends to React |
| 9 | React | Displays summary, key insights, and entities to user |

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React 18 + Vite | UI, file upload, display results |
| Backend | Node.js 20+ + Express 5 | API server, file handling |
| File Upload | Multer 2.x | Multipart form-data handling |
| PDF Parsing | pdf-parse 2.x | Text extraction from PDF |
| AI Runtime | Ollama | Local LLM inference server |
| AI SDK | ollama-js | Official Ollama JavaScript client |
| AI Model | llama3.1 / mistral | Language model for summarization |
| Styling | Tailwind CSS | Frontend styling |

---

## 3. Project Folder Structure

```
pdf-ai-processor/
├── backend/                          ← Node.js Express API
│   ├── src/
│   │   ├── config/
│   │   │   └── index.js              ← Environment + config values
│   │   ├── middleware/
│   │   │   ├── errorHandler.js       ← Global error handler
│   │   │   ├── uploadMiddleware.js   ← Multer config
│   │   │   └── validatePdf.js        ← File validation
│   │   ├── routes/
│   │   │   └── pdfRoutes.js          ← /api/process-pdf route
│   │   ├── services/
│   │   │   ├── pdfService.js         ← pdf-parse text extraction
│   │   │   ├── ollamaService.js      ← Ollama API calls
│   │   │   └── textChunker.js        ← Large PDF chunking
│   │   └── app.js                    ← Express app setup
│   ├── uploads/                      ← Temporary PDF storage (git-ignored)
│   ├── .env                          ← Environment variables
│   ├── .env.example                  ← Example env file
│   ├── .gitignore
│   └── package.json
│
├── frontend/                         ← React Vite app
│   ├── src/
│   │   ├── components/
│   │   │   ├── PdfUploader.jsx       ← File drop zone + upload button
│   │   │   ├── ResultsPanel.jsx      ← Display AI results
│   │   │   ├── ProgressBar.jsx       ← Upload progress
│   │   │   └── ErrorAlert.jsx        ← Error display
│   │   ├── hooks/
│   │   │   └── usePdfProcessor.js    ← Custom hook for upload + state
│   │   ├── services/
│   │   │   └── apiService.js         ← Axios API calls
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env                          ← VITE_API_URL config
│   └── package.json
│
└── README.md
```

---

## 4. Backend Prerequisites & Installation

### Step 1 — Initialize the backend project

```bash
mkdir pdf-ai-processor && cd pdf-ai-processor
mkdir backend && cd backend
npm init -y
```

### Step 2 — Install all dependencies

```bash
# Core server
npm install express cors dotenv helmet morgan

# File upload
npm install multer

# PDF parsing
npm install pdf-parse

# Ollama AI client
npm install ollama

# File system utilities
npm install uuid
```

### Step 3 — Install dev dependencies

```bash
npm install --save-dev nodemon
```

### Step 4 — Update `package.json` scripts

```json
{
  "name": "pdf-ai-backend",
  "version": "1.0.0",
  "type": "commonjs",
  "scripts": {
    "start": "node src/app.js",
    "dev": "nodemon src/app.js"
  }
}
```

---

## 5. Express Server Setup

### `backend/src/app.js`

```javascript
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const { config } = require('./config');
const pdfRoutes = require('./routes/pdfRoutes');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

// ── Security headers ────────────────────────────────────────────────
app.use(helmet());

// ── CORS — allow only your React dev server ─────────────────────────
app.use(cors({
  origin: config.CORS_ORIGIN,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
}));

// ── Request logging ─────────────────────────────────────────────────
app.use(morgan('dev'));

// ── JSON body parsing (for non-file routes) ─────────────────────────
app.use(express.json({ limit: '1mb' }));

// ── Ensure uploads directory exists ─────────────────────────────────
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// ── Routes ───────────────────────────────────────────────────────────
app.use('/api', pdfRoutes);

// ── Health check ─────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Global error handler (must be last) ──────────────────────────────
app.use(errorHandler);

// ── Start server ─────────────────────────────────────────────────────
app.listen(config.PORT, () => {
  console.log(`Backend running on http://localhost:${config.PORT}`);
});

module.exports = app;
```

---

## 6. File Upload with Multer

### `backend/src/middleware/uploadMiddleware.js`

```javascript
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// ── Disk storage — files saved to /uploads with unique names ─────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    // Use UUID to prevent filename enumeration attacks
    const uniqueName = `${uuidv4()}.pdf`;
    cb(null, uniqueName);
  },
});

// ── File filter — only accept PDF files ──────────────────────────────
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['application/pdf'];

  if (!allowedMimeTypes.includes(file.mimetype)) {
    return cb(new Error('INVALID_FILE_TYPE: Only PDF files are allowed'), false);
  }

  // Also check file extension as a secondary guard
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext !== '.pdf') {
    return cb(new Error('INVALID_FILE_EXTENSION: File must have .pdf extension'), false);
  }

  cb(null, true);
};

// ── Multer instance with limits ──────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024,   // 25 MB max
    files: 1,                      // Only one file per request
  },
});

module.exports = { upload };
```

---

## 7. PDF Text Extraction

### `backend/src/services/pdfService.js`

```javascript
const { PDFParse } = require('pdf-parse');
const fs = require('fs');
const path = require('path');

/**
 * Extracts plain text from a PDF file on disk.
 * Returns the text content and basic metadata.
 *
 * @param {string} filePath - Absolute path to the uploaded PDF
 * @returns {{ text: string, pageCount: number, info: object }}
 */
async function extractTextFromPdf(filePath) {
  const absolutePath = path.resolve(filePath);

  // Verify file exists before parsing
  if (!fs.existsSync(absolutePath)) {
    throw new Error('PDF_NOT_FOUND: File does not exist at the given path');
  }

  const parser = new PDFParse({ url: `file://${absolutePath}` });

  try {
    const info = await parser.getInfo({ parsePageInfo: true });
    const textResult = await parser.getText();

    const text = textResult.text.trim();

    if (!text || text.length < 10) {
      throw new Error('PDF_EMPTY: Could not extract readable text. The PDF may be scanned/image-based.');
    }

    return {
      text,
      pageCount: info.total || 0,
      metadata: {
        title: info.info?.Title || null,
        author: info.info?.Author || null,
        subject: info.info?.Subject || null,
      },
    };
  } finally {
    // Always release resources
    await parser.destroy();
  }
}

module.exports = { extractTextFromPdf };
```

### `backend/src/services/textChunker.js`

```javascript
/**
 * Splits a large text string into overlapping chunks.
 * This prevents exceeding Ollama's context window on large PDFs.
 *
 * @param {string} text           - Full extracted PDF text
 * @param {number} maxChunkSize   - Max characters per chunk (default: 12000)
 * @param {number} overlapSize    - Characters to overlap between chunks (default: 500)
 * @returns {string[]}            - Array of text chunks
 */
function splitTextIntoChunks(text, maxChunkSize = 12000, overlapSize = 500) {
  if (text.length <= maxChunkSize) {
    return [text];
  }

  const chunks = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + maxChunkSize, text.length);
    chunks.push(text.slice(start, end));

    // Move forward but overlap to preserve context across boundaries
    start = end - overlapSize;

    if (end === text.length) break;
  }

  return chunks;
}

/**
 * For very large documents, only use the first N characters.
 * This is a fast fallback when chunking isn't needed.
 *
 * @param {string} text     - Full text
 * @param {number} maxChars - Max characters to send to LLM
 * @returns {string}
 */
function truncateText(text, maxChars = 15000) {
  if (text.length <= maxChars) return text;

  const truncated = text.slice(0, maxChars);
  return truncated + '\n\n[... Document truncated due to length. Remaining content omitted ...]';
}

module.exports = { splitTextIntoChunks, truncateText };
```

---

## 8. Main API Route — `/api/process-pdf`

### `backend/src/routes/pdfRoutes.js`

```javascript
const express = require('express');
const fs = require('fs');
const router = express.Router();

const { upload } = require('../middleware/uploadMiddleware');
const { extractTextFromPdf } = require('../services/pdfService');
const { analyzeWithOllama } = require('../services/ollamaService');
const { truncateText } = require('../services/textChunker');

/**
 * POST /api/process-pdf
 *
 * Accepts a PDF file upload, extracts text, and returns AI analysis.
 * The file is deleted from disk after processing.
 */
router.post(
  '/process-pdf',
  upload.single('pdf'),
  async (req, res, next) => {
    const uploadedFilePath = req.file?.path;

    try {
      // Guard: file must be present
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file uploaded. Please attach a PDF file with field name "pdf".',
        });
      }

      // Step 1 — Extract text from uploaded PDF
      const { text, pageCount, metadata } = await extractTextFromPdf(uploadedFilePath);

      // Step 2 — Truncate if the document is very large (>15,000 chars)
      const processableText = truncateText(text, 15000);

      // Step 3 — Send to Ollama for AI analysis
      const aiResult = await analyzeWithOllama(processableText);

      // Step 4 — Return structured response
      return res.status(200).json({
        success: true,
        data: {
          ...aiResult,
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
          if (err) console.error('Failed to delete uploaded file:', err.message);
        });
      }
    }
  }
);

module.exports = router;
```

---

## 9. Error Handling Middleware

### `backend/src/middleware/errorHandler.js`

```javascript
const multer = require('multer');

/**
 * Global Express error handler.
 * Catches errors from routes and middleware and sends structured responses.
 */
function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err.message);

  // Handle Multer-specific errors (file size, file type, etc.)
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        error: 'File too large. Maximum allowed size is 25MB.',
      });
    }
    return res.status(400).json({
      success: false,
      error: `Upload error: ${err.message}`,
    });
  }

  // Handle custom validation errors
  if (err.message?.startsWith('INVALID_FILE_TYPE') ||
      err.message?.startsWith('INVALID_FILE_EXTENSION')) {
    return res.status(415).json({
      success: false,
      error: 'Invalid file type. Only PDF files are accepted.',
    });
  }

  if (err.message?.startsWith('PDF_EMPTY')) {
    return res.status(422).json({
      success: false,
      error: 'Could not extract text from this PDF. It may be a scanned image-based document.',
    });
  }

  if (err.message?.startsWith('OLLAMA_')) {
    return res.status(503).json({
      success: false,
      error: 'AI service is unavailable. Please ensure Ollama is running.',
    });
  }

  // Generic fallback
  return res.status(500).json({
    success: false,
    error: 'An unexpected error occurred. Please try again.',
  });
}

module.exports = { errorHandler };
```

---

## 10. Environment Configuration

### `backend/src/config/index.js`

```javascript
require('dotenv').config();

const config = {
  PORT:         process.env.PORT         || 5000,
  CORS_ORIGIN:  process.env.CORS_ORIGIN  || 'http://localhost:3000',
  OLLAMA_HOST:  process.env.OLLAMA_HOST  || 'http://127.0.0.1:11434',
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'llama3.1',
  MAX_FILE_SIZE_MB: parseInt(process.env.MAX_FILE_SIZE_MB || '25', 10),
};

module.exports = { config };
```

### `backend/.env`

```env
PORT=5000
CORS_ORIGIN=http://localhost:3000
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.1
MAX_FILE_SIZE_MB=25
```

### `backend/.env.example`

```env
PORT=5000
CORS_ORIGIN=http://localhost:3000
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.1
MAX_FILE_SIZE_MB=25
```

### `backend/.gitignore`

```
node_modules/
uploads/
.env
*.log
```

---

## 11. Security Best Practices

| Risk | Mitigation Applied |
|------|--------------------|
| Unrestricted file upload | Multer validates MIME type AND file extension |
| Large file DoS | 25 MB file size limit enforced by Multer |
| Path traversal | Multer uses UUID filenames; no user-controlled paths |
| Info disclosure | Generic error messages returned to client |
| CORS abuse | Whitelist only the React dev/prod origin |
| XSS via headers | `helmet` sets secure HTTP headers |
| File retention | Files deleted from disk immediately after processing |
| Prompt injection | Text is sent inside a structured prompt, not executed |

---

## 12. Testing the Backend

### Start the backend

```bash
cd backend
npm run dev
```

### Test with curl

```bash
# Health check
curl http://localhost:5000/health

# Upload a PDF (replace test.pdf with a real PDF file)
curl -X POST http://localhost:5000/api/process-pdf \
  -F "pdf=@./test.pdf" \
  -H "Accept: application/json"
```

### Expected success response structure

```json
{
  "success": true,
  "data": {
    "summary": "...",
    "keyInsights": ["...", "..."],
    "entities": {
      "people": [],
      "organizations": [],
      "dates": [],
      "topics": []
    },
    "sentiment": "neutral",
    "documentMetadata": {
      "pageCount": 10,
      "fileName": "report.pdf",
      "fileSize": 204800,
      "title": "Annual Report 2025",
      "author": "John Doe"
    }
  }
}
```

---

## Next Step

> **Proceed to `02-ai-integration-ollama.md`** to set up Ollama, configure the AI service, and learn how the `ollamaService.js` module calls the LLM with a structured prompt.
