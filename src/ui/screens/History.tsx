import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { skillHistory, verdict, type SkillHistory } from '../../analytics/stats';
import { SKILLS, getSkill } from '../../curriculum/skills';
import { t } from '../strings';
import { BackButton } from './BackButton';
import { Sparkline } from './Sparkline';

export function History({ store, onBack }: { store: HistoryStore; onBack: () => void }) {
  const [rows, setRows] = useState<SkillHistory[] | null>(null);
  useEffect(() => {
    store.loadAll().then((d) => setRows(SKILLS.map((s) => skillHistory(d.attempts, s.id))));
  }, [store]);

  const any = rows?.some((r) => r.items > 0);
  return (
    <main class="screen">
      <h2>{t.history.title}</h2>
      {rows && !any && <p class="muted">{t.history.empty}</p>}
      {rows && any && (
        <div class="table-wrap">
          <table data-testid="history-table">
            <thead>
              <tr>
                <th>{t.history.skill}</th>
                <th>{t.history.attempts}</th>
                <th>{t.history.accuracy}</th>
                <th>{t.history.medianVsTarget}</th>
                <th>{t.history.verdict}</th>
                <th>{t.history.trend}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const skill = getSkill(r.skillId);
                const met = r.medianCorrectMs !== null && r.medianCorrectMs <= skill.targetMedianMs;
                const v = verdict(r, {
                  accuracy: skill.mastery.accuracy,
                  targetMedianMs: skill.targetMedianMs,
                });
                return (
                  <tr key={r.skillId} class={r.items === 0 ? 'muted' : ''}>
                    <td>{skill.name}</td>
                    <td class="num">{r.items}</td>
                    <td class="num">{t.percent(r.accuracy)}</td>
                    <td class="num">
                      <span class={met ? 'ok' : ''}>{t.seconds(r.medianCorrectMs)}</span>
                      <span class="muted"> / {t.seconds(skill.targetMedianMs)}</span>
                    </td>
                    <td class={`verdict-${v}`}>{t.verdicts[v]}</td>
                    <td>
                      <Sparkline
                        values={r.trend.map((p) => p.medianCorrectMs)}
                        target={skill.targetMedianMs}
                        label={`${skill.name}: ${t.history.median}`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p class="hint small">{t.history.trendHint}</p>
        </div>
      )}
      <BackButton onBack={onBack} />
    </main>
  );
}
