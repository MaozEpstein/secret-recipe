/**
 * Stores the app on the device and brings in new versions. A version that is ready takes over when the app is
 * opened, or when it is brought back to the front at the home screen. A recipe on screen is never interrupted.
 */
export function keepOnDevice(isBusy: () => boolean) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  let reloading = false;
  const takeOver = (waiting: ServiceWorker) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
    waiting.postMessage('take-over');
  };

  navigator.serviceWorker.register('/sw.js').then(registration => {
    if (registration.waiting && navigator.serviceWorker.controller) takeOver(registration.waiting);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (registration.waiting && navigator.serviceWorker.controller && !isBusy()) takeOver(registration.waiting);
      else registration.update().catch(() => { /* offline: the stored version keeps working */ });
    });
  }).catch(() => { /* the app works without it, only not offline */ });

  // Asks the browser not to clear what is stored when the device is short of space.
  navigator.storage?.persist?.().catch(() => {});
}
