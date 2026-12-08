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

function OperationalTest() {
  const [view, setView] = useState<TestView>('assistant');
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

  return (
    <>
      <nav className="test-navigation" aria-label="Visões de teste">
        {testViews.map(({ id, label }) => (
          <button key={id} className="test-button" type="button" aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </nav>
      {view === 'assistant' && <AssistantPanel session={session} dispatch={dispatchAction} />}
      {view === 'customer' && (
        <>
          <div className="simulation-time">
            <span>Hora atual</span>
            <time dateTime={formatClock(session.snapshot.now)}>{formatClock(session.snapshot.now)}</time>
          </div>
          <QueueView snapshot={session.snapshot} started={session.started} />
        </>
      )}
    </>
  );
}

export function App() {
  return (
    <main className="page">
      <div className="page-content">
        <header className="intro">
          <h1>
            <span className="business-type">Barbearia</span>{' '}
            Dom Bernardo
          </h1>
          <p>{import.meta.env.DEV ? 'Teste da fila com dados fictícios.' : 'Acompanhe a fila de atendimento.'}</p>
        </header>
        {import.meta.env.DEV
          ? <OperationalTest />
          : <QueueView snapshot={createQueueSession(queueTimeNow()).snapshot} started={false} />}
      </div>
    </main>
  );
}
