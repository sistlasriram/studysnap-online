import { auth } from './firebase';

export interface UploadedFileResult {
  url: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

async function uploadToEndpoint(
  endpoint: '/api/uploads/material' | '/api/uploads/video' | '/api/uploads/attachment',
  file: File,
): Promise<UploadedFileResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to upload files.');
  }
  const idToken = await user.getIdToken();
  const form = new FormData();
  form.append('file', file);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: form,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Upload failed (${res.status})`);
  }
  return data as UploadedFileResult;
}

export function uploadMaterialFile(file: File): Promise<UploadedFileResult> {
  return uploadToEndpoint('/api/uploads/material', file);
}

export function uploadVideoFile(file: File): Promise<UploadedFileResult> {
  return uploadToEndpoint('/api/uploads/video', file);
}

export function uploadChatAttachment(file: File): Promise<UploadedFileResult> {
  return uploadToEndpoint('/api/uploads/attachment', file);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
