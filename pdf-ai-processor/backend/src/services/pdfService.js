const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

/**
 * Extracts plain text from a PDF file on disk.
 * Uses pdf-parse v2 class-based API.
 *
 * @param {string} filePath - Absolute path to the uploaded PDF
 * @returns {{ text: string, pageCount: number, metadata: object }}
 */
async function extractTextFromPdf(filePath) {
  const absolutePath = path.resolve(filePath);

  // Verify file exists before parsing
  if (!fs.existsSync(absolutePath)) {
    throw new Error('PDF_NOT_FOUND: File does not exist at the given path');
  }

  const buffer = fs.readFileSync(absolutePath);
  const parser = new PDFParse({ data: buffer });

  try {
    // Get text content
    const textResult = await parser.getText();
    const text = textResult.text.trim();

    if (!text || text.length < 10) {
      throw new Error('PDF_EMPTY: Could not extract readable text. The PDF may be scanned/image-based.');
    }

    // Get document metadata
    let pageCount = 0;
    let info = {};
    try {
      const infoResult = await parser.getInfo({ parsePageInfo: true });
      pageCount = infoResult.total || 0;
      info = infoResult.info || {};
    } catch {
      // Metadata extraction is best-effort; don't fail the whole request
    }

    return {
      text,
      pageCount,
      metadata: {
        title: info.Title || null,
        author: info.Author || null,
        subject: info.Subject || null,
      },
    };
  } finally {
    await parser.destroy();
  }
}

module.exports = { extractTextFromPdf };
