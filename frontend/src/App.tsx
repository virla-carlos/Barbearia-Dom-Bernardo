import { useState } from 'react';
import { advanceQueue } from './queue/flow';
import { forecastQueue } from './queue/forecast';
import type { Visit } from './queue/forecast';
import { scenarios } from './queue/scenarios';

function clock(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function servicesOf(visit: Visit) {
  return visit.services.map((service) => service.name).join(' + ');
}

export function App() {
  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const scenario = scenarios.find((entry) => entry.id === scenarioId) ?? scenarios[0];
  const snapshot = advanceQueue(scenario.snapshot);
  const { active, pauses, next, beforeNext, waiting, awaitingPresence } = forecastQueue(snapshot);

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

        <div className="simulation-controls">
          <div className="scenario-control">
            <label htmlFor="scenario">Cenário da simulação</label>
            <select
              id="scenario"
              value={scenarioId}
              onChange={(event) => setScenarioId(event.currentTarget.value)}
            >
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>{scenario.label}</option>
              ))}
            </select>
          </div>
          <div className="simulation-time">
            <span>Hora simulada</span>
            <time dateTime={clock(snapshot.now)}>{clock(snapshot.now)}</time>
          </div>
        </div>

        <div className="queue-overview">
          <section className="panel" aria-labelledby="ongoing-title">
            <h2 id="ongoing-title">Atendimentos em curso</h2>
            {active || pauses.length > 0 ? (
              <ul className="ongoing-list">
                {active && (
                  <li>
                    <div className="ongoing-heading">
                      <strong>{active.progress.visit.customer}</strong>
                      <span className="visit-state">Em atendimento</span>
                    </div>
                    <p>{servicesOf(active.progress.visit)}</p>
                    <p>Início às {clock(active.progress.startedAt)} · Etapa prevista até {clock(active.endsAt)}</p>
                  </li>
                )}
                {pauses.map(({ progress, readyAt }) => (
                  <li key={progress.visit.id}>
                    <div className="ongoing-heading">
                      <strong>{progress.visit.customer}</strong>
                      <span className="visit-state visit-state-paused">Em pausa</span>
                    </div>
                    <p>{servicesOf(progress.visit)}</p>
                    <p>Pausa desde {clock(progress.stageStartedAt)} · Fim previsto às {clock(readyAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-message">O barbeiro está disponível.</p>
            )}
          </section>

          <section className="panel next-call" aria-labelledby="next-title" aria-live="polite">
            <h2 id="next-title">Próxima chamada</h2>
            {next ? (
              <>
                <p className="next-customer">{next.visit.customer}</p>
                <dl className="call-times">
                  <div>
                    <dt>Início previsto</dt>
                    <dd><time dateTime={clock(next.startsAt)}>{clock(next.startsAt)}</time></dd>
                  </div>
                  <div>
                    <dt>Referência do aviso</dt>
                    <dd><time dateTime={clock(next.noticeAt)}>{clock(next.noticeAt)}</time></dd>
                  </div>
                </dl>
                {beforeNext.length > 0 && (
                  <ul className="resumption-list">
                    {beforeNext.map(({ visit, startsAt, endsAt }) => (
                      <li key={`${visit.id}-${startsAt}`}>
                        Retomada de {visit.customer} prevista das {clock(startsAt)} às {clock(endsAt)}.
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="empty-message">
                {awaitingPresence
                  ? 'Aguardando confirmação de presença.'
                  : 'A próxima chamada aparece quando há alguém na fila.'}
              </p>
            )}
          </section>
        </div>

        <section className="panel queue-panel" aria-labelledby="queue-title">
          <h2 id="queue-title">Fila de espera</h2>
          {waiting.length > 0 ? (
            <table className="queue-table" aria-labelledby="queue-title" role="table">
              <thead>
                <tr>
                  <th scope="col">Pos.</th>
                  <th scope="col">Cliente e serviços</th>
                  <th scope="col">Início previsto</th>
                  <th scope="col">Espera</th>
                  <th scope="col">Duração</th>
                </tr>
              </thead>
              <tbody>
                {waiting.map(({ visit, startsAt, waitMinutes, durationMinutes }, index) => (
                  <tr key={visit.id} role="row">
                    <td className="position-cell">{index + 1}º</td>
                    <th scope="row" className="customer-cell">
                      <span>{visit.customer}</span>
                      <small>{servicesOf(visit)}</small>
                      {visit.present !== undefined && (
                        <small>{visit.present ? 'Presença confirmada' : 'Presença pendente'}</small>
                      )}
                    </th>
                    <td className="metric-cell">
                      <span className="mobile-label" aria-hidden="true">Início</span>
                      {startsAt === null
                        ? 'A confirmar'
                        : <time dateTime={clock(startsAt)}>{clock(startsAt)}</time>}
                    </td>
                    <td className="metric-cell">
                      <span className="mobile-label" aria-hidden="true">Espera</span>
                      {waitMinutes === null ? 'A confirmar' : <>{waitMinutes} min</>}
                    </td>
                    <td className="metric-cell">
                      <span className="mobile-label" aria-hidden="true">Duração</span>
                      {durationMinutes} min
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty-message">Nenhum cliente aguardando.</p>
          )}
        </section>
      </div>
    </main>
  );
}
