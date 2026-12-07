export function vibrate(ms = 300): void {
  if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
}
