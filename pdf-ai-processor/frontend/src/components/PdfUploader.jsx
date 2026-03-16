import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

/**
 * PDF file input with drag-and-drop support.
 * Shows file name and size once selected.
 */
export function PdfUploader({ onFileSelect, selectedFile, disabled }) {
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
