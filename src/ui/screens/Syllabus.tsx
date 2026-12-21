import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { loadProgress } from '../../app/progress';
import { systemClock } from '../env';
import { UNLOCK_ACCURACY, isAccurate, isOnPace, meetsUnlock, type SkillProgress } from '../../adaptive/model';
import { SYLLABUS } from '../../curriculum/syllabus';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';
import { BackButton } from './BackButton';

const ACC = Math.round(UNLOCK_ACCURACY * 100);

function SkillRow({ p, onLesson }: { p: SkillProgress; onLesson: (id: string) => void }) {
  const skill = getSkill(p.skillId);
  const m = p.measures;
  return (
    <li class={`skill-row state-${p.state}`} data-testid={`skill-${p.skillId}`}>
      <div class="row between">
        <span>
          {skill.name}{' '}
          <span class="math muted small" dir="ltr">
            {skill.example}
          </span>
        </span>
        <span class={`badge badge-${p.state}`}>{t.syllabus.states[p.state]}</span>
      </div>
      <div class="row wrap small measures">
        <span data-testid="accuracy">
          {t.syllabus.accuracy}{' '}
          <b class={m ? (isAccurate(m) ? 'ok' : 'warn') : 'muted'}>{t.percent(m?.accuracy ?? null)}</b>
        </span>
        <span data-testid="pace">
          {t.syllabus.pace}{' '}
          <b class={m ? (isOnPace(m) ? 'ok' : 'warn') : 'muted'}>{t.seconds(m?.medianCorrectMs ?? null)}</b>
          <span class="muted">
            {' '}
            / {t.syllabus.target} {t.seconds(skill.targetMedianMs)}
          </span>
        </span>
        <span class="muted">{t.syllabus.items(p.items)}</span>
        <button class="link small lesson-link" onClick={() => onLesson(p.skillId)}>
          {t.lesson.open}
        </button>
      </div>
      {p.awaitingRetention && (
        <p class="hint small" data-testid="awaiting-retention">
          {t.syllabus.awaitingRetention}
        </p>
      )}
      {p.state === 'needs_refresh' && (
        <p class="hint small" data-testid="needs-refresh">
          {t.syllabus.needsRefresh(p.refreshAfterDays)}
        </p>
      )}
      {p.state === 'locked' && (
        <p class="hint small">
          {t.syllabus.blockedBy(ACC, p.blockedBy.map((id) => getSkill(id).name).join(', '))}
        </p>
      )}
    </li>
  );
}

export function Syllabus({
  store,
  onLesson,
  onBack,
}: {
  store: HistoryStore;
  onLesson: (skillId: string) => void;
  onBack: () => void;
}) {
  const [progress, setProgress] = useState<Record<string, SkillProgress> | null>(null);
  useEffect(() => {
    loadProgress(store, systemClock.now()).then(setProgress);
  }, [store]);

  if (!progress) return <main class="screen" />;
  const all = Object.values(progress);
  const mastered = all.filter((p) => p.state === 'mastered').length;
  const refresh = all.filter((p) => p.state === 'needs_refresh').length;
  const active = all.filter((p) => p.state === 'learning' || p.state === 'practicing').length;

  return (
    <main class="screen">
      <h2>{t.syllabus.title}</h2>
      <p data-testid="syllabus-overall">{t.syllabus.overall(mastered, active, all.length, refresh)}</p>
      <p class="hint small">{t.syllabus.explain(ACC)}</p>
      {SYLLABUS.map((d) => {
        const skills = d.topics.flatMap((tp) => tp.skillIds);
        const ready = skills.filter((id) => meetsUnlock(progress[id]?.measures ?? null)).length;
        return (
          <details class="card domain" key={d.id} data-testid={`domain-${d.id}`} open={skills.length > 0}>
            <summary>
              <h3>{d.name}</h3>{' '}
              <span class="muted small">
                ·{' '}
                {skills.length ? t.syllabus.domainReady(ready, skills.length) : t.syllabus.release(d.release)}
              </span>
            </summary>
            {d.topics.map((tp) => (
              <details class="topic" key={tp.id} open>
                <summary>
                  <h4>{tp.name}</h4>
                </summary>
                <ul class="plain">
                  {tp.skillIds.map((id) => (
                    <SkillRow key={id} p={progress[id]!} onLesson={onLesson} />
                  ))}
                  {tp.planned.map((name) => (
                    <li class="skill-row planned muted" key={name}>
                      <div class="row between">
                        <span>{name}</span>
                        <span class="badge">{t.syllabus.planned}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </details>
        );
      })}
      <BackButton onBack={onBack} />
    </main>
  );
}
