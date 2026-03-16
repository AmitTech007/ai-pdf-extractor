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
