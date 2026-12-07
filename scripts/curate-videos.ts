import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import type { Stretch } from '@stretchmate/content';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STRETCHES = `${ROOT}packages/content/stretches.json`;
const API = 'https://www.googleapis.com/youtube/v3';
const CANDIDATES = 5;

function loadApiKey(): string {
  const envFile = `${ROOT}.env`;
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, 'utf8').split('\n')) {
      const match = /^\s*YOUTUBE_API_KEY\s*=\s*(.+?)\s*$/.exec(line);
      if (match) return match[1]!.replace(/^["']|["']$/g, '');
    }
  }
  if (process.env.YOUTUBE_API_KEY) return process.env.YOUTUBE_API_KEY;
  throw new Error('Set YOUTUBE_API_KEY in .env at the repo root (see .env.example).');
}

function isoDurationToSec(iso: string): number {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

type Candidate = { id: string; title: string; channel: string; durationSec: number; embeddable: boolean };

async function youtube<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const url = `${API}/${path}?${new URLSearchParams({ ...params, key })}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`YouTube API ${path} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

async function findCandidates(stretch: Stretch, key: string): Promise<Candidate[]> {
  const search = await youtube<{ items: { id: { videoId: string }; snippet: { title: string; channelTitle: string } }[] }>(
    'search',
    {
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      maxResults: String(CANDIDATES),
      q: `${stretch.name.en} stretch how to`,
    },
    key,
  );
  if (search.items.length === 0) return [];
  const details = await youtube<{ items: { id: string; contentDetails: { duration: string }; status: { embeddable: boolean } }[] }>(
    'videos',
    { part: 'contentDetails,status', id: search.items.map((i) => i.id.videoId).join(',') },
    key,
  );
  const byId = new Map(details.items.map((d) => [d.id, d]));
  return search.items.map((i) => ({
    id: i.id.videoId,
    title: i.snippet.title,
    channel: i.snippet.channelTitle,
    durationSec: isoDurationToSec(byId.get(i.id.videoId)?.contentDetails.duration ?? ''),
    embeddable: byId.get(i.id.videoId)?.status.embeddable ?? false,
  }));
}

function save(stretches: Stretch[]) {
  writeFileSync(STRETCHES, `${JSON.stringify(stretches, null, 2)}\n`);
}

async function main() {
  const key = loadApiKey();
  const stretches = JSON.parse(readFileSync(STRETCHES, 'utf8')) as Stretch[];
  const ids = process.argv.slice(2);
  const unknown = ids.filter((id) => !stretches.some((s) => s.id === id));
  if (unknown.length > 0) throw new Error(`Unknown exercise ids: ${unknown.join(', ')}`);
  const todo = ids.length > 0 ? stretches.filter((s) => ids.includes(s.id)) : stretches.filter((s) => s.video === null);

  console.log(`${todo.length} exerciții de curatoriat (fiecare căutare costă 100 din cele 10.000 de unități zilnice).`);
  console.log('Criterii: video scurt (sub 3 minute) sau o porțiune clară dintr-unul lung, demonstrație vizibilă din profil, fără intro lung.\n');

  const rl = createInterface({ input: process.stdin, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  // Reading line by line also works when answers are piped in, unlike rl.question().
  const ask = async (prompt: string) => {
    process.stdout.write(prompt);
    const next = await lines.next();
    return next.done ? 'q' : String(next.value);
  };
  try {
    for (const [n, stretch] of todo.entries()) {
      console.log(`\n[${n + 1}/${todo.length}] ${stretch.name.en} (${stretch.id})`);
      const candidates = await findCandidates(stretch, key);
      if (candidates.length === 0) {
        console.log('  Niciun rezultat.');
        continue;
      }
      candidates.forEach((c, i) =>
        console.log(
          `  ${i + 1}) ${c.title}\n     ${c.channel} · ${clock(c.durationSec)}${c.embeddable ? '' : ' · NU se poate încorpora'} · https://youtu.be/${c.id}`,
        ),
      );

      const answer = (await ask('Alege 1-5, s = sari, q = ieșire: ')).trim().toLowerCase();
      if (answer === 'q') break;
      const choice = candidates[Number(answer) - 1];
      if (!choice) continue;

      const startAnswer = (await ask('  Secunda de start [0]: ')).trim();
      const endAnswer = (await ask(`  Secunda de final [${choice.durationSec}]: `)).trim();
      const start = startAnswer ? Number(startAnswer) : 0;
      const end = endAnswer ? Number(endAnswer) : choice.durationSec;
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) {
        console.log('  Interval invalid, sar peste exercițiu.');
        continue;
      }

      stretch.video = { youtubeId: choice.id, start, end, status: 'ok', checkedAt: new Date().toISOString().slice(0, 10) };
      save(stretches);
      console.log(`  Salvat: ${choice.id} (${clock(start)}–${clock(end)}).`);
    }
  } finally {
    rl.close();
  }
  console.log('\nGata. Rulează `pnpm validate`, apoi fă commit și deploy ca video-urile să apară în aplicație.');
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
