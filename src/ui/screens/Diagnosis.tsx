import { RECURRING_MIN, type Diagnosis, type Evidence, type Finding } from '../../pedagogy/diagnose';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';
import { MathText } from './MathText';

interface Props {
  diagnosis: Diagnosis;
  onPractice?: (skillIds: string[]) => void;
  onLesson?: (skillId: string) => void;
}

const SHOWN = 4;

function EvidenceLine({ e }: { e: Evidence }) {
  const explain = t.diagnosis.explain[e.tag];
  return (
    <li>
      <span class="math" dir="ltr">
        {e.prompt}
      </span>
      {' · '}
      <MathText text={explain ? explain(e.given, e.detail) : t.diagnosis.unclassifiedItem(e.given)} />
      {e.selfCorrected && <span class="muted"> ✓</span>}
    </li>
  );
}

function EvidenceList({ list }: { list: Evidence[] }) {
  if (list.length === 0) return null;
  return (
    <ul class="evidence small" data-testid="evidence">
      {list.slice(0, SHOWN).map((e, i) => (
        <EvidenceLine e={e} key={i} />
      ))}
      {list.length > SHOWN && <li class="muted">{t.diagnosis.andMore(list.length - SHOWN)}</li>}
    </ul>
  );
}

function nextStepText(f: Finding): string {
  const n = t.diagnosis.nextStep;
  switch (f.nextStep) {
    case 'lesson':
      return f.lessonSkillId ? n.lesson(getSkill(f.lessonSkillId).name) : n.lessonNoSkill;
    case 'drill':
      return n.drill([...new Set(f.evidence.map((e) => e.prompt))].join(', '));
    case 'slow_down':
      return n.slow_down;
    case 'fluency':
      return n.fluency;
  }
}

/** End-of-session diagnosis: what happened in this session, why, and the next step (B-027/B-028). */
export function DiagnosisPanel({ diagnosis, onPractice, onLesson }: Props) {
  const d = t.diagnosis;
  const main = diagnosis.findings[0];
  return (
    <section class="card diagnosis" data-testid="diagnosis">
      <h3>{d.title}</h3>
      {diagnosis.findings.length === 0 && <p class="ok">{d.none}</p>}
      {main && main.cause !== 'speed' && (
        <p data-testid="headline">
          <strong>{d.headline(d.causes[main.cause]!.title, main.count, diagnosis.wrongItems)}</strong>
        </p>
      )}
      {diagnosis.findings.map((f) => {
        const cause = d.causes[f.cause]!;
        const tip = d.tips[f.topTag ?? f.cause];
        return (
          <div class="finding" key={f.cause} data-testid={`finding-${f.cause}`}>
            <div class="row between">
              <strong>{cause.title}</strong>
              <span class="muted small">{f.cause === 'speed' ? '' : d.items(f.count)}</span>
            </div>
            <p class="small">
              <MathText text={cause.why} />
            </p>
            {f.evidence.length > 0 && (
              <>
                <p class="small muted">{d.whatHappened}:</p>
                <EvidenceList list={f.evidence} />
                <p class="small" data-testid="self-corrected">
                  {d.selfCorrected(f.selfCorrected, f.count)}
                </p>
              </>
            )}
            {f.slow && (
              <ul class="evidence small">
                {f.slow.map((s) => (
                  <li key={s.skillId}>
                    {d.slowSkill(getSkill(s.skillId).name, t.seconds(s.medianMs), t.seconds(s.targetMs))}
                  </li>
                ))}
              </ul>
            )}
            {f.recurring >= RECURRING_MIN && (
              <p class="small warn" data-testid="recurring">
                {d.recurring(f.recurring)}
              </p>
            )}
            {tip && (
              <p class="small tip">
                💡 <MathText text={tip} />
              </p>
            )}
            <p class="small next-step" data-testid="next-step">
              <MathText text={nextStepText(f)} />
            </p>
            <div class="row wrap">
              {onLesson && f.nextStep === 'lesson' && f.lessonSkillId && (
                <button type="button" onClick={() => onLesson(f.lessonSkillId!)}>
                  {d.openLesson}
                </button>
              )}
              {onPractice && (
                <button type="button" onClick={() => onPractice(f.skillIds)}>
                  {d.practice}
                </button>
              )}
            </div>
          </div>
        );
      })}
      {diagnosis.unclassified > 0 && (
        <>
          <p class="small muted">{d.unclassified(diagnosis.unclassified)}</p>
          <EvidenceList list={diagnosis.unclassifiedItems} />
        </>
      )}
    </section>
  );
}
