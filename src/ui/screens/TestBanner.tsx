import { t } from '../strings';

/** Shown on every screen of a test session: nothing here is saved or counted. */
export function TestBanner() {
  return (
    <p class="test-banner" role="note" data-testid="test-banner">
      {t.test.banner}
    </p>
  );
}
