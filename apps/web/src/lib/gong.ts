import gongUrl from '../assets/gong.mp3';

type NavigatorWithAudioSession = Navigator & { audioSession?: { type: string } };

let context: AudioContext | undefined;
let buffer: AudioBuffer | undefined;
let loading: Promise<void> | undefined;

export function preloadGong(): void {
  context ??= new AudioContext();
  const ctx = context;
  loading ??= fetch(gongUrl)
    .then((res) => res.arrayBuffer())
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => {
      buffer = decoded;
    })
    .catch(() => {
      loading = undefined;
    });
}

// Must run inside a user gesture (the Start tap): iOS keeps the audio context suspended until then.
export async function unlockAudio(): Promise<void> {
  preloadGong();
  const session = (navigator as NavigatorWithAudioSession).audioSession;
  if (session) session.type = 'playback';
  if (context?.state === 'suspended') await context.resume().catch(() => {});
}

export function playGong(): void {
  if (!context || !buffer) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
}
