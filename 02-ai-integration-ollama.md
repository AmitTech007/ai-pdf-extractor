# Part 2 — AI Integration with Ollama

> **Prerequisites:** Complete `01-architecture-and-backend-setup.md` first. This file covers the `ollamaService.js` module referenced in Part 1.

---

## Table of Contents
1. [Install and Configure Ollama](#1-install-and-configure-ollama)
2. [Pull the Right Model](#2-pull-the-right-model)
3. [Understanding the Ollama REST API](#3-understanding-the-ollama-rest-api)
4. [Ollama Service Module](#4-ollama-service-module)
5. [Prompt Engineering for PDF Analysis](#5-prompt-engineering-for-pdf-analysis)
6. [Structured JSON Output Format](#6-structured-json-output-format)
7. [Handling Large PDFs with Chunking](#7-handling-large-pdfs-with-chunking)
8. [Streaming Responses (Optional Enhancement)](#8-streaming-responses-optional-enhancement)
9. [AI Response Validation](#9-ai-response-validation)
10. [Model Comparison Guide](#10-model-comparison-guide)
11. [Complete JSON Response Schema](#11-complete-json-response-schema)
12. [Performance & Optimization](#12-performance--optimization)
13. [Troubleshooting Ollama](#13-troubleshooting-ollama)

---

## 1. Install and Configure Ollama

### Windows

```powershell
# Download the installer from ollama.com (no registration needed)
# Or use winget:
winget install Ollama.Ollama

# After install, Ollama runs as a background service on:
# http://127.0.0.1:11434
```

### macOS

```bash
brew install ollama
# Start the service:
ollama serve
```

### Linux

```bash
curl -fsSL https://ollama.com/install.sh | sh
# Ollama auto-starts as a systemd service
```

### Verify Ollama is running

```bash
curl http://localhost:11434/api/version
# Should return: {"version":"0.x.x"}
```

---

## 2. Pull the Right Model

Choose a model based on your hardware. Pull it before running the backend.

```bash
# Best quality — requires 8GB+ VRAM / 16GB RAM
ollama pull llama3.1

# Good quality, more efficient — requires 4GB+ VRAM / 8GB RAM
ollama pull mistral

# Fast, lightweight — runs on CPU — requires 4GB RAM
ollama pull phi3

# Best for instruction-following and structured JSON output
ollama pull llama3.2

# Verify downloaded models
ollama list
```

### Recommended model for this project:

```
llama3.1  ← Best balance of quality and JSON reliability
mistral   ← Good alternative with lower resource usage
phi3      ← Use this if running on CPU only
```

---

## 3. Understanding the Ollama REST API

The Ollama server exposes a REST API at `http://127.0.0.1:11434`.

### Key endpoint used in this project

```
POST http://127.0.0.1:11434/api/chat
```

### Request body structure

```json
{
  "model": "llama3.1",
  "messages": [
    {
      "role": "system",
      "content": "You are an expert document analyst..."
    },
    {
      "role": "user",
      "content": "Analyze this PDF text: ..."
    }
  ],
  "format": "json",
  "stream": false,
  "options": {
    "temperature": 0.1,
    "top_p": 0.9,
    "num_ctx": 8192
  }
}
```

### Why `format: "json"` matters

Setting `format: "json"` forces Ollama to output **only valid JSON**. Without it, the model may add explanatory text around the JSON, which breaks parsing.

---

## 4. Ollama Service Module

### `backend/src/services/ollamaService.js`

```javascript
const { Ollama } = require('ollama');
const { config } = require('../config');
const { buildAnalysisPrompt, SYSTEM_PROMPT } = require('./promptBuilder');

// ── Initialize Ollama client ─────────────────────────────────────────
const ollamaClient = new Ollama({
  host: config.OLLAMA_HOST,  // default: http://127.0.0.1:11434
});

/**
 * Sends extracted PDF text to Ollama and returns structured AI analysis.
 *
 * @param {string} pdfText - Extracted text from the PDF
 * @returns {Promise<object>} - Parsed AI result with summary, insights, entities
 */
async function analyzeWithOllama(pdfText) {
  // Build the user prompt
  const userPrompt = buildAnalysisPrompt(pdfText);

  let rawResponse;

  try {
    const response = await ollamaClient.chat({
      model: config.OLLAMA_MODEL,
      messages: [
        {
          role: 'system',
          content: SYSTEM_PROMPT,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      format: 'json',   // Force Ollama to return valid JSON
      stream: false,
      options: {
        temperature: 0.1,  // Low = more deterministic / consistent output
        top_p: 0.9,
        num_ctx: 8192,     // Context window — increase for larger models
      },
    });

    rawResponse = response.message.content;

  } catch (error) {
    // Wrap as a recognizable error for the error handler
    throw new Error(`OLLAMA_CONNECTION_FAILED: ${error.message}`);
  }

  // Parse and validate the JSON response from the model
  return parseAndValidateAiResponse(rawResponse);
}


/**
 * Safely parses the AI JSON response and normalizes the structure.
 *
 * @param {string} rawContent - Raw string from Ollama response
 * @returns {object}
 */
function parseAndValidateAiResponse(rawContent) {
  let parsed;

  try {
    parsed = JSON.parse(rawContent);
  } catch {
    // Some models still wrap output despite format:json — strip markdown code fences
    const cleaned = rawContent
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error('OLLAMA_INVALID_JSON: Model returned non-parseable output.');
    }
  }

  // Normalize and provide defaults for all fields
  return {
    summary:     parsed.summary     || 'No summary generated.',
    keyInsights: Array.isArray(parsed.keyInsights) ? parsed.keyInsights : [],
    entities: {
      people:        Array.isArray(parsed.entities?.people)        ? parsed.entities.people        : [],
      organizations: Array.isArray(parsed.entities?.organizations) ? parsed.entities.organizations : [],
      dates:         Array.isArray(parsed.entities?.dates)         ? parsed.entities.dates         : [],
      topics:        Array.isArray(parsed.entities?.topics)        ? parsed.entities.topics        : [],
    },
    sentiment:       parsed.sentiment       || 'neutral',
    documentType:    parsed.documentType    || 'Unknown',
    actionItems:     Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
    confidenceScore: typeof parsed.confidenceScore === 'number'
      ? Math.min(Math.max(parsed.confidenceScore, 0), 1)
      : 0.8,
  };
}

module.exports = { analyzeWithOllama };
```

---

## 5. Prompt Engineering for PDF Analysis

### `backend/src/services/promptBuilder.js`

The prompt is the most important part of the system. A well-structured prompt produces consistent JSON output every time.

```javascript
/**
 * System prompt — gives the model its role and strict output rules.
 * This is sent as the 'system' message in every request.
 */
const SYSTEM_PROMPT = `You are an expert document analyst AI. Your sole job is to analyze the provided document text and return a comprehensive, structured analysis.

CRITICAL RULES:
1. Always respond with ONLY valid JSON — no extra text, no markdown, no explanation.
2. Never include characters outside the JSON object.
3. Follow the exact schema provided below.
4. If a field cannot be determined, use null or an empty array.
5. Keep the summary under 300 words.
6. List between 3 and 8 key insights.
7. Sentiment must be one of: "positive", "negative", "neutral", "mixed".

OUTPUT SCHEMA (return exactly this structure):
{
  "summary": "string",
  "keyInsights": ["string", "string", ...],
  "entities": {
    "people": ["string"],
    "organizations": ["string"],
    "dates": ["string"],
    "topics": ["string"]
  },
  "sentiment": "neutral",
  "documentType": "string",
  "actionItems": ["string"],
  "confidenceScore": 0.9
}`;


/**
 * Builds the user-facing prompt with the extracted PDF text injected.
 *
 * @param {string} pdfText - Extracted text from the document
 * @returns {string}
 */
function buildAnalysisPrompt(pdfText) {
  return `Analyze the following document text and return a JSON response matching the exact schema from the system instructions.

=== DOCUMENT TEXT START ===
${pdfText}
=== DOCUMENT TEXT END ===

Return ONLY the JSON object. No introductory text. No explanation. No markdown code blocks.`;
}

module.exports = { SYSTEM_PROMPT, buildAnalysisPrompt };
```

### Why this prompt structure works

| Element | Reason |
|---------|--------|
| `CRITICAL RULES` section | Forces the model to follow output constraints |
| Explicit JSON schema in system prompt | Model learns the exact output shape |
| `=== DOCUMENT TEXT START/END ===` delimiters | Clearly separates instructions from data |
| `format: "json"` in API call | Ollama's native JSON mode as a second guard |
| `temperature: 0.1` | Near-deterministic output, no creative hallucinations |

---

## 6. Structured JSON Output Format

### Full Expected AI Output

```json
{
  "summary": "This document is a quarterly financial report for TechCorp Inc. covering Q3 2025. It outlines a 15% YoY revenue growth reaching $4.2B, driven by cloud services expansion. The report identifies supply chain challenges in hardware division and highlights successful market penetration in Southeast Asia. Key strategic priorities for Q4 include cost optimization and AI infrastructure investment.",

  "keyInsights": [
    "Revenue grew 15% year-over-year to $4.2 billion in Q3 2025",
    "Cloud services segment contributed 62% of total revenue",
    "Hardware division faced a 8% margin decline due to supply chain disruptions",
    "Southeast Asia market expanded by 40%, adding 120,000 new enterprise customers",
    "R&D investment increased by 25% with focus on AI and machine learning",
    "Operating cash flow improved by $320M compared to Q2 2025"
  ],

  "entities": {
    "people": [
      "Jane Smith (CEO)",
      "Michael Chen (CFO)",
      "Priya Nair (Head of Cloud)"
    ],
    "organizations": [
      "TechCorp Inc.",
      "Southeast Asia Partners Group",
      "KPMG (Auditors)"
    ],
    "dates": [
      "Q3 2025",
      "October 15, 2025",
      "FY 2025"
    ],
    "topics": [
      "Cloud services",
      "Revenue growth",
      "Supply chain",
      "AI infrastructure",
      "Market expansion"
    ]
  },

  "sentiment": "positive",
  "documentType": "Financial Report",

  "actionItems": [
    "Implement cost optimization measures in hardware division by Q4",
    "Increase AI infrastructure investment budget for 2026",
    "Address supply chain bottlenecks in Asian manufacturing"
  ],

  "confidenceScore": 0.92
}
```

---

## 7. Handling Large PDFs with Chunking

When a PDF has many pages, the extracted text can exceed the model's context window. The strategy below processes chunks individually and merges them.

### `backend/src/services/ollamaService.js` — extended for chunking

```javascript
const { splitTextIntoChunks } = require('./textChunker');

/**
 * Analyzes a large document by splitting text into chunks
 * and merging the results intelligently.
 *
 * @param {string} fullText - Complete extracted PDF text
 * @returns {Promise<object>}
 */
async function analyzeWithChunking(fullText) {
  const chunks = splitTextIntoChunks(fullText, 12000, 500);

  if (chunks.length === 1) {
    // No chunking needed — process directly
    return analyzeWithOllama(chunks[0]);
  }

  console.log(`Processing large document in ${chunks.length} chunks...`);

  // Process all chunks in parallel (max 3 concurrent to avoid overloading Ollama)
  const chunkResults = [];

  for (let i = 0; i < chunks.length; i++) {
    console.log(`Processing chunk ${i + 1}/${chunks.length}`);
    const result = await analyzeWithOllama(chunks[i]);
    chunkResults.push(result);
  }

  // Merge results from all chunks
  return mergeChunkResults(chunkResults);
}


/**
 * Merges multiple chunk analysis results into a single coherent output.
 *
 * @param {object[]} results - Array of per-chunk AI results
 * @returns {object}
 */
function mergeChunkResults(results) {
  // Combine all key insights (deduplicated)
  const allInsights = [...new Set(results.flatMap(r => r.keyInsights))];

  // Merge entities and deduplicate
  const mergedEntities = {
    people:        [...new Set(results.flatMap(r => r.entities.people))],
    organizations: [...new Set(results.flatMap(r => r.entities.organizations))],
    dates:         [...new Set(results.flatMap(r => r.entities.dates))],
    topics:        [...new Set(results.flatMap(r => r.entities.topics))],
  };

  // Use the summary from the first chunk (most relevant since PDFs start with abstract/intro)
  const primarySummary = results[0]?.summary || 'Summary unavailable.';

  // Average confidence score
  const avgConfidence = results.reduce((sum, r) => sum + (r.confidenceScore || 0), 0) / results.length;

  return {
    summary:        primarySummary,
    keyInsights:    allInsights.slice(0, 8),   // Cap at 8 items
    entities:       mergedEntities,
    sentiment:      results[0]?.sentiment || 'neutral',
    documentType:   results[0]?.documentType || 'Unknown',
    actionItems:    [...new Set(results.flatMap(r => r.actionItems))].slice(0, 5),
    confidenceScore: Math.round(avgConfidence * 100) / 100,
  };
}

module.exports = { analyzeWithOllama, analyzeWithChunking };
```

---

## 8. Streaming Responses (Optional Enhancement)

For a better user experience, you can stream the AI response in real-time. This is useful for large documents where processing takes 15–30 seconds.

### Backend — streaming endpoint

```javascript
// Add to pdfRoutes.js as an alternative endpoint
router.post('/process-pdf/stream', upload.single('pdf'), async (req, res, next) => {
  const uploadedFilePath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded.' });
    }

    const { text } = await extractTextFromPdf(uploadedFilePath);
    const processableText = truncateText(text, 15000);
    const userPrompt = buildAnalysisPrompt(processableText);

    // Set SSE headers for streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = await ollamaClient.chat({
      model: config.OLLAMA_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      stream: true,
    });

    // Stream each token to the client
    for await (const part of stream) {
      const token = part.message?.content || '';
      res.write(`data: ${JSON.stringify({ token })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();

  } catch (error) {
    next(error);
  } finally {
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      fs.unlink(uploadedFilePath, () => {});
    }
  }
});
```

---

## 9. AI Response Validation

Use a schema validator to ensure the AI output is always safe to use.

```javascript
// backend/src/services/responseValidator.js

/**
 * Validates the structure of the AI response.
 * Returns a normalized object with guaranteed field types.
 * Never throws — always returns a valid default shape.
 *
 * @param {object} parsed - Parsed JSON from Ollama
 * @returns {object}
 */
function validateAiResponse(parsed) {
  const safe = (val, fallback) => (val !== undefined && val !== null ? val : fallback);

  const sanitizeStringArray = (arr) =>
    Array.isArray(arr)
      ? arr.filter(item => typeof item === 'string' && item.trim().length > 0).slice(0, 20)
      : [];

  const sanitizeString = (str, maxLen = 2000) =>
    typeof str === 'string' ? str.slice(0, maxLen) : '';

  return {
    summary: sanitizeString(safe(parsed.summary, ''), 500),
    keyInsights: sanitizeStringArray(safe(parsed.keyInsights, [])),
    entities: {
      people:        sanitizeStringArray(safe(parsed.entities?.people, [])),
      organizations: sanitizeStringArray(safe(parsed.entities?.organizations, [])),
      dates:         sanitizeStringArray(safe(parsed.entities?.dates, [])),
      topics:        sanitizeStringArray(safe(parsed.entities?.topics, [])),
    },
    sentiment: ['positive', 'negative', 'neutral', 'mixed'].includes(parsed.sentiment)
      ? parsed.sentiment
      : 'neutral',
    documentType: sanitizeString(safe(parsed.documentType, 'Unknown'), 100),
    actionItems: sanitizeStringArray(safe(parsed.actionItems, [])),
    confidenceScore: typeof parsed.confidenceScore === 'number'
      ? Math.min(Math.max(parsed.confidenceScore, 0), 1)
      : 0.8,
  };
}

module.exports = { validateAiResponse };
```

---

## 10. Model Comparison Guide

| Model | Size | RAM Required | JSON Quality | Speed | Best For |
|-------|------|-------------|-------------|-------|----------|
| `llama3.1` | 4.7GB | 8GB+ | ★★★★★ | Medium | Best overall quality |
| `llama3.2` | 2.0GB | 4GB+ | ★★★★☆ | Fast | Balanced speed/quality |
| `mistral` | 4.1GB | 8GB+ | ★★★★☆ | Medium | Good instruction following |
| `phi3` | 2.3GB | 4GB+ | ★★★☆☆ | Very Fast | CPU-only / low resource |
| `mixtral` | 26GB | 48GB+ | ★★★★★ | Slow | Maximum quality (high-end) |
| `deepseek-r1` | 4.7GB | 8GB+ | ★★★★☆ | Medium | Reasoning-heavy documents |

### Configuration recommendation

```env
# For development (CPU/low RAM machine)
OLLAMA_MODEL=phi3

# For production (GPU available)
OLLAMA_MODEL=llama3.1

# For maximum quality
OLLAMA_MODEL=llama3.1:70b
```

---

## 11. Complete JSON Response Schema

The final API response returned to the React frontend:

```json
{
  "success": true,
  "data": {
    "summary": "A concise 2–4 paragraph summary of the document...",

    "keyInsights": [
      "Insight 1: Main finding with specific detail",
      "Insight 2: Another finding with data or context",
      "Insight 3: Supporting information",
      "Insight 4: Notable trend or pattern",
      "Insight 5: Risk or opportunity identified"
    ],

    "entities": {
      "people": ["John Smith (Director)", "Sarah Lee (CTO)"],
      "organizations": ["Acme Corp", "Global Partners Ltd"],
      "dates": ["January 2025", "Q3 2025", "December 31, 2025"],
      "topics": ["Sustainability", "Revenue Growth", "Digital Transformation"]
    },

    "sentiment": "positive",
    "documentType": "Annual Report",

    "actionItems": [
      "Review proposed budget allocation by end of Q4",
      "Schedule stakeholder meeting on digital strategy"
    ],

    "confidenceScore": 0.91,

    "documentMetadata": {
      "pageCount": 24,
      "fileName": "annual-report-2025.pdf",
      "fileSize": 1458234,
      "title": "Annual Report 2025",
      "author": "Finance Team"
    }
  }
}
```

### Error response schema

```json
{
  "success": false,
  "error": "Human-readable error message safe to show to the user."
}
```

---

## 12. Performance & Optimization

### 1. Model warm-up (keep model loaded)

By default Ollama unloads a model from memory after 5 minutes of inactivity.
Keep it loaded for faster subsequent responses:

```javascript
// Ping Ollama on server startup to pre-load the model
async function warmUpModel() {
  try {
    await ollamaClient.chat({
      model: config.OLLAMA_MODEL,
      messages: [{ role: 'user', content: 'Hello' }],
      keep_alive: '30m',   // Keep model in memory for 30 minutes
      stream: false,
    });
    console.log(`Model ${config.OLLAMA_MODEL} loaded and ready.`);
  } catch (err) {
    console.warn('Model warm-up failed — Ollama may not be running:', err.message);
  }
}

// Call in app.js after server starts
app.listen(config.PORT, () => {
  console.log(`Backend running on port ${config.PORT}`);
  warmUpModel();
});
```

### 2. Text length impact on processing time

| Text Length | Processing Time (llama3.1 on GPU) | Processing Time (phi3 on CPU) |
|-------------|-----------------------------------|-------------------------------|
| < 2,000 chars | 3–5 seconds | 8–15 seconds |
| 2,000–8,000 chars | 5–12 seconds | 15–35 seconds |
| 8,000–15,000 chars | 12–25 seconds | 35–70 seconds |

### 3. Request timeout configuration

```javascript
// In app.js — set a long timeout for AI processing routes
app.use('/api/process-pdf', (req, res, next) => {
  req.setTimeout(120000);  // 2 minutes
  res.setTimeout(120000);
  next();
});
```

### 4. Queue large jobs (production scale)

For production systems with multiple concurrent users, use a job queue:

```bash
npm install bull ioredis
```

```javascript
// Using Bull queue — process PDFs one at a time or with concurrency
const Queue = require('bull');
const pdfQueue = new Queue('pdf-processing', { redis: { host: '127.0.0.1', port: 6379 } });

pdfQueue.process(1, async (job) => {   // concurrency: 1
  const { filePath } = job.data;
  const { text } = await extractTextFromPdf(filePath);
  return analyzeWithOllama(text);
});
```

---

## 13. Troubleshooting Ollama

### Problem: `ECONNREFUSED http://127.0.0.1:11434`

```bash
# Ollama is not running — start it:
ollama serve

# Windows: Check if service is running
Get-Service | Where-Object { $_.Name -like "*ollama*" }
```

### Problem: Model not found

```bash
# Pull the model first
ollama pull llama3.1

# Verify it's downloaded
ollama list
```

### Problem: Response is not valid JSON

```
# Change to a better instruction-following model
ollama pull llama3.1
# or
ollama pull mistral
```

Update `.env`:
```env
OLLAMA_MODEL=llama3.1
```

### Problem: Very slow responses on CPU

```bash
# Use a smaller model
ollama pull phi3
```

Update `.env`:
```env
OLLAMA_MODEL=phi3
```

### Verify everything with a manual test

```bash
curl http://localhost:11434/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "model": "llama3.1",
    "stream": false,
    "format": "json",
    "messages": [
      {
        "role": "user",
        "content": "Return JSON: {\"status\": \"working\"}"
      }
    ]
  }'
```

---

## Next Step

> **Proceed to `03-react-frontend-integration.md`** to build the React UI with the file upload component, progress tracking, and the results display panel.
