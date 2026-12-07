import { useCallback, useEffect, useRef, useState } from 'react';

export type TimerState = 'idle' | 'running' | 'paused' | 'done';

// Counts down from a target timestamp instead of ticking, so background throttling never slows it down.
export function useTimer(durationSec: number, onFinish: () => void) {
  const [state, setState] = useState<TimerState>('idle');
  const [remainingMs, setRemainingMs] = useState(durationSec * 1000);
  const endsAt = useRef(0);
  const pausedRemaining = useRef(durationSec * 1000);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const reset = useCallback((seconds: number) => {
    pausedRemaining.current = seconds * 1000;
    setRemainingMs(seconds * 1000);
    setState('idle');
  }, []);

  const start = useCallback(() => {
    endsAt.current = performance.now() + pausedRemaining.current;
    setState('running');
  }, []);

  const pause = useCallback(() => {
    pausedRemaining.current = Math.max(0, endsAt.current - performance.now());
    setRemainingMs(pausedRemaining.current);
    setState('paused');
  }, []);

  useEffect(() => {
    if (state !== 'running') return;
    let frame = 0;
    let finished = false;

    const tick = () => {
      if (finished) return;
      const left = endsAt.current - performance.now();
      if (left <= 0) {
        finished = true;
        setRemainingMs(0);
        setState('done');
        onFinishRef.current();
        return;
      }
      setRemainingMs(left);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    // requestAnimationFrame stops while hidden; the timeout and visibility handler still end the timer on time.
    const timeout = window.setTimeout(tick, Math.max(0, endsAt.current - performance.now()) + 20);
    document.addEventListener('visibilitychange', tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [state]);

  return { state, remainingMs, start, pause, resume: start, reset };
}
