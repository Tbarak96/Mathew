import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../storage/store';
import type { SessionConfig } from '../app/session';
import { PracticeSession } from '../app/session';
import { SKILLS } from '../curriculum/skills';
import { APP_VERSION, detectDevice, newId, randomSeed, systemClock } from './env';
import { Home } from './screens/Home';
import { Setup } from './screens/Setup';
import { Practice } from './screens/Practice';
import { Summary } from './screens/Summary';
import { History } from './screens/History';
import { DataScreen } from './screens/Data';

type Screen =
  | { name: 'home' }
  | { name: 'setup' }
  | { name: 'practice'; session: PracticeSession }
  | { name: 'summary'; session: PracticeSession }
  | { name: 'history' }
  | { name: 'data' };

export function App({ store }: { store: HistoryStore }) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [lastConfig, setLastConfig] = useState<SessionConfig | null>(null);

  useEffect(() => window.scrollTo(0, 0), [screen.name]);

  const start = async (config: SessionConfig) => {
    setLastConfig(config);
    const session = await PracticeSession.start(config, {
      store,
      clock: systemClock,
      seed: randomSeed(),
      newId,
      device: detectDevice(),
      appVersion: APP_VERSION,
    });
    setScreen({ name: 'practice', session });
  };

  const home = () => setScreen({ name: 'home' });

  switch (screen.name) {
    case 'home':
      return (
        <Home
          store={store}
          onPractice={() => setScreen({ name: 'setup' })}
          onDiagnostic={() =>
            start({ mode: 'diagnostic', skillIds: SKILLS.map((s) => s.id), itemsPerSkill: 5 })
          }
          onHistory={() => setScreen({ name: 'history' })}
          onData={() => setScreen({ name: 'data' })}
        />
      );
    case 'setup':
      return <Setup onStart={start} onBack={home} />;
    case 'practice':
      return (
        <Practice
          key={screen.session.id}
          session={screen.session}
          onDone={() => setScreen({ name: 'summary', session: screen.session })}
        />
      );
    case 'summary':
      return (
        <Summary
          session={screen.session}
          onAgain={lastConfig && lastConfig.mode === 'practice' ? () => start(lastConfig) : undefined}
          onPractice={(skillIds) => start({ mode: 'practice', skillIds, itemCount: 10 })}
          onHome={home}
        />
      );
    case 'history':
      return <History store={store} onBack={home} />;
    case 'data':
      return <DataScreen store={store} onBack={home} />;
  }
}
