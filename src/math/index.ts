export * from './rational';
export * from './rng';
export * from './parse';
export * from './item';
export { MVP_GENERATORS } from './generators/arithmetic';

import { MVP_GENERATORS } from './generators/arithmetic';
import type { Generator } from './item';

export function getGenerator(id: string): Generator {
  const g = MVP_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`unknown generator: ${id}`);
  return g;
}
