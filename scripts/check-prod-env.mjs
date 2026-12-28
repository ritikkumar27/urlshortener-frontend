import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateProductionApiUrl } from '../src/lib/env-guard.ts';

function readEnvFileVar(filePath: string, key: string): string | undefined {
  if (!existsSync(filePath)) return undefined;
  const content = readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const k = line.slice(0, eqIndex).trim();
    if (k !== key) continue;
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  return undefined;
}

if (process.env.ALLOW_INSECURE_LOCAL_BUILD === 'true') {
  console.warn('⚠️  ALLOW_INSECURE_LOCAL_BUILD=true set; skipping production PUBLIC_API_URL guard.');
  process.exit(0);
}

const cwd = process.cwd();
const resolvedApiUrl =
  process.env.PUBLIC_API_URL ??
  readEnvFileVar(resolve(cwd, '.env.production'), 'PUBLIC_API_URL') ??
  readEnvFileVar(resolve(cwd, '.env.local'), 'PUBLIC_API_URL') ??
  readEnvFileVar(resolve(cwd, '.env'), 'PUBLIC_API_URL');

try {
  const validUrl = validateProductionApiUrl(resolvedApiUrl);
  console.log(`✅ Verified production PUBLIC_API_URL=${validUrl}`);
} catch (err) {
  console.error(`❌ Refusing production frontend build: ${err instanceof Error ? err.message : String(err)}`);
  console.error('   Set PUBLIC_API_URL=https://your-api-domain/api/v1 before building, or use "pnpm build:local" for local preview.');
  process.exit(1);
}
