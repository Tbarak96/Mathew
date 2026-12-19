import { t } from '../strings';

/** Back button that floats at the bottom of the viewport, so it is reachable while scrolling (B-046). */
export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button class="back-fab" onClick={onBack}>
      <span aria-hidden="true">→ </span>
      {t.back}
    </button>
  );
}
