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
