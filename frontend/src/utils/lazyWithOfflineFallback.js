import { lazy } from 'react';

const isChunkLoadError = (error) =>
  error?.message?.includes('Failed to fetch dynamically imported module') ||
  error?.message?.includes('Importing a module script failed') ||
  error?.name === 'ChunkLoadError';

export function lazyWithOfflineFallback(importFn) {
  return lazy(async () => {
    try {
      return await importFn();
    } catch (error) {
      if (!navigator.onLine || isChunkLoadError(error)) {
        const { default: OfflineRouteFallback } = await import(
          '@/components/common/OfflineRouteFallback'
        );
        return { default: OfflineRouteFallback };
      }
      throw error;
    }
  });
}
