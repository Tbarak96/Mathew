import { useEffect, useState } from 'preact/hooks';
import { createMemoryStore, type HistoryStore } from '../storage/store';
import type { SessionConfig } from '../app/session';
import { PracticeSession } from '../app/session';
import { diagnosticConfig, smartConfig, WARMUP_MS, type Scope } from '../app/progress';
import { APP_VERSION, detectDevice, newId, randomSeed, systemClock } from './env';
import { Home } from './screens/Home';
import { Setup } from './screens/Setup';
import { Practice } from './screens/Practice';
import { Summary } from './screens/Summary';
import { History } from './screens/History';
import { DataScreen } from './screens/Data';
import { Syllabus } from './screens/Syllabus';
import { LessonScreen } from './screens/Lesson';
import { ErrorLog } from './screens/ErrorLog';
import { ExamDashboard } from './screens/ExamDashboard';

type Screen =
  | { name: 'home' }
  | { name: 'setup'; test: boolean }
  | { name: 'practice'; session: PracticeSession; test: boolean }
  | { name: 'summary'; session: PracticeSession; test: boolean }
  | { name: 'history' }
  | { name: 'syllabus' }
  | { name: 'lesson'; skillId: string }
  | { name: 'data' }
  | { name: 'errorLog' }
  | { name: 'exam' };

export function App({ store }: { store: HistoryStore }) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [lastConfig, setLastConfig] = useState<{
    config: SessionConfig;
    test: boolean;
    smart: Scope | null;
  } | null>(null);

  useEffect(() => window.scrollTo(0, 0), [screen.name]);

  /** A test session runs against a throw-away in-memory store: nothing is saved or evaluated. */
  const start = async (base: SessionConfig, test = false, smart: Scope | null = null) => {
    setLastConfig({ config: base, test, smart });
    // Smart sessions read the real progress (read-only, also for test sessions) to pick skills.
    const config = smart ? await smartConfig(store, base, smart, systemClock.now()) : base;
    const session = await PracticeSession.start(config, {
      store: test ? createMemoryStore() : store,
      clock: systemClock,
      seed: randomSeed(),
      newId,
      device: detectDevice(),
      appVersion: APP_VERSION,
    });
    setScreen({ name: 'practice', session, test });
  };

  const home = () => setScreen({ name: 'home' });

  switch (screen.name) {
    case 'home':
      return (
        <Home
          store={store}
          onPractice={() => setScreen({ name: 'setup', test: false })}
          onTest={() => setScreen({ name: 'setup', test: true })}
          onDiagnostic={() => void diagnosticConfig(store, systemClock.now()).then((c) => start(c))}
          onWarmup={() => start({ mode: 'practice', skillIds: [], durationMs: WARMUP_MS }, false, 'warmup')}
          onSyllabus={() => setScreen({ name: 'syllabus' })}
          onHistory={() => setScreen({ name: 'history' })}
          onData={() => setScreen({ name: 'data' })}
          onErrorLog={() => setScreen({ name: 'errorLog' })}
          onExam={() => setScreen({ name: 'exam' })}
        />
      );
    case 'setup':
      return (
        <Setup
          test={screen.test}
          onStart={(c, smart) => start(c, screen.test, smart ? 'topics' : null)}
          onBack={home}
        />
      );
    case 'practice':
      return (
        <Practice
          key={screen.session.id}
          session={screen.session}
          test={screen.test}
          onDone={() => setScreen({ name: 'summary', session: screen.session, test: screen.test })}
        />
      );
    case 'summary':
      return (
        <Summary
          session={screen.session}
          store={store}
          test={screen.test}
          onAgain={
            lastConfig && lastConfig.config.mode === 'practice'
              ? () => start(lastConfig.config, lastConfig.test, lastConfig.smart)
              : undefined
          }
          onPractice={(skillIds) => start({ mode: 'practice', skillIds, itemCount: 10 }, screen.test)}
          onLesson={(skillId) => setScreen({ name: 'lesson', skillId })}
          onHome={home}
        />
      );
    case 'history':
      return <History store={store} onBack={home} />;
    case 'syllabus':
      return (
        <Syllabus
          store={store}
          onLesson={(skillId) => setScreen({ name: 'lesson', skillId })}
          onBack={home}
        />
      );
    case 'lesson':
      return (
        <LessonScreen
          skillId={screen.skillId}
          onPractice={() => start({ mode: 'practice', skillIds: [screen.skillId], itemCount: 10 })}
          onBack={() => setScreen({ name: 'syllabus' })}
        />
      );
    case 'data':
      return <DataScreen store={store} onBack={home} />;
    case 'errorLog':
      return <ErrorLog store={store} onBack={home} />;
    case 'exam':
      return <ExamDashboard store={store} onBack={home} />;
  }
}
