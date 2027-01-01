import { auth } from '../lib/firebase';
import { getAdminSessionToken } from './adminSession';

export interface UploadResult {
  url?: string;
  filename?: string;
  fileKey?: string;
  fileName?: string;
  contentType?: string;
  originalName?: string;
  size: number;
  mimeType?: string;
}

/**
 * Compresses large JPG/PNG/WEBP images in the browser so uploads stay fast and well under
 * serverless request body limits (e.g., Vercel's 4.5 MB cap) while remaining crisp.
 */
async function prepareUploadFile(file: File): Promise<File> {
  const compressible =
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp';
  if (!compressible || file.size < 350 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export async function uploadFileWithProgress(
  endpoint: string,
  file: File,
  onProgress: (percent: number) => void,
  requireAuthHeader = false
): Promise<UploadResult> {
  let token: string | null = getAdminSessionToken();
  if (!token) {
    await auth.authStateReady();
    if (auth.currentUser) {
      token = await auth.currentUser.getIdToken();
    } else if (requireAuthHeader) {
      throw new Error('Please unlock the Admin Panel or sign in first.');
    }
  }

  const readyFile =
    endpoint === '/api/uploads/media' || endpoint === '/api/uploads/proof'
      ? await prepareUploadFile(file)
      : file;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(data as UploadResult);
        } else {
          reject(new Error(data.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(
          new Error(
            xhr.status === 413
              ? 'Image is too large for the server. Please pick a smaller image (under 4 MB).'
              : `Upload failed (${xhr.status}).`
          )
        );
      }
    };

    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    const formData = new FormData();
    formData.append('file', readyFile);
    xhr.send(formData);
  });
}
