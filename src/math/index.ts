export * from './rational';
export * from './rng';
export * from './parse';
export * from './item';
export { MVP_GENERATORS } from './generators/arithmetic';
export { D2_GENERATORS } from './generators/d2';
export { D1_MORE_GENERATORS } from './generators/d1more';
export { D2_MORE_GENERATORS } from './generators/d2more';

import { MVP_GENERATORS } from './generators/arithmetic';
import { D2_GENERATORS } from './generators/d2';
import { D1_MORE_GENERATORS } from './generators/d1more';
import { D2_MORE_GENERATORS } from './generators/d2more';
import type { Generator } from './item';

export const ALL_GENERATORS: readonly Generator[] = [
  ...MVP_GENERATORS,
  ...D2_GENERATORS,
  ...D1_MORE_GENERATORS,
  ...D2_MORE_GENERATORS,
];

export function getGenerator(id: string): Generator {
  const g = ALL_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`unknown generator: ${id}`);
  return g;
}
