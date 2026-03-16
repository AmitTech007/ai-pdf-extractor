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
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        ) : (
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
