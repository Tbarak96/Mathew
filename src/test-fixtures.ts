import { SCHEMA_VERSION, type AttemptEvent, type SessionEvent } from './storage/events';

export function attempt(over: Partial<AttemptEvent> = {}): AttemptEvent {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'a1',
    sessionId: 's1',
    itemKey: over.id ?? 'a1',
    tryIndex: 1,
    ts: '2027-01-01T10:00:00.000Z',
    mode: 'practice',
    skillId: 'A.MUL.1',
    generatorId: 'mul.facts',
    generatorVersion: 1,
    seed: 1,
    prompt: '7 \u00d7 8',
    correctAnswer: '56',
    userAnswer: '56',
    correct: true,
    responseMs: 2000,
    hintsUsed: 0,
    errorTags: [],
    device: 'desktop',
    appVersion: '0.1.0',
    ...over,
  };
}

export function session(over: Partial<SessionEvent> = {}): SessionEvent {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 's1',
    startedAt: '2027-01-01T10:00:00.000Z',
    mode: 'practice',
    skillIds: ['A.MUL.1'],
    device: 'desktop',
    appVersion: '0.1.0',
    ...over,
  };
}
