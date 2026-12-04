import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const stretchesPath = fileURLToPath(
  new URL('../packages/content/stretches.json', import.meta.url),
);

const stretches: unknown = JSON.parse(readFileSync(stretchesPath, 'utf8'));

if (!Array.isArray(stretches)) {
  console.error('stretches.json must be a JSON array');
  process.exit(1);
}

console.log(`Content OK: ${stretches.length} stretches`);
