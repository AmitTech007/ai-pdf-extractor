import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Uploads a PDF file to the backend and returns the AI analysis result.
 *
 * @param {File}     file             - The PDF File object from the input
 * @param {Function} onUploadProgress - Callback for Axios upload progress events
 * @returns {Promise<object>}          - The parsed AI result from the server
 */
export async function uploadAndAnalyzePdf(file, onUploadProgress) {
  const formData = new FormData();
  formData.append('pdf', file);

  const response = await axios.post(
    `${API_BASE_URL}/process-pdf`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onUploadProgress(percent);
        }
      },
      timeout: 120000,
    }
  );

  return response.data;
}
