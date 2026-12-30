/**
 * Stores the app on the device and brings in new versions. A version that is ready takes over when the app is
 * opened, or when it is brought back to the front at the home screen. A recipe on screen is never interrupted.
 */
export function keepOnDevice(isBusy: () => boolean) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  // A new version may also be let in by another window. This one follows as soon as nothing is in the middle here.
  let had = Boolean(navigator.serviceWorker.controller), asked = false, late = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; } // the first visit: this is the same version
    if (asked || !isBusy()) window.location.reload(); else late = true;
  });
  window.addEventListener('hashchange', () => { if (late && !isBusy()) window.location.reload(); });
  const takeOver = (waiting: ServiceWorker) => { asked = true; waiting.postMessage('take-over'); };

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
