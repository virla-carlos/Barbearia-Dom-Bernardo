import { useEffect, useReducer, useState } from 'react';
import { AssistantPanel } from './AssistantPanel';
import { QueueView } from './QueueView';
import { createQueueSession, formatClock, queueSessionReducer, queueTimeNow } from './queue/session';
import type { SessionAction } from './queue/session';

const testViews = [
  { id: 'assistant', label: 'Painel da assistente' },
  { id: 'customer', label: 'Visão do cliente' },
] as const;

type TestView = (typeof testViews)[number]['id'];

function OperationalTest({ view }: { view: TestView }) {
  const [session, dispatch] = useReducer(queueSessionReducer, undefined, () => createQueueSession(queueTimeNow()));

  useEffect(() => {
    function syncTime() {
      dispatch({ type: 'sync-time', now: queueTimeNow() });
    }

    const timer = window.setInterval(syncTime, 1_000);
    window.addEventListener('focus', syncTime);
    document.addEventListener('visibilitychange', syncTime);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncTime);
      document.removeEventListener('visibilitychange', syncTime);
    };
  }, []);

  function dispatchAction(action: SessionAction) {
    dispatch({ ...action, now: queueTimeNow() });
  }

  if (view === 'assistant') return <AssistantPanel session={session} dispatch={dispatchAction} />;

  const currentTime = formatClock(session.snapshot.now);

  return (
    <>
      <div className="customer-clock simulation-time">
        <span>Hora atual</span>
        <time dateTime={currentTime}>{currentTime}</time>
      </div>
      <QueueView snapshot={session.snapshot} started={session.started} />
    </>
  );
}

export function App() {
  const [view, setView] = useState<TestView>('assistant');

  return (
    <main className="page">
      <div className="page-content">
        <header className="intro">
          <div>
            <h1>
              <span className="business-type">Barbearia</span>{' '}
              Dom Bernardo
            </h1>
            {import.meta.env.DEV && <p>Teste da fila com dados fictícios.</p>}
          </div>
          {import.meta.env.DEV && (
            <nav className="test-navigation" aria-label="Visões de teste">
              {testViews.map(({ id, label }) => (
                <button key={id} className="test-button" type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                  {label}
                </button>
              ))}
            </nav>
          )}
        </header>
        {import.meta.env.DEV
          ? <OperationalTest view={view} />
          : <QueueView snapshot={createQueueSession(queueTimeNow()).snapshot} started={false} />}
      </div>
    </main>
  );
}
