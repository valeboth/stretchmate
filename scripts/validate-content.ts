import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stretchesSchema, type Stretch } from '@stretchmate/content/schema';
import { ZONE_IDS } from '@stretchmate/content';

const V1_TARGETS = {
  total: 80,
  staticPerZone: 3,
  dynamicPerZone: 2,
  desk: 10,
  noEquipmentShare: 0.6,
};

const path = fileURLToPath(new URL('../packages/content/stretches.json', import.meta.url));
const parsed = stretchesSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')));

if (!parsed.success) {
  for (const issue of parsed.error.issues) {
    console.error(`✗ stretches.json [${issue.path.join('.')}] ${issue.message}`);
  }
  process.exit(1);
}

const stretches: Stretch[] = parsed.data;
console.log(`✓ ${stretches.length} stretches valid`);

const gaps: string[] = [];
if (stretches.length < V1_TARGETS.total) gaps.push(`${stretches.length}/${V1_TARGETS.total} exercises`);
for (const zone of ZONE_IDS) {
  const forZone = stretches.filter((s) => s.zones.primary.includes(zone));
  const st = forZone.filter((s) => s.kind === 'static').length;
  const dy = forZone.filter((s) => s.kind === 'dynamic').length;
  if (st < V1_TARGETS.staticPerZone || dy < V1_TARGETS.dynamicPerZone)
    gaps.push(`${zone}: ${st} static, ${dy} dynamic`);
}
const desk = stretches.filter((s) => s.modes.includes('desk')).length;
if (desk < V1_TARGETS.desk) gaps.push(`desk: ${desk}/${V1_TARGETS.desk}`);
const noEq = stretches.filter((s) => s.equipment.length === 0).length;
if (stretches.length > 0 && noEq / stretches.length < V1_TARGETS.noEquipmentShare)
  gaps.push(`no-equipment share ${Math.round((100 * noEq) / stretches.length)}%`);

if (gaps.length > 0) {
  console.log('v1 content targets not met yet (informational, does not fail the build):');
  for (const gap of gaps) console.log(`  - ${gap}`);
}
