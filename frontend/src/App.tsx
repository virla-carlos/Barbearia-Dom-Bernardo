import { useReducer, useState } from 'react';
import { AssistantPanel } from './AssistantPanel';
import { QueueView } from './QueueView';
import { advanceQueue } from './queue/flow';
import { scenarios } from './queue/scenarios';
import { formatClock, initialQueueSession, queueSessionReducer } from './queue/session';

const testViews = [
  { id: 'scenarios', label: 'Cenários' },
  { id: 'assistant', label: 'Painel da assistente' },
  { id: 'customer', label: 'Visão do cliente' },
] as const;

type TestView = (typeof testViews)[number]['id'];

function ScenarioPreview() {
  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const scenario = scenarios.find((entry) => entry.id === scenarioId) ?? scenarios[0];
  const snapshot = advanceQueue(scenario.snapshot);

  return (
    <>
      <div className="simulation-controls">
        <div className="scenario-control">
          <label htmlFor="scenario">Cenário da simulação</label>
          <select id="scenario" value={scenarioId} onChange={(event) => setScenarioId(event.currentTarget.value)}>
            {scenarios.map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </select>
        </div>
        <div className="simulation-time">
          <span>Hora simulada</span>
          <time dateTime={formatClock(snapshot.now)}>{formatClock(snapshot.now)}</time>
        </div>
      </div>
      <QueueView snapshot={snapshot} />
    </>
  );
}

function OperationalTest() {
  const [view, setView] = useState<TestView>('scenarios');
  const [session, dispatch] = useReducer(queueSessionReducer, initialQueueSession);

  return (
    <>
      <nav className="test-navigation" aria-label="Visões da simulação">
        {testViews.map(({ id, label }) => (
          <button key={id} className="test-button" type="button" aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </nav>
      {view === 'scenarios' && <ScenarioPreview />}
      {view === 'assistant' && <AssistantPanel session={session} dispatch={dispatch} />}
      {view === 'customer' && (
        <>
          <div className="simulation-time">
            <span>Hora de teste</span>
            <time dateTime={formatClock(session.snapshot.now)}>{formatClock(session.snapshot.now)}</time>
          </div>
          <QueueView snapshot={session.snapshot} started={session.started} showSimulationDetails={false} />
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
          <p>Simulação da fila com dados fictícios.</p>
        </header>
        {import.meta.env.DEV ? <OperationalTest /> : <ScenarioPreview />}
      </div>
    </main>
  );
}
