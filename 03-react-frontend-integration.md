# Part 3 — React Frontend & Full Integration

> **Prerequisites:** Parts 1 and 2 must be working. The backend must be running on `http://localhost:5000` before testing this frontend.

---

## Table of Contents
1. [Frontend Setup with Vite](#1-frontend-setup-with-vite)
2. [Install Dependencies](#2-install-dependencies)
3. [Environment Configuration](#3-environment-configuration)
4. [API Service Layer](#4-api-service-layer)
5. [Custom Hook — `usePdfProcessor`](#5-custom-hook--usepdfprocessor)
6. [PDF Uploader Component](#6-pdf-uploader-component)
7. [Progress Bar Component](#7-progress-bar-component)
8. [Results Panel Component](#8-results-panel-component)
9. [Error Alert Component](#9-error-alert-component)
10. [Main App Component](#10-main-app-component)
11. [Tailwind CSS Styling Setup](#11-tailwind-css-styling-setup)
12. [Running the Full Stack](#12-running-the-full-stack)
13. [Complete Integration Test Checklist](#13-complete-integration-test-checklist)
14. [Production Deployment Notes](#14-production-deployment-notes)

---

## 1. Frontend Setup with Vite

```bash
# From the root of your project (pdf-ai-processor/)
npm create vite@latest frontend -- --template react
cd frontend
```

Your folder will look like:

```
frontend/
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── index.html
├── vite.config.js
└── package.json
```

---

## 2. Install Dependencies

```bash
cd frontend

# HTTP client
npm install axios

# Optional: drag-and-drop file zone
npm install react-dropzone

# Styling
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

---

## 3. Environment Configuration

### `frontend/.env`

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### `frontend/.env.production`

```env
VITE_API_BASE_URL=https://your-production-api.com/api
```

> **Note:** Vite only exposes variables prefixed with `VITE_` to the browser.

---

## 4. API Service Layer

### `frontend/src/services/apiService.js`

```javascript
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Uploads a PDF file to the backend and returns the AI analysis result.
 *
 * @param {File}     file             - The PDF File object from the input
 * @param {Function} onUploadProgress - Callback for Axios upload progress events
 * @returns {Promise<object>}          - The parsed AI result from the server
 */
export async function uploadAndAnalyzePdf(file, onUploadProgress) {
  const formData = new FormData();
  formData.append('pdf', file);   // Field name must match backend Multer config

  const response = await axios.post(
    `${API_BASE_URL}/process-pdf`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onUploadProgress(percent);
        }
      },
      timeout: 120000,   // 2 minutes — AI processing takes time
    }
  );

  return response.data;
}
```

---

## 5. Custom Hook — `usePdfProcessor`

This hook encapsulates all state and logic for the upload + analysis flow, keeping components clean.

### `frontend/src/hooks/usePdfProcessor.js`

```javascript
import { useState, useCallback } from 'react';
import { uploadAndAnalyzePdf } from '../services/apiService';

const MAX_FILE_SIZE_MB = 25;
const ALLOWED_MIME_TYPE = 'application/pdf';

/**
 * Custom hook that manages the entire PDF processing workflow.
 * Handles: validation → upload progress → AI processing → result state.
 */
export function usePdfProcessor() {
  const [selectedFile, setSelectedFile]     = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [status, setStatus]                 = useState('idle');
  // status: 'idle' | 'validating' | 'uploading' | 'processing' | 'done' | 'error'
  const [result, setResult]                 = useState(null);
  const [error, setError]                   = useState(null);

  /**
   * Validates file type and size before upload.
   */
  const validateFile = useCallback((file) => {
    if (!file) return 'Please select a file.';

    if (file.type !== ALLOWED_MIME_TYPE) {
      return 'Only PDF files are supported. Please select a .pdf file.';
    }

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_FILE_SIZE_MB) {
      return `File is too large (${sizeMB.toFixed(1)} MB). Maximum size is ${MAX_FILE_SIZE_MB} MB.`;
    }

    return null; // null means valid
  }, []);

  /**
   * Handles file selection from the input or drag-and-drop zone.
   */
  const handleFileSelect = useCallback((file) => {
    setSelectedFile(file);
    setResult(null);
    setError(null);
    setStatus('idle');
    setUploadProgress(0);
  }, []);

  /**
   * Main processing function — validates, uploads, and triggers AI analysis.
   */
  const processFile = useCallback(async () => {
    const validationError = validateFile(selectedFile);

    if (validationError) {
      setError(validationError);
      setStatus('error');
      return;
    }

    try {
      // Phase 1: Upload phase
      setStatus('uploading');
      setError(null);
      setUploadProgress(0);

      const response = await uploadAndAnalyzePdf(
        selectedFile,
        (percent) => {
          setUploadProgress(percent);
          // Once upload is done, switch to processing state
          if (percent === 100) {
            setStatus('processing');
          }
        }
      );

      // Phase 2: Handle response
      if (response.success) {
        setResult(response.data);
        setStatus('done');
      } else {
        throw new Error(response.error || 'Processing failed.');
      }

    } catch (err) {
      const message = err.response?.data?.error
        || err.message
        || 'An unexpected error occurred. Please try again.';

      setError(message);
      setStatus('error');
    }
  }, [selectedFile, validateFile]);

  /**
   * Resets everything back to the initial state.
   */
  const reset = useCallback(() => {
    setSelectedFile(null);
    setUploadProgress(0);
    setStatus('idle');
    setResult(null);
    setError(null);
  }, []);

  return {
    selectedFile,
    uploadProgress,
    status,
    result,
    error,
    handleFileSelect,
    processFile,
    reset,
    isLoading: status === 'uploading' || status === 'processing',
  };
}
```

---

## 6. PDF Uploader Component

### `frontend/src/components/PdfUploader.jsx`

```jsx
import { useRef, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

/**
 * PDF file input with drag-and-drop support.
 * Shows file name and size once selected.
 */
export function PdfUploader({ onFileSelect, selectedFile, disabled }) {
  const inputRef = useRef(null);

  const onDrop = useCallback(
    (acceptedFiles) => {
      if (acceptedFiles.length > 0) {
        onFileSelect(acceptedFiles[0]);
      }
    },
    [onFileSelect]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    disabled,
  });

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="w-full">
      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all
          ${isDragActive
            ? 'border-blue-500 bg-blue-50'
            : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <input {...getInputProps()} />

        {/* Upload Icon */}
        <div className="flex justify-center mb-3">
          <svg
            className="w-12 h-12 text-gray-400"
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>

        {isDragActive ? (
          <p className="text-blue-500 font-medium">Drop your PDF here</p>
        ) : (
          <>
            <p className="text-gray-600 font-medium">
              Drag & drop a PDF here, or{' '}
              <span className="text-blue-500 underline">browse</span>
            </p>
            <p className="text-sm text-gray-400 mt-1">PDF files only · Max 25 MB</p>
          </>
        )}
      </div>

      {/* Selected File Info */}
      {selectedFile && (
        <div className="mt-3 px-4 py-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
          <svg
            className="w-5 h-5 text-green-500 flex-shrink-0"
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">
              {selectedFile.name}
            </p>
            <p className="text-xs text-gray-500">{formatFileSize(selectedFile.size)}</p>
          </div>
        </div>
      )}
    </div>
  );
}
```

---

## 7. Progress Bar Component

### `frontend/src/components/ProgressBar.jsx`

```jsx
/**
 * Animated progress bar that displays upload and processing states.
 */
export function ProgressBar({ status, progress }) {
  const getStatusLabel = () => {
    switch (status) {
      case 'uploading':   return `Uploading PDF... ${progress}%`;
      case 'processing':  return 'AI is analyzing your document...';
      default:            return '';
    }
  };

  if (status !== 'uploading' && status !== 'processing') return null;

  return (
    <div className="w-full mt-4">
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm text-gray-600 font-medium">{getStatusLabel()}</span>
        {status === 'uploading' && (
          <span className="text-sm text-gray-500">{progress}%</span>
        )}
      </div>

      <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
        {status === 'uploading' ? (
          // Determinate bar during upload
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        ) : (
          // Indeterminate animated bar during AI processing
          <div className="h-full bg-blue-500 rounded-full animate-pulse w-full" />
        )}
      </div>

      {status === 'processing' && (
        <p className="text-xs text-gray-400 mt-1">
          This may take 10–30 seconds depending on document length
        </p>
      )}
    </div>
  );
}
```

---

## 8. Results Panel Component

### `frontend/src/components/ResultsPanel.jsx`

```jsx
/**
 * Displays the AI analysis results:
 * - Summary
 * - Key Insights
 * - Entities (people, organizations, dates, topics)
 * - Metadata (pages, file name, sentiment, document type)
 */
export function ResultsPanel({ result }) {
  if (!result) return null;

  const { summary, keyInsights, entities, sentiment, documentType,
          actionItems, confidenceScore, documentMetadata } = result;

  const sentimentColors = {
    positive: 'bg-green-100 text-green-800',
    negative: 'bg-red-100 text-red-800',
    neutral:  'bg-gray-100 text-gray-700',
    mixed:    'bg-yellow-100 text-yellow-800',
  };

  return (
    <div className="mt-8 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">Analysis Results</h2>
        <div className="flex gap-2">
          {documentType && (
            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
              {documentType}
            </span>
          )}
          {sentiment && (
            <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${sentimentColors[sentiment] || sentimentColors.neutral}`}>
              {sentiment}
            </span>
          )}
        </div>
      </div>

      {/* Document Metadata */}
      {documentMetadata && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'File', value: documentMetadata.fileName },
            { label: 'Pages', value: documentMetadata.pageCount },
            { label: 'Size', value: `${(documentMetadata.fileSize / 1024).toFixed(0)} KB` },
            { label: 'Confidence', value: `${Math.round((confidenceScore || 0) * 100)}%` },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-50 rounded-lg p-3 text-center">
              <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
              <p className="text-sm font-semibold text-gray-700 truncate mt-1" title={String(value)}>
                {value || '—'}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      {summary && (
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span>📋</span> Summary
          </h3>
          <p className="text-gray-600 leading-relaxed whitespace-pre-line">{summary}</p>
        </section>
      )}

      {/* Key Insights */}
      {keyInsights?.length > 0 && (
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span>💡</span> Key Insights
          </h3>
          <ul className="space-y-2">
            {keyInsights.map((insight, idx) => (
              <li key={idx} className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full
                                 flex items-center justify-center text-xs font-bold mt-0.5">
                  {idx + 1}
                </span>
                <p className="text-gray-600">{insight}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Entities */}
      {entities && (
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <span>🏷️</span> Extracted Entities
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: 'people',        label: 'People',        icon: '👤', color: 'bg-purple-50 text-purple-700' },
              { key: 'organizations', label: 'Organizations',  icon: '🏢', color: 'bg-blue-50 text-blue-700' },
              { key: 'dates',         label: 'Dates',          icon: '📅', color: 'bg-yellow-50 text-yellow-700' },
              { key: 'topics',        label: 'Topics',         icon: '🗂️', color: 'bg-green-50 text-green-700' },
            ].map(({ key, label, icon, color }) =>
              entities[key]?.length > 0 ? (
                <div key={key}>
                  <p className="text-sm font-medium text-gray-500 mb-2">
                    {icon} {label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {entities[key].map((item, i) => (
                      <span key={i} className={`px-2.5 py-1 rounded-full text-xs font-medium ${color}`}>
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null
            )}
          </div>
        </section>
      )}

      {/* Action Items */}
      {actionItems?.length > 0 && (
        <section className="bg-white border border-orange-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span>✅</span> Action Items
          </h3>
          <ul className="space-y-2">
            {actionItems.map((item, idx) => (
              <li key={idx} className="flex gap-2 text-gray-600">
                <span className="text-orange-400 flex-shrink-0 mt-0.5">→</span>
                {item}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
```

---

## 9. Error Alert Component

### `frontend/src/components/ErrorAlert.jsx`

```jsx
/**
 * Displays a styled error message with a dismiss button.
 */
export function ErrorAlert({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex gap-3">
      <div className="flex-shrink-0">
        <svg className="w-5 h-5 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-red-800">Error</p>
        <p className="text-sm text-red-600 mt-0.5">{message}</p>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="flex-shrink-0 text-red-400 hover:text-red-600 transition-colors"
          aria-label="Dismiss error"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
```

---

## 10. Main App Component

### `frontend/src/App.jsx`

```jsx
import { usePdfProcessor } from './hooks/usePdfProcessor';
import { PdfUploader }     from './components/PdfUploader';
import { ProgressBar }     from './components/ProgressBar';
import { ResultsPanel }    from './components/ResultsPanel';
import { ErrorAlert }      from './components/ErrorAlert';

export default function App() {
  const {
    selectedFile,
    uploadProgress,
    status,
    result,
    error,
    handleFileSelect,
    processFile,
    reset,
    isLoading,
  } = usePdfProcessor();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-3xl mx-auto px-4 py-12">

        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900">
            PDF AI Analyzer
          </h1>
          <p className="text-gray-500 mt-2">
            Upload any PDF and get AI-powered summaries, insights, and extracted entities
          </p>
        </div>

        {/* Upload Card */}
        <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-100">
          <PdfUploader
            onFileSelect={handleFileSelect}
            selectedFile={selectedFile}
            disabled={isLoading}
          />

          <ErrorAlert
            message={error}
            onDismiss={() => reset()}
          />

          <ProgressBar
            status={status}
            progress={uploadProgress}
          />

          {/* Action Buttons */}
          <div className="flex gap-3 mt-5">
            {/* Analyze Button */}
            <button
              onClick={processFile}
              disabled={!selectedFile || isLoading}
              className={`
                flex-1 py-3 px-6 rounded-xl font-semibold text-white transition-all
                ${!selectedFile || isLoading
                  ? 'bg-blue-300 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm hover:shadow-md'}
              `}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10"
                            stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  {status === 'uploading' ? 'Uploading...' : 'Analyzing...'}
                </span>
              ) : (
                'Analyze PDF'
              )}
            </button>

            {/* Reset Button — shown after result or error */}
            {(status === 'done' || status === 'error') && (
              <button
                onClick={reset}
                className="py-3 px-5 rounded-xl border border-gray-300 text-gray-600
                           hover:bg-gray-50 font-medium transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <ResultsPanel result={result} />

      </div>
    </div>
  );
}
```

### `frontend/src/main.jsx`

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';   // Tailwind CSS imports

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

---

## 11. Tailwind CSS Styling Setup

### `frontend/tailwind.config.js`

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
```

### `frontend/src/index.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Smooth scroll and base font */
html {
  scroll-behavior: smooth;
}

body {
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
}
```

### `frontend/vite.config.js` — proxy setup (removes CORS issues in dev)

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
```

> **With this proxy:** In development, React calls `/api/process-pdf` and Vite forwards it to `http://localhost:5000/api/process-pdf` — no CORS headers needed.

Update `frontend/.env` when using proxy:
```env
VITE_API_BASE_URL=/api
```

---

## 12. Running the Full Stack

### Terminal 1 — Start Ollama

```bash
ollama serve
# Verify: curl http://localhost:11434/api/version
```

### Terminal 2 — Start Backend

```bash
cd backend
npm run dev
# Should print: Backend running on http://localhost:5000
# Model warm-up message should appear after a few seconds
```

### Terminal 3 — Start Frontend

```bash
cd frontend
npm run dev
# Should print: http://localhost:3000
```

### Open in browser

Navigate to `http://localhost:3000`

---

## 13. Complete Integration Test Checklist

Work through this list top-to-bottom before considering the system complete.

### Backend checks

```bash
# 1. Health check
curl http://localhost:5000/health
# Expected: {"status":"ok","timestamp":"..."}

# 2. Upload a real PDF
curl -X POST http://localhost:5000/api/process-pdf \
  -F "pdf=@path/to/your/test.pdf"
# Expected: {"success":true,"data":{...}}

# 3. Test with wrong file type
curl -X POST http://localhost:5000/api/process-pdf \
  -F "pdf=@path/to/image.jpg"
# Expected: 415 {"success":false,"error":"Invalid file type..."}

# 4. Test missing file
curl -X POST http://localhost:5000/api/process-pdf
# Expected: 400 {"success":false,"error":"No file uploaded..."}
```

### Frontend checks

| Scenario | Expected Behavior |
|----------|------------------|
| Page loads | Upload zone renders, button is disabled |
| Select non-PDF file | Dropzone rejects it (accept filter) |
| Select valid PDF | File name shown in green, button enabled |
| Click Analyze | Progress bar appears, button shows spinner |
| Upload completes | Status switches to "AI is analyzing..." with animated bar |
| AI finishes | Results panel appears with all sections |
| Reset clicked | Form returns to initial state, results hidden |
| Backend offline | Error alert shows "AI service is unavailable" |

### Ollama checks

```bash
# Verify model is downloaded
ollama list

# Test a direct JSON request
curl http://localhost:11434/api/chat \
  -H "Content-Type: application/json" \
  -d '{"model":"llama3.1","stream":false,"format":"json","messages":[{"role":"user","content":"Return {\"ok\":true}"}]}'
```

---

## 14. Production Deployment Notes

### Backend (Node.js)

```bash
# Use PM2 for process management
npm install -g pm2
pm2 start src/app.js --name "pdf-ai-backend" --max-memory-restart 500M
pm2 save
pm2 startup
```

### Environment variables for production

```env
# backend/.env.production
PORT=5000
NODE_ENV=production
CORS_ORIGIN=https://your-frontend-domain.com
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.1
MAX_FILE_SIZE_MB=25
```

### Frontend (Vite build)

```bash
cd frontend
npm run build
# Output: dist/ folder
# Deploy dist/ to Nginx, Vercel, Netlify, or any static host
```

### Nginx configuration example

```nginx
# Serve React static files
server {
    listen 80;
    server_name your-domain.com;

    root /var/www/pdf-ai/frontend/dist;
    index index.html;

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API calls to Node.js backend
    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 120s;
        client_max_body_size 30M;
    }
}
```

### Upload directory cleanup (cron job)

The backend deletes uploads immediately, but add a cron as a safety net:

```bash
# Add to crontab: delete files older than 1 hour every hour
0 * * * * find /path/to/backend/uploads -type f -mmin +60 -delete
```

---

## Summary — What You've Built

```
┌────────────────── COMPLETE SYSTEM ──────────────────────────────────┐
│                                                                      │
│  React Frontend (localhost:3000)                                     │
│  ├── PdfUploader     drag-and-drop + file validation                 │
│  ├── usePdfProcessor custom hook with full state machine             │
│  ├── ProgressBar     upload % + AI processing animation              │
│  ├── ResultsPanel    summary / insights / entities / actions         │
│  └── ErrorAlert      user-friendly error display                     │
│                                                                      │
│  Node.js Backend (localhost:5000)                                    │
│  ├── Multer          secure PDF upload (UUID filenames, 25MB limit)  │
│  ├── pdf-parse       text extraction with metadata                   │
│  ├── textChunker     handles large PDFs >15,000 chars                │
│  ├── promptBuilder   structured prompt with JSON schema              │
│  ├── ollamaService   calls Ollama API with format:json               │
│  └── errorHandler    typed error responses for all failure cases     │
│                                                                      │
│  Ollama (localhost:11434)                                            │
│  └── llama3.1        runs locally, no API key, no data sent out      │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

**All data stays local. No PDF content leaves your machine.** The entire pipeline runs on your own hardware.
