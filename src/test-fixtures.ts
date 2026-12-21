import { SCHEMA_VERSION, type AttemptEvent, type SessionEvent } from './storage/events';
import {
  JOURNAL_SCHEMA_VERSION,
  type MockExamEvent,
  type OfficialAttemptEvent,
  type StudyTimeEvent,
} from './storage/journal';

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

export function official(over: Partial<OfficialAttemptEvent> = {}): OfficialAttemptEvent {
  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    kind: 'official',
    id: 'o1',
    ts: '2027-01-01T10:00:00.000Z',
    appVersion: '0.5.0',
    source: 'og',
    questionRef: 'PS 1',
    topicId: 'D2.PCT',
    timeSec: 120,
    outcome: 'correct',
    errorType: null,
    note: '',
    ...over,
  };
}

export function study(over: Partial<StudyTimeEvent> = {}): StudyTimeEvent {
  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    kind: 'study',
    id: 'st1',
    ts: '2027-01-01T11:00:00.000Z',
    appVersion: '0.5.0',
    date: '2027-01-01',
    minutes: 60,
    activity: 'og',
    startedAt: null,
    ...over,
  };
}

export function mock(over: Partial<MockExamEvent> = {}): MockExamEvent {
  return {
    schemaVersion: JOURNAL_SCHEMA_VERSION,
    kind: 'mock',
    id: 'm1',
    ts: '2027-01-01T12:00:00.000Z',
    appVersion: '0.5.0',
    date: '2027-01-01',
    quantScore: 70,
    correct: null,
    ...over,
  };
}
