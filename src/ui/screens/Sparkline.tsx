/** Tiny LTR line of median times (lower is better), with the target as a dashed line. */
export function Sparkline({
  values,
  target,
  label,
}: {
  values: (number | null)[];
  target: number;
  label: string;
}) {
  const pts = values
    .map((v, i) => [i, v] as const)
    .filter((p): p is readonly [number, number] => p[1] !== null);
  if (pts.length < 2) return <span class="muted">—</span>;
  const w = 64;
  const h = 28;
  const max = Math.max(target, ...pts.map((p) => p[1])) * 1.1;
  const x = (i: number) => (values.length === 1 ? 0 : (i / (values.length - 1)) * w);
  const y = (v: number) => h - (v / max) * h;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} dir="ltr" class="spark">
      <line x1={0} x2={w} y1={y(target)} y2={y(target)} class="spark-target" />
      <polyline points={pts.map(([i, v]) => `${x(i)},${y(v)}`).join(' ')} class="spark-line" />
    </svg>
  );
}
