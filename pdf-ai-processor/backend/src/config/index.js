require("dotenv").config();

const config = {
  PORT: process.env.PORT || 5000,
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:3002",
  OLLAMA_HOST: process.env.OLLAMA_HOST || "http://127.0.0.1:11434",
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || "nemotron-3-super:cloud",
  MAX_FILE_SIZE_MB: parseInt(process.env.MAX_FILE_SIZE_MB || "25", 10),
};

module.exports = { config };
