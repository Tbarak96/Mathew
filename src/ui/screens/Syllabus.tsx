import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { loadProgress } from '../../app/progress';
import { MASTERY_SCORE, UNLOCK_SCORE, type SkillProgress } from '../../adaptive/model';
import { SYLLABUS } from '../../curriculum/syllabus';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';

function ScoreMeter({ value, label }: { value: number; label: string }) {
  return (
    <meter
      min={0}
      max={100}
      low={UNLOCK_SCORE}
      high={MASTERY_SCORE}
      optimum={100}
      value={value}
      aria-label={label}
    />
  );
}

function SkillRow({ p }: { p: SkillProgress }) {
  const skill = getSkill(p.skillId);
  const score = p.score?.score ?? null;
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
      <div class="row">
        <ScoreMeter value={score ?? 0} label={`${skill.name}: ${t.syllabus.score}`} />
        <span class="num" data-testid="score">
          {score ?? '—'}
        </span>
        <span class="muted small">{t.syllabus.items(p.items)}</span>
      </div>
      {p.state === 'locked' && (
        <p class="hint small">
          {t.syllabus.blockedBy(UNLOCK_SCORE, p.blockedBy.map((id) => getSkill(id).name).join(', '))}
        </p>
      )}
    </li>
  );
}

export function Syllabus({ store, onBack }: { store: HistoryStore; onBack: () => void }) {
  const [progress, setProgress] = useState<Record<string, SkillProgress> | null>(null);
  useEffect(() => {
    loadProgress(store).then(setProgress);
  }, [store]);

  if (!progress) return <main class="screen" />;
  const all = Object.values(progress);
  const mastered = all.filter((p) => p.state === 'mastered').length;
  const active = all.filter((p) => p.state === 'learning' || p.state === 'practicing').length;

  return (
    <main class="screen">
      <h2>{t.syllabus.title}</h2>
      <p data-testid="syllabus-overall">{t.syllabus.overall(mastered, active, all.length)}</p>
      <p class="hint small">{t.syllabus.explain(UNLOCK_SCORE, MASTERY_SCORE)}</p>
      {SYLLABUS.map((d) => {
        const skills = d.topics.flatMap((tp) => tp.skillIds);
        const mean = skills.length
          ? Math.round(skills.reduce((s, id) => s + (progress[id]?.score?.score ?? 0), 0) / skills.length)
          : null;
        return (
          <section class="card domain" key={d.id} data-testid={`domain-${d.id}`}>
            <div class="row between">
              <h3>{d.name}</h3>
              {mean === null ? (
                <span class="muted small">{t.syllabus.release(d.release)}</span>
              ) : (
                <span class="row">
                  <ScoreMeter value={mean} label={`${d.name}: ${t.syllabus.score}`} />
                  <span class="num">{mean}</span>
                </span>
              )}
            </div>
            {d.topics.map((tp) => (
              <div class="topic" key={tp.id}>
                <h4>{tp.name}</h4>
                <ul class="plain">
                  {tp.skillIds.map((id) => (
                    <SkillRow key={id} p={progress[id]!} />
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
              </div>
            ))}
          </section>
        );
      })}
      <button onClick={onBack}>{t.back}</button>
    </main>
  );
}
