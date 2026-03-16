import { useState, useCallback } from 'react';
import { uploadAndAnalyzePdf } from '../services/apiService';

const MAX_FILE_SIZE_MB = 25;
const ALLOWED_MIME_TYPE = 'application/pdf';

/**
 * Custom hook that manages the entire PDF processing workflow.
 * Handles: validation → upload progress → AI processing → result state.
 */
export function usePdfProcessor() {
  const [selectedFile, setSelectedFile]     = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [status, setStatus]                 = useState('idle');
  // status: 'idle' | 'validating' | 'uploading' | 'processing' | 'done' | 'error'
  const [result, setResult]                 = useState(null);
  const [error, setError]                   = useState(null);

  /**
   * Validates file type and size before upload.
   */
  const validateFile = useCallback((file) => {
    if (!file) return 'Please select a file.';

    if (file.type !== ALLOWED_MIME_TYPE) {
      return 'Only PDF files are supported. Please select a .pdf file.';
    }

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_FILE_SIZE_MB) {
      return `File is too large (${sizeMB.toFixed(1)} MB). Maximum size is ${MAX_FILE_SIZE_MB} MB.`;
    }

    return null;
  }, []);

  /**
   * Handles file selection from the input or drag-and-drop zone.
   */
  const handleFileSelect = useCallback((file) => {
    setSelectedFile(file);
    setResult(null);
    setError(null);
    setStatus('idle');
    setUploadProgress(0);
  }, []);

  /**
   * Main processing function — validates, uploads, and triggers AI analysis.
   */
  const processFile = useCallback(async () => {
    const validationError = validateFile(selectedFile);

    if (validationError) {
      setError(validationError);
      setStatus('error');
      return;
    }

    try {
      setStatus('uploading');
      setError(null);
      setUploadProgress(0);

      const response = await uploadAndAnalyzePdf(
        selectedFile,
        (percent) => {
          setUploadProgress(percent);
          if (percent === 100) {
            setStatus('processing');
          }
        }
      );

      if (response.success) {
        setResult(response.data);
        setStatus('done');
      } else {
        throw new Error(response.error || 'Processing failed.');
      }

    } catch (err) {
      const message = err.response?.data?.error
        || err.message
        || 'An unexpected error occurred. Please try again.';

      setError(message);
      setStatus('error');
    }
  }, [selectedFile, validateFile]);

  /**
   * Resets everything back to the initial state.
   */
  const reset = useCallback(() => {
    setSelectedFile(null);
    setUploadProgress(0);
    setStatus('idle');
    setResult(null);
    setError(null);
  }, []);

  return {
    selectedFile,
    uploadProgress,
    status,
    result,
    error,
    handleFileSelect,
    processFile,
    reset,
    isLoading: status === 'uploading' || status === 'processing',
  };
}
