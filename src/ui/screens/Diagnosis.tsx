import type { Diagnosis } from '../../pedagogy/diagnose';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';

interface Props {
  diagnosis: Diagnosis;
  onPractice?: (skillIds: string[]) => void;
}

/** End-of-session diagnosis: likely causes of errors and what to practise next (B-027/B-028). */
export function DiagnosisPanel({ diagnosis, onPractice }: Props) {
  const d = t.diagnosis;
  return (
    <section class="card diagnosis" data-testid="diagnosis">
      <h3>{d.title}</h3>
      {diagnosis.findings.length === 0 && <p class="ok">{d.none}</p>}
      {diagnosis.findings.map((f) => {
        const cause = d.causes[f.cause]!;
        const tip = d.tips[f.topTag ?? f.cause];
        return (
          <div class="finding" key={f.cause} data-testid={`finding-${f.cause}`}>
            <div class="row between">
              <strong>{cause.title}</strong>
              <span class="muted small">{f.cause === 'speed' ? '' : d.items(f.count)}</span>
            </div>
            <p class="small">{cause.why}</p>
            {f.examples.length > 0 && (
              <p class="small muted">
                {d.examples}:{' '}
                {f.examples.map((e, i) => (
                  <span key={e}>
                    {i > 0 && ', '}
                    <span class="math" dir="ltr">
                      {e}
                    </span>
                  </span>
                ))}
              </p>
            )}
            {tip && <p class="small tip">💡 {tip}</p>}
            <div class="row wrap small muted">{f.skillIds.map((s) => getSkill(s).name).join(' · ')}</div>
            {onPractice && (
              <button type="button" onClick={() => onPractice(f.skillIds)}>
                {d.practice}
              </button>
            )}
          </div>
        );
      })}
      {diagnosis.unclassified > 0 && <p class="small muted">{d.unclassified(diagnosis.unclassified)}</p>}
    </section>
  );
}
