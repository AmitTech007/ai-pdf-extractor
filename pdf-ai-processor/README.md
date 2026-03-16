# PDF AI Processor

A full-stack application that lets you upload a PDF and receive AI-powered summaries, key insights, extracted entities, and action items — all running **100% locally** using Ollama.

---

## Prerequisites

Make sure the following are installed before running anything:

| Tool | Version | Download |
|------|---------|---------|
| Node.js | 20+ | https://nodejs.org |
| Ollama | Latest | https://ollama.com |
| llama3.1 model | — | `ollama pull llama3.1` |

---

## Project Structure

```
pdf-ai-processor/
├── backend/          ← Node.js + Express API (Port 5000)
├── frontend/         ← React + Vite UI (Port 3000)
└── README.md
```

---

## Step 1 — Start Ollama

Open a terminal and run:

```powershell
ollama serve
```

Verify it is running:

```powershell
Invoke-RestMethod -Uri http://localhost:11434/api/version
```

If you haven't pulled the model yet:

```powershell
ollama pull llama3.1
```

---

## Step 2 — Start the Backend

Open a **new terminal** and run:

```powershell
cd pdf-ai-processor\backend
npm run dev
```

Expected output:

```
Backend running on http://localhost:5000
```

Verify the backend is healthy:

```powershell
Invoke-RestMethod -Uri http://localhost:5000/health
```

Expected response:

```json
{ "status": "ok", "timestamp": "..." }
```

---

## Step 3 — Start the Frontend

Open another **new terminal** and run:

```powershell
cd pdf-ai-processor\frontend
npm run dev
```

Expected output:

```
  VITE v8.0.0  ready in 500 ms

  ➜  Local:   http://localhost:3000/
```

---

## Step 4 — Open in Browser

Navigate to:

```
http://localhost:3000
```

---

## How to Use

1. **Drag & drop** a PDF file onto the upload zone, or click **browse** to select one
2. Click the **Analyze PDF** button
3. Wait for the upload bar to complete, then the AI analysis spinner
4. View the results:
   - **Summary** — concise overview of the document
   - **Key Insights** — 3–8 important points
   - **Extracted Entities** — people, organizations, dates, topics
   - **Action Items** — tasks or next steps mentioned in the document
5. Click **Reset** to analyze another PDF

---

## Running Both Servers (Quick Start)

You can start both with two separate PowerShell windows:

### Terminal 1 — Backend

```powershell
cd d:\workspace\pdf-ai-processor\backend
npm run dev
```

### Terminal 2 — Frontend

```powershell
cd d:\workspace\pdf-ai-processor\frontend
npm run dev
```

---

## Environment Configuration

### Backend — `backend/.env`

```env
PORT=5000
CORS_ORIGIN=http://localhost:3000
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.1
MAX_FILE_SIZE_MB=25
```

To use a different model (e.g., `mistral` or `phi3`), change `OLLAMA_MODEL`.

### Frontend — `frontend/.env`

```env
VITE_API_BASE_URL=/api
```

The Vite dev server proxies all `/api` requests to the backend automatically.

---

## Ports Summary

| Service | URL |
|---------|-----|
| React Frontend | http://localhost:3000 |
| Node.js Backend | http://localhost:5000 |
| Ollama Server | http://localhost:11434 |

---

## Troubleshooting

### "AI service is unavailable"
- Ollama is not running. Run `ollama serve` in a terminal.
- Wrong host in `.env`. Make sure `OLLAMA_HOST=http://127.0.0.1:11434`.

### "Could not extract text from this PDF"
- The PDF is scanned/image-based. `pdf-parse` cannot extract text from image PDFs.
- Try a text-based PDF (e.g., exported from Word or Google Docs).

### Backend does not start
- Make sure you are inside the `backend/` folder.
- Run `npm install` if `node_modules` is missing.

### Frontend does not start
- Make sure you are inside the `frontend/` folder.
- Run `npm install` if `node_modules` is missing.

### Port already in use
```powershell
# Find and kill process on port 5000
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Find and kill process on port 3000
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```
