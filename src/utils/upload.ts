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
        reject(new Error('Upload response could not be read.'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}
