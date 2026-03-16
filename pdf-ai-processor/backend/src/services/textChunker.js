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
