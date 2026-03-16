const { Ollama } = require('ollama');
const { config } = require('../config');
const { buildAnalysisPrompt, SYSTEM_PROMPT } = require('./promptBuilder');
const { splitTextIntoChunks } = require('./textChunker');

// ── Initialize Ollama client ─────────────────────────────────────────
const ollamaClient = new Ollama({
  host: config.OLLAMA_HOST,
});

/**
 * Sends extracted PDF text to Ollama and returns structured AI analysis.
 *
 * @param {string} pdfText - Extracted text from the PDF
 * @returns {Promise<object>} - Parsed AI result with summary, insights, entities
 */
async function analyzeWithOllama(pdfText) {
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
      format: 'json',
      stream: false,
      options: {
        temperature: 0.1,
        top_p: 0.9,
        num_ctx: 8192,
      },
    });

    rawResponse = response.message.content;

  } catch (error) {
    throw new Error(`OLLAMA_CONNECTION_FAILED: ${error.message}`);
  }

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
    return analyzeWithOllama(chunks[0]);
  }

  console.log(`Processing large document in ${chunks.length} chunks...`);

  const chunkResults = [];

  for (let i = 0; i < chunks.length; i++) {
    console.log(`Processing chunk ${i + 1}/${chunks.length}`);
    const result = await analyzeWithOllama(chunks[i]);
    chunkResults.push(result);
  }

  return mergeChunkResults(chunkResults);
}

/**
 * Merges multiple chunk analysis results into a single coherent output.
 *
 * @param {object[]} results - Array of per-chunk AI results
 * @returns {object}
 */
function mergeChunkResults(results) {
  const allInsights = [...new Set(results.flatMap(r => r.keyInsights))];

  const mergedEntities = {
    people:        [...new Set(results.flatMap(r => r.entities.people))],
    organizations: [...new Set(results.flatMap(r => r.entities.organizations))],
    dates:         [...new Set(results.flatMap(r => r.entities.dates))],
    topics:        [...new Set(results.flatMap(r => r.entities.topics))],
  };

  const primarySummary = results[0]?.summary || 'Summary unavailable.';
  const avgConfidence = results.reduce((sum, r) => sum + (r.confidenceScore || 0), 0) / results.length;

  return {
    summary:        primarySummary,
    keyInsights:    allInsights.slice(0, 8),
    entities:       mergedEntities,
    sentiment:      results[0]?.sentiment || 'neutral',
    documentType:   results[0]?.documentType || 'Unknown',
    actionItems:    [...new Set(results.flatMap(r => r.actionItems))].slice(0, 5),
    confidenceScore: Math.round(avgConfidence * 100) / 100,
  };
}

module.exports = { analyzeWithOllama, analyzeWithChunking };
