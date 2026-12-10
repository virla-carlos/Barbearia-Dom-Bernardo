import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AssistantLogin } from './AssistantLogin';
import { AssistantPanel } from './AssistantPanel';
import { QueueView } from './QueueView';
import { supabase } from './lib/supabase';
import { readOperatorQueue, readPublicQueue, updateOperatorQueue } from './queue/api';
import type { QueueVersion } from './queue/api';
import { createQueueSession, formatClock, queueDisplay, queueSessionReducer, queueTimeNow } from './queue/session';
import type { SessionAction } from './queue/session';

const testViews = [
  { id: 'assistant', label: 'Painel da assistente' },
  { id: 'customer', label: 'Visão do cliente' },
] as const;

type TestView = (typeof testViews)[number]['id'];

function useQueueUpdates<T extends QueueVersion>(read: () => Promise<T>) {
  const [latest, setLatest] = useState<{ data: T; receivedAt: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const accept = useCallback((data: T) => {
    const receivedAt = queueTimeNow();
    setLatest((previous) => {
      if (previous && previous.data.day > data.day) return previous;
      if (previous && previous.data.day === data.day) {
        const currentRevision = previous.data.revision ?? -1;
        const incomingRevision = data.revision ?? -1;
        if (currentRevision > incomingRevision || (currentRevision === incomingRevision && previous.data.now > data.now)) {
          return previous;
        }
      }
      return { data, receivedAt };
    });
  }, []);

  useEffect(() => {
    let active = true;
    let reading = false;

    async function refresh() {
      if (reading || document.hidden) return;
      reading = true;
      try {
        const result = await read();
        if (!active) return;
        accept(result);
        setFailure(null);
      } catch (error) {
        if (active) setFailure(error instanceof Error ? error.message : 'A atualização da fila falhou.');
      } finally {
        reading = false;
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, 10_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [accept, read]);

  return { latest, failure, accept };
}

function CurrentTime({ now }: { now: number }) {
  const currentTime = formatClock(now);
  return (
    <div className="customer-clock simulation-time">
      <span>Hora atual</span>
      <time dateTime={currentTime}>{currentTime}</time>
    </div>
  );
}

function CustomerQueue() {
  const { latest, failure } = useQueueUpdates(readPublicQueue);
  const [browserTime, setBrowserTime] = useState(queueTimeNow);

  useEffect(() => {
    const timer = window.setInterval(() => setBrowserTime(queueTimeNow()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!latest) return <p className="panel" role="status">{failure ?? 'Consultando a fila…'}</p>;

  const now = latest.data.now + Math.max(0, browserTime - latest.receivedAt);
  const queue = latest.data.queue ?? queueDisplay(createQueueSession(now));
  return (
    <>
      {failure && <p className="panel" role="status">Exibindo a última atualização da fila.</p>}
      <CurrentTime now={now} />
      <QueueView queue={queue} now={now} />
    </>
  );
}

function OperatorPanel() {
  const { latest, failure, accept } = useQueueUpdates(readOperatorQueue);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const actionInProgress = useRef(false);

  async function dispatch(action: SessionAction) {
    if (!latest || actionInProgress.current) return false;
    actionInProgress.current = true;
    setSending(true);
    setRequestError(null);

    try {
      const result = await updateOperatorQueue(latest.data, action);
      accept(result);
      if (!result.applied && result.session.feedback) setRequestError(result.session.feedback);
      return result.applied;
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'A operação falhou.');
      return false;
    } finally {
      actionInProgress.current = false;
      setSending(false);
    }
  }

  if (failure) return <p className="panel" role="alert">{failure}</p>;
  if (!latest) return <p className="panel" role="status">Consultando o painel…</p>;

  return <AssistantPanel session={latest.data.session} dispatch={dispatch} pending={sending} requestError={requestError} />;
}

function AuthenticatedAssistant() {
  const [session, setSession] = useState<Session | null | undefined>();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    if (!supabase) return;
    setSignOutError(null);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) setSignOutError('Tente sair do painel novamente.');
    } catch {
      setSignOutError('Confira a conexão e tente sair novamente.');
    }
  }

  if (session === undefined) return <p className="panel" role="status">Verificando a sessão…</p>;
  if (!session) return <AssistantLogin />;

  return (
    <>
      <div className="assistant-actions">
        <button className="test-button" type="button" onClick={signOut}>Sair do painel</button>
        {signOutError && <p className="assistant-error" role="alert">{signOutError}</p>}
      </div>
      <OperatorPanel key={session.user.id} />
    </>
  );
}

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
    return true;
  }

  if (view === 'assistant') return <AssistantPanel session={session} dispatch={dispatchAction} />;

  return (
    <>
      <CurrentTime now={session.snapshot.now} />
      <QueueView queue={queueDisplay(session)} now={session.snapshot.now} />
    </>
  );
}

export function App() {
  const [view, setView] = useState<TestView>('assistant');
  const demo = import.meta.env.DEV && !supabase;
  const path = window.location.pathname.replace(/\/$/, '');
  const assistant = path === '/painel' || path === '/login';
  let content: ReactNode;

  if (demo) {
    content = <OperationalTest view={view} />;
  } else if (supabase) {
    content = assistant ? <AuthenticatedAssistant /> : <CustomerQueue />;
  } else {
    const now = queueTimeNow();
    content = <QueueView queue={queueDisplay(createQueueSession(now))} now={now} />;
  }

  return (
    <main className="page">
      <div className="page-content">
        <header className="intro">
          <div>
            <h1>
              <span className="business-type">Barbearia</span>{' '}
              Dom Bernardo
            </h1>
            {demo && <p>Teste da fila com dados fictícios.</p>}
          </div>
          {demo && (
            <nav className="test-navigation" aria-label="Visões de teste">
              {testViews.map(({ id, label }) => (
                <button key={id} className="test-button" type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                  {label}
                </button>
              ))}
            </nav>
          )}
          {supabase && (
            <nav className="test-navigation" aria-label="Visões da fila">
              <a className="test-button" href="/painel" aria-current={assistant ? 'page' : undefined}>Painel da assistente</a>
              <a className="test-button" href="/fila" aria-current={assistant ? undefined : 'page'}>Visão do cliente</a>
            </nav>
          )}
        </header>
        {content}
      </div>
    </main>
  );
}
