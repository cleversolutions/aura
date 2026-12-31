// Edge functions import their packages by URL (`npm:`, `jsr:`), so neither package-lock.json nor
// `npm audit` covers them. This checks that each import names an exact version, and that npm
// packages the workspace also uses are on the version in package-lock.json, which is audited.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const functions = join(root, 'supabase/functions');
const { packages } = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
const specifier = /['"](npm|jsr):\/?((?:@[^/'"@]+\/)?[^/'"@]+)(?:@([^/'"]+))?[^'"]*['"]/g;

const problems = [];
let checked = 0;
for (const file of readdirSync(functions, { recursive: true })) {
  if (!file.endsWith('.ts')) continue;
  for (const [, registry, name, version] of readFileSync(join(functions, file), 'utf8').matchAll(specifier)) {
    checked++;
    const where = `supabase/functions/${file}: ${registry}:${name}@${version ?? '(none)'}`;
    const locked = registry === 'npm' ? packages[`node_modules/${name}`]?.version : undefined;
    if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version ?? '')) problems.push(`${where} is not an exact version`);
    else if (locked && locked !== version) problems.push(`${where} differs from package-lock.json (${locked})`);
  }
}

if (!checked) problems.push('No npm: or jsr: imports found; has supabase/functions moved?');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${checked} edge function imports are pinned and match package-lock.json.`);
