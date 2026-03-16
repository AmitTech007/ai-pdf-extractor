/**
 * Displays the AI analysis results:
 * - Summary
 * - Key Insights
 * - Entities (people, organizations, dates, topics)
 * - Metadata (pages, file name, sentiment, document type)
 */
export function ResultsPanel({ result }) {
  if (!result) return null;

  const {
    summary,
    keyInsights,
    entities,
    sentiment,
    documentType,
    actionItems,
    confidenceScore,
    documentMetadata,
    sampleText,
  } = result;

  const sentimentColors = {
    positive: "bg-green-100 text-green-800",
    negative: "bg-red-100 text-red-800",
    neutral: "bg-gray-100 text-gray-700",
    mixed: "bg-yellow-100 text-yellow-800",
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
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${sentimentColors[sentiment] || sentimentColors.neutral}`}
            >
              {sentiment}
            </span>
          )}
        </div>
      </div>

      {/* Document Metadata */}
      {documentMetadata && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "File", value: documentMetadata.fileName },
            { label: "Pages", value: documentMetadata.pageCount },
            {
              label: "Size",
              value: `${(documentMetadata.fileSize / 1024).toFixed(0)} KB`,
            },
            {
              label: "Confidence",
              value: `${Math.round((confidenceScore || 0) * 100)}%`,
            },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-50 rounded-lg p-3 text-center">
              <p className="text-xs text-gray-500 uppercase tracking-wide">
                {label}
              </p>
              <p
                className="text-sm font-semibold text-gray-700 truncate mt-1"
                title={String(value)}
              >
                {value || "—"}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Sample Text Preview */}
      {sampleText && (
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span>📄</span> Sample Text Analyzed
          </h3>
          <div className="bg-gray-50 rounded-lg p-4 border-l-4 border-blue-400">
            <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-wrap font-mono">
              {sampleText}
            </p>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            This is a preview of the text extracted from your PDF that was
            analyzed by AI.
          </p>
        </section>
      )}

      {/* Summary */}
      {summary && (
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span>📋</span> Summary
          </h3>
          <p className="text-gray-600 leading-relaxed whitespace-pre-line">
            {summary}
          </p>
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
                <span
                  className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full
                                 flex items-center justify-center text-xs font-bold mt-0.5"
                >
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
              {
                key: "people",
                label: "People",
                icon: "👤",
                color: "bg-purple-50 text-purple-700",
              },
              {
                key: "organizations",
                label: "Organizations",
                icon: "🏢",
                color: "bg-blue-50 text-blue-700",
              },
              {
                key: "dates",
                label: "Dates",
                icon: "📅",
                color: "bg-yellow-50 text-yellow-700",
              },
              {
                key: "topics",
                label: "Topics",
                icon: "🗂️",
                color: "bg-green-50 text-green-700",
              },
            ].map(({ key, label, icon, color }) =>
              entities[key]?.length > 0 ? (
                <div key={key}>
                  <p className="text-sm font-medium text-gray-500 mb-2">
                    {icon} {label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {entities[key].map((item, i) => (
                      <span
                        key={i}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${color}`}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null,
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
