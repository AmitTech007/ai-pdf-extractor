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
