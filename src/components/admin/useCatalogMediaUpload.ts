import { useState, useCallback } from 'react';
import { apiRequest, apiUploadFile } from '../../services/apiClient';
import { MediaUploadFeedback } from './adminTypes';

interface UploadOptions {
  target: string;
  label?: string;
  previousUrl?: string;
  docId?: string;
  onUploaded: (imageUrl: string) => void;
}

export function useCatalogMediaUpload() {
  const [uploadingMediaTarget, setUploadingMediaTarget] = useState<string | null>(null);
  const [mediaUploadStatus, setMediaUploadStatus] = useState<MediaUploadFeedback | null>(null);
  const [sessionUploadedUrls, setSessionUploadedUrls] = useState<string[]>([]);

  const deleteManagedDraftUrl = useCallback(
    async (url: string, docId?: string) => {
      if (!url.startsWith('/uploads/products/') || !sessionUploadedUrls.includes(url)) {
        return;
      }
      try {
        await apiRequest('/api/media/products/delete', {
          method: 'POST',
          body: { imageUrl: url, docId: docId || '' },
          requireAuth: true,
        });
      } catch {
        // Best-effort draft cleanup; server cleanup also prunes unreferenced files.
      } finally {
        setSessionUploadedUrls((prev) => prev.filter((u) => u !== url));
      }
    },
    [sessionUploadedUrls]
  );

  const cleanupSessionDrafts = useCallback(
    (docId?: string) => {
      const drafts = [...sessionUploadedUrls];
      drafts.forEach((url) => {
        void deleteManagedDraftUrl(url, docId);
      });
      setMediaUploadStatus(null);
    },
    [sessionUploadedUrls, deleteManagedDraftUrl]
  );

  const resetSessionUploads = useCallback(() => {
    setSessionUploadedUrls([]);
    setMediaUploadStatus(null);
  }, []);

  const uploadCatalogImageFile = useCallback(
    async (file: File | undefined, opts: UploadOptions) => {
      if (!file) return;
      setMediaUploadStatus(null);

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        setMediaUploadStatus({
          type: 'error',
          text: 'Only JPEG, PNG, and WebP images are allowed.',
        });
        return;
      }

      if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
        setMediaUploadStatus({
          type: 'error',
          text: 'Image file size must be under 5 MB.',
        });
        return;
      }

      setUploadingMediaTarget(opts.target);
      try {
        const formData = new FormData();
        formData.append('image', file);
        formData.append('label', opts.label || 'catalog');
        if (opts.docId) {
          formData.append('docId', opts.docId);
        }
        if (opts.previousUrl && opts.previousUrl.startsWith('/uploads/products/')) {
          formData.append('previousUrl', opts.previousUrl);
          if (sessionUploadedUrls.includes(opts.previousUrl)) {
            formData.append('replacePrevious', 'true');
          }
        }

        const data = await apiUploadFile<{
          success: boolean;
          imageUrl: string;
          width?: number;
          height?: number;
          sizeBytes?: number;
          format?: string;
        }>('/api/media/products', formData, true);

        setSessionUploadedUrls((prev) => [
          ...prev.filter((u) => u !== opts.previousUrl || !prev.includes(u)),
          data.imageUrl,
        ]);
        opts.onUploaded(data.imageUrl);

        const dims = data.width && data.height ? `${data.width}×${data.height}px` : '';
        const kb = data.sizeBytes ? `${(data.sizeBytes / 1024).toFixed(1)} KB` : '';
        const details = [data.format?.toUpperCase(), dims, kb].filter(Boolean).join(' • ');
        setMediaUploadStatus({
          type: 'success',
          text: details
            ? `Uploaded (${details}): ${data.imageUrl}`
            : `Uploaded: ${data.imageUrl}`,
        });
      } catch (err) {
        setMediaUploadStatus({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to upload image.',
        });
      } finally {
        setUploadingMediaTarget(null);
      }
    },
    [sessionUploadedUrls]
  );

  return {
    uploadingMediaTarget,
    mediaUploadStatus,
    setMediaUploadStatus,
    uploadCatalogImageFile,
    deleteManagedDraftUrl,
    cleanupSessionDrafts,
    resetSessionUploads,
  };
}
