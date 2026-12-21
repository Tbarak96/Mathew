import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import {
  ERROR_TYPES,
  JOURNAL_SCHEMA_VERSION,
  NOTE_MAX,
  OFFICIAL_SOURCES,
  OUTCOMES,
  REF_MAX,
  type ErrorType,
  type JournalEvent,
  type OfficialAttemptEvent,
  type OfficialSource,
  type Outcome,
} from '../../storage/journal';
import { errorTypeCounts, officialQuestions, type QuestionHistory } from '../../analytics/exam';
import { SYLLABUS } from '../../curriculum/syllabus';
import { t } from '../strings';
import { APP_VERSION, newId } from '../env';
import { BackButton } from './BackButton';

const topicName = (id: string): string =>
  SYLLABUS.flatMap((d) => d.topics).find((tp) => tp.id === id)?.name ?? id;

/** "2:15" → 135, "135" → 135, "" → null, anything else → undefined (invalid). */
export function parseDuration(text: string): number | null | undefined {
  const s = text.trim();
  if (s === '') return null;
  const mmss = /^(\d{1,3}):([0-5]\d)$/.exec(s);
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
  if (/^\d{1,5}$/.test(s)) return Number(s);
  return undefined;
}

export const formatDuration = (sec: number | null): string =>
  sec === null ? '—' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

interface Draft {
  source: OfficialSource;
  questionRef: string;
  topicId: string;
  time: string;
  outcome: Outcome;
  errorType: ErrorType | null;
  note: string;
  retry: boolean;
}

const emptyDraft = (source: OfficialSource = 'og', topicId = ''): Draft => ({
  source,
  questionRef: '',
  topicId,
  time: '',
  outcome: 'correct',
  errorType: null,
  note: '',
  retry: false,
});

export function ErrorLog({ store, onBack }: { store: HistoryStore; onBack: () => void }) {
  const [journal, setJournal] = useState<JournalEvent[] | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [message, setMessage] = useState<string | null>(null);
  const reload = () => store.loadAll().then((d) => setJournal(d.journal));
  useEffect(() => void reload(), [store]);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const time = parseDuration(draft.time);

  const save = async () => {
    if (time === undefined) return setMessage(t.errorLog.timeInvalid);
    const ref = draft.questionRef.trim();
    if (!ref || !draft.topicId || (draft.outcome !== 'correct' && !draft.errorType))
      return setMessage(t.errorLog.missing);
    const e: OfficialAttemptEvent = {
      schemaVersion: JOURNAL_SCHEMA_VERSION,
      kind: 'official',
      id: newId(),
      ts: new Date().toISOString(),
      appVersion: APP_VERSION,
      source: draft.source,
      questionRef: ref.slice(0, REF_MAX),
      topicId: draft.topicId,
      timeSec: time,
      outcome: draft.outcome,
      errorType: draft.outcome === 'correct' ? null : draft.errorType,
      note: draft.note.trim().slice(0, NOTE_MAX),
    };
    await store.appendJournal(e);
    // Keep source and topic: official questions are usually logged in runs from one chapter.
    setDraft(emptyDraft(draft.source, draft.topicId));
    setMessage(t.errorLog.saved);
    await reload();
  };

  const retry = (q: QuestionHistory) => {
    const last = q.tries[q.tries.length - 1]!;
    setDraft({ ...emptyDraft(last.source, last.topicId), questionRef: last.questionRef, retry: true });
    setMessage(null);
    document.getElementById('log-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const questions = journal ? officialQuestions(journal) : [];
  const redo = questions.filter((q) => q.toRedo);
  const patterns = journal ? errorTypeCounts(journal) : [];

  return (
    <main class="screen">
      <h2>{t.errorLog.title}</h2>
      <p class="muted">{t.errorLog.explain}</p>

      <form
        id="log-form"
        class="card log-form"
        data-testid="log-form"
        onSubmit={(ev) => {
          ev.preventDefault();
          void save();
        }}
      >
        <h3>{draft.retry ? t.errorLog.retryOf(draft.questionRef) : t.errorLog.add}</h3>
        {draft.retry && <p class="hint small">{t.errorLog.retryNote}</p>}
        <div class="chips" role="radiogroup" aria-label={t.errorLog.source}>
          {OFFICIAL_SOURCES.map((s) => (
            <label class="chip" key={s}>
              <input
                type="radio"
                name="source"
                checked={draft.source === s}
                disabled={draft.retry}
                onChange={() => set({ source: s })}
              />
              {t.errorLog.sources[s]}
            </label>
          ))}
        </div>
        <label class="field">
          <span>{t.errorLog.ref}</span>
          <input
            type="text"
            dir="auto"
            maxLength={REF_MAX}
            value={draft.questionRef}
            readOnly={draft.retry}
            placeholder={t.errorLog.refHint}
            data-testid="log-ref"
            onInput={(e) => set({ questionRef: (e.target as HTMLInputElement).value })}
          />
        </label>
        <label class="field">
          <span>{t.errorLog.topic}</span>
          <select
            value={draft.topicId}
            data-testid="log-topic"
            onChange={(e) => set({ topicId: (e.target as HTMLSelectElement).value })}
          >
            <option value="">—</option>
            {SYLLABUS.map((d) => (
              <optgroup label={d.name} key={d.id}>
                {d.topics.map((tp) => (
                  <option value={tp.id} key={tp.id}>
                    {tp.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label class="field">
          <span>{t.errorLog.time}</span>
          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={draft.time}
            placeholder="2:15"
            aria-describedby="time-hint"
            data-testid="log-time"
            onInput={(e) => set({ time: (e.target as HTMLInputElement).value })}
          />
          <span class="hint small" id="time-hint">
            {time === undefined ? t.errorLog.timeInvalid : t.errorLog.timeHint}
          </span>
        </label>
        <div class="chips" role="radiogroup" aria-label={t.errorLog.outcome}>
          {OUTCOMES.map((o) => (
            <label class="chip" key={o}>
              <input
                type="radio"
                name="outcome"
                checked={draft.outcome === o}
                onChange={() => set({ outcome: o })}
                data-testid={`log-outcome-${o}`}
              />
              {t.errorLog.outcomes[o]}
            </label>
          ))}
        </div>
        {draft.outcome !== 'correct' && (
          <fieldset>
            <legend>{t.errorLog.errorType}</legend>
            {ERROR_TYPES.map((et) => (
              <label class="option" key={et}>
                <input
                  type="radio"
                  name="errorType"
                  checked={draft.errorType === et}
                  onChange={() => set({ errorType: et })}
                  data-testid={`log-error-${et}`}
                />
                <span>
                  {t.errorLog.errorTypes[et]!.title}
                  <span class="muted small"> · {t.errorLog.errorTypes[et]!.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <label class="field">
          <span>{t.errorLog.note}</span>
          <textarea
            rows={2}
            dir="auto"
            maxLength={NOTE_MAX}
            value={draft.note}
            placeholder={t.errorLog.noteHint}
            onInput={(e) => set({ note: (e.target as HTMLTextAreaElement).value })}
          />
        </label>
        <div class="row">
          <button type="submit" class="primary" data-testid="log-save">
            {t.errorLog.save}
          </button>
          {draft.retry && (
            <button type="button" onClick={() => setDraft(emptyDraft(draft.source, draft.topicId))}>
              {t.errorLog.cancel}
            </button>
          )}
        </div>
        {message && (
          <p role="status" data-testid="log-message">
            {message}
          </p>
        )}
      </form>

      {journal && (
        <>
          <section class="stack" aria-labelledby="redo-title">
            <h3 id="redo-title">
              {t.errorLog.redo} <span class="muted num">({redo.length})</span>
            </h3>
            {redo.length === 0 ? (
              <p class="muted">{questions.length ? t.errorLog.redoEmpty : t.errorLog.empty}</p>
            ) : (
              <>
                <p class="hint small">{t.errorLog.redoHint}</p>
                <ul class="log-list" data-testid="redo-list">
                  {redo.map((q) => (
                    <QuestionRow key={q.key} q={q} onRetry={() => retry(q)} />
                  ))}
                </ul>
              </>
            )}
          </section>

          {patterns.length > 0 && (
            <section class="stack" aria-labelledby="patterns-title">
              <h3 id="patterns-title">{t.errorLog.patterns}</h3>
              <p class="hint small">{t.errorLog.patternsHint}</p>
              <ul class="pattern-list" data-testid="patterns">
                {patterns.map((p) => (
                  <li key={p.type}>
                    <span>{t.errorLog.errorTypes[p.type]!.title}</span>
                    <span class="num">{p.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {questions.length > 0 && (
            <details class="stack">
              <summary>
                {t.errorLog.all} <span class="muted num">({questions.length})</span>
              </summary>
              <ul class="log-list">
                {questions.map((q) => (
                  <QuestionRow key={q.key} q={q} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      <BackButton onBack={onBack} />
    </main>
  );
}

function QuestionRow({ q, onRetry }: { q: QuestionHistory; onRetry?: () => void }) {
  const last = q.tries[q.tries.length - 1]!;
  const note = [...q.tries].reverse().find((x) => x.note)?.note;
  return (
    <li class={`log-item outcome-${last.outcome}`}>
      <div class="log-head">
        <strong dir="auto">{last.questionRef}</strong>
        <span class="muted small">
          {t.errorLog.sources[last.source]} · {topicName(last.topicId)}
        </span>
      </div>
      <div class="small">
        <span class={`badge outcome-badge-${last.outcome}`}>{t.errorLog.outcomes[last.outcome]}</span>
        {last.errorType && <span> {t.errorLog.errorTypes[last.errorType]!.title}</span>}
        <span class="muted num"> · {formatDuration(last.timeSec)}</span>
        {q.tries.length > 1 && <span class="muted"> · {t.errorLog.tries(q.tries.length)}</span>}
      </div>
      {note && (
        <p class="small log-note" dir="auto">
          {note}
        </p>
      )}
      {onRetry && (
        <button class="link" onClick={onRetry}>
          {t.errorLog.solvedAgain}
        </button>
      )}
    </li>
  );
}
