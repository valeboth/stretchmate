let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function request(): Promise<void> {
  if (!('wakeLock' in navigator) || sentinel) return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
  } catch {
    sentinel = null;
  }
}

export function acquireWakeLock(): void {
  wanted = true;
  void request();
}

export function releaseWakeLock(): void {
  wanted = false;
  void sentinel?.release();
  sentinel = null;
}

// The browser drops the lock when the page is hidden; take it back if the timer is still running.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wanted) void request();
});
