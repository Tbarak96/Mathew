import { useState } from 'preact/hooks';
import { SKILLS } from '../../curriculum/skills';
import type { SessionConfig } from '../../app/session';
import { t } from '../strings';
import { TestBanner } from './TestBanner';

const LENGTHS = [
  { id: '10', label: t.setup.items(10), config: { itemCount: 10 } },
  { id: '20', label: t.setup.items(20), config: { itemCount: 20 } },
  { id: '40', label: t.setup.items(40), config: { itemCount: 40 } },
  { id: '5m', label: t.setup.minutes(5), config: { durationMs: 5 * 60_000 } },
] as const;

export function Setup({
  test,
  onStart,
  onBack,
}: {
  test: boolean;
  onStart: (c: SessionConfig, smart: boolean) => void;
  onBack: () => void;
}) {
  const [skill, setSkill] = useState<string>('smart');
  const [length, setLength] = useState<string>('20');

  const start = () => {
    const len = LENGTHS.find((l) => l.id === length)!;
    onStart(
      {
        mode: 'practice',
        skillIds: skill === 'mixed' || skill === 'smart' ? SKILLS.map((s) => s.id) : [skill],
        ...len.config,
      },
      skill === 'smart',
    );
  };

  return (
    <main class="screen">
      <h2>{test ? t.test.title : t.setup.title}</h2>
      {test && <TestBanner />}
      <fieldset>
        <legend>{t.setup.skill}</legend>
        <label class="option">
          <input type="radio" name="skill" checked={skill === 'smart'} onChange={() => setSkill('smart')} />
          {t.setup.smart}
        </label>
        <p class="hint small">{t.setup.smartHint}</p>
        <label class="option">
          <input type="radio" name="skill" checked={skill === 'mixed'} onChange={() => setSkill('mixed')} />
          {t.setup.mixed}
        </label>
        {SKILLS.map((s) => (
          <label class="option" key={s.id}>
            <input type="radio" name="skill" checked={skill === s.id} onChange={() => setSkill(s.id)} />
            <span>{s.name}</span>
            <span class="math muted" dir="ltr">
              {s.example}
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{t.setup.length}</legend>
        <div class="row wrap">
          {LENGTHS.map((l) => (
            <label class="chip" key={l.id}>
              <input type="radio" name="length" checked={length === l.id} onChange={() => setLength(l.id)} />
              {l.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div class="row">
        <button class="primary big" onClick={start}>
          {t.setup.start}
        </button>
        <button onClick={onBack}>{t.back}</button>
      </div>
    </main>
  );
}
