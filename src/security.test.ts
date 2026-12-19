import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CSP } from '../vite.config';

/**
 * Security guard (see docs/SECURITY.md). Fails the build if application code gains a way to send
 * data off the device, run dynamic code, or inject raw HTML.
 */
const root = join(__dirname);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p) ? [p] : [];
  });
}

const extra = [
  '../index.html',
  '../vite.config.ts',
  ...readdirSync(join(root, '../public')).map((f) => `../public/${f}`),
];
const sources = [
  ...files(root).map((f) => [f.slice(root.length + 1), readFileSync(f, 'utf8')] as const),
  ...extra.map((f) => [f, readFileSync(join(root, f), 'utf8')] as const),
];

const FORBIDDEN: [string, RegExp][] = [
  ['network: fetch', /\bfetch\s*\(/],
  ['network: XMLHttpRequest', /XMLHttpRequest/],
  ['network: WebSocket', /WebSocket/],
  ['network: EventSource', /EventSource/],
  ['network: sendBeacon', /sendBeacon/],
  ['external URL', /https?:\/\/(?!www\.w3\.org)/],
  ['dynamic code: eval', /\beval\s*\(/],
  ['dynamic code: new Function', /new\s+Function\s*\(/],
  ['raw HTML: dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
  ['raw HTML: innerHTML', /\.innerHTML\s*=/],
  ['persistent storage outside IndexedDB: localStorage', /localStorage|sessionStorage|document\.cookie/],
];

describe('security guard', () => {
  it.each(FORBIDDEN)('application code has no %s', (_, pattern) => {
    const hits = sources.filter(([, src]) => pattern.test(src)).map(([f]) => f);
    expect(hits).toEqual([]);
  });

  it('CSP only allows our own origin for code, styles and connections', () => {
    const directives = Object.fromEntries(
      CSP.split(';').map((d) => {
        const [name, ...values] = d.trim().split(/\s+/);
        return [name!, values];
      }),
    );
    for (const d of ['default-src', 'script-src', 'style-src', 'connect-src'])
      expect(directives[d], d).toEqual(["'self'"]);
    expect(directives['object-src']).toEqual(["'none'"]);
    expect(directives['form-action']).toEqual(["'none'"]);
    expect(CSP).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
  });

  it('runtime dependencies are limited to the approved list', () => {
    const pkg = JSON.parse(readFileSync(join(root, '..', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['idb', 'preact']);
  });
});
