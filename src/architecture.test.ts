import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Module boundaries (Architecture §2) and determinism rules (CLAUDE.md), checked on source text. */
const ENGINES = ['math', 'curriculum', 'pedagogy', 'adaptive', 'analytics', 'storage'];
const root = join(__dirname);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

describe.each(ENGINES)('engine %s', (engine) => {
  const sources = files(join(root, engine)).map((f) => [f, readFileSync(f, 'utf8')] as const);

  it('does not import ui or app', () => {
    for (const [f, src] of sources) expect(src, f).not.toMatch(/from ['"][./]*\/(ui|app)\//);
  });

  it.runIf(engine !== 'storage')('uses no wall clock or Math.random', () => {
    for (const [f, src] of sources) expect(src, f).not.toMatch(/Math\.random|Date\.now|new Date\(/);
  });
});
