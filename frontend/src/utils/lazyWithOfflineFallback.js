import { lazy } from 'react';
import { reloadOnce } from '@/utils/reloadOnce';

const isChunkLoadError = (error) =>
  error?.message?.includes('Failed to fetch dynamically imported module') ||
  error?.message?.includes('Importing a module script failed') ||
  error?.name === 'ChunkLoadError';

export function lazyWithOfflineFallback(importFn) {
  return lazy(async () => {
    try {
      return await importFn();
    } catch (error) {
      // online but the file is gone (new deploy): reload and wait for it
      if (navigator.onLine && isChunkLoadError(error) && reloadOnce()) return new Promise(() => {});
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
