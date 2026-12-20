export * from './rational';
export * from './rng';
export * from './parse';
export * from './item';
export { MVP_GENERATORS } from './generators/arithmetic';
export { D2_GENERATORS } from './generators/d2';

import { MVP_GENERATORS } from './generators/arithmetic';
import { D2_GENERATORS } from './generators/d2';
import type { Generator } from './item';

export const ALL_GENERATORS: readonly Generator[] = [...MVP_GENERATORS, ...D2_GENERATORS];

export function getGenerator(id: string): Generator {
  const g = ALL_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`unknown generator: ${id}`);
  return g;
}
