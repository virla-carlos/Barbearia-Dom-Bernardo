import { forecastQueue } from './queue/forecast';
import type { QueueSnapshot, Visit } from './queue/forecast';
import { formatClock } from './queue/session';

type QueueViewProps = {
  snapshot: QueueSnapshot;
  started?: boolean;
  showSimulationDetails?: boolean;
};

function servicesOf(visit: Visit) {
  return visit.services.map((service) => service.name).join(' + ');
}

export function QueueView({ snapshot, started = true, showSimulationDetails = true }: QueueViewProps) {
  const { active, pauses, next: forecastNext, beforeNext, waiting, awaitingPresence } = forecastQueue(snapshot);
  const next = started ? forecastNext : null;
  const queueStatus = awaitingPresence ? 'Aguardando confirmação de presença.' : 'A próxima chamada aparece quando há alguém na fila.';

  return (
    <>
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
                  <p>Início às {formatClock(active.progress.startedAt)} · Etapa prevista até {formatClock(active.endsAt)}</p>
                </li>
              )}
              {pauses.map(({ progress, readyAt }) => (
                <li key={progress.visit.id}>
                  <div className="ongoing-heading">
                    <strong>{progress.visit.customer}</strong>
                    <span className="visit-state visit-state-paused">Em pausa</span>
                  </div>
                  <p>{servicesOf(progress.visit)}</p>
                  <p>Pausa desde {formatClock(progress.stageStartedAt)} · Fim previsto às {formatClock(readyAt)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-message">{started ? 'O barbeiro está disponível.' : 'Aguardando a abertura da fila.'}</p>
          )}
        </section>

        <section className="panel next-call" aria-labelledby="next-title" aria-live="polite">
          <h2 id="next-title">{showSimulationDetails ? 'Próxima chamada' : 'Previsão da próxima chamada'}</h2>
          {next ? (
            <>
              <p className="next-customer">{next.visit.customer}</p>
              <dl className="call-times">
                <div>
                  <dt>Início previsto</dt>
                  <dd><time dateTime={formatClock(next.startsAt)}>{formatClock(next.startsAt)}</time></dd>
                </div>
                {showSimulationDetails && (
                  <div>
                    <dt>Referência do aviso</dt>
                    <dd><time dateTime={formatClock(next.noticeAt)}>{formatClock(next.noticeAt)}</time></dd>
                  </div>
                )}
              </dl>
              {beforeNext.length > 0 && (
                <ul className="resumption-list">
                  {beforeNext.map(({ visit, startsAt, endsAt }) => (
                    <li key={`${visit.id}-${startsAt}`}>
                      Retomada de {visit.customer} prevista das {formatClock(startsAt)} às {formatClock(endsAt)}.
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="empty-message">{started ? queueStatus : 'A previsão aparece após o início da fila.'}</p>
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
                    {showSimulationDetails && visit.present !== undefined && (
                      <small>{visit.present ? 'Presença confirmada' : 'Presença pendente'}</small>
                    )}
                  </th>
                  <td className="metric-cell">
                    <span className="mobile-label" aria-hidden="true">Início</span>
                    {!started || startsAt === null
                      ? 'A confirmar'
                      : <time dateTime={formatClock(startsAt)}>{formatClock(startsAt)}</time>}
                  </td>
                  <td className="metric-cell">
                    <span className="mobile-label" aria-hidden="true">Espera</span>
                    {!started || waitMinutes === null ? 'A confirmar' : <>{waitMinutes} min</>}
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
    </>
  );
}
