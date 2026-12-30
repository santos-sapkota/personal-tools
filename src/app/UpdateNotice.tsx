import { useEffect } from 'react';
import { useToast } from '../shared/components/Toast';

/** Keeps the app available offline, and offers new versions when there are any. */
export function UpdateNotice() {
  const showToast = useToast();

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let isUpdating = false;

    const offer = (worker: ServiceWorker | null) => {
      const isFirstVisit = !navigator.serviceWorker.controller;
      if (!worker || isFirstVisit) return;
      showToast({
        message: 'A new version is ready.',
        stays: true,
        action: {
          label: 'Update',
          run: () => {
            isUpdating = true;
            worker.postMessage('go');
          },
        },
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (isUpdating) location.reload();
    });
    navigator.serviceWorker
      .register(import.meta.env.BASE_URL + 'sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        offer(registration.waiting);
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed') offer(registration.waiting);
          });
        });
      })
      .catch((error) => console.warn('Offline use is off.', error));
  }, [showToast]);

  return null;
}
