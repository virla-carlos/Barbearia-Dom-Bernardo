import { forecastQueue } from './queue/forecast';
import type { QueueSnapshot, Visit } from './queue/forecast';
import { formatClock, formatCountdown } from './queue/session';

type QueueViewProps = {
  snapshot: QueueSnapshot;
  started: boolean;
};

function servicesOf(visit: Visit) {
  return visit.services.map((service) => service.name).join(' + ');
}

function estimatedProgress(now: number, startedAt: number, completesAt: number) {
  const estimatedDuration = completesAt - startedAt;
  if (estimatedDuration <= 0) return 0;

  return Math.max(0, Math.min(1, (now - startedAt) / estimatedDuration));
}

export function QueueView({ snapshot, started }: QueueViewProps) {
  const { active, pauses, next: forecastNext, beforeNext, waiting, awaitingPresence } = forecastQueue(snapshot);
  const next = started ? forecastNext : null;
  const queueStatus = awaitingPresence ? 'Aguardando confirmação de presença.' : 'A próxima chamada aparece quando há alguém na fila.';

  return (
    <>
      <div className="queue-overview">
        <section className="panel queue-current" aria-labelledby="ongoing-title">
          <h2 id="ongoing-title">Em atendimento</h2>
          {active ? (
            <div className="active-visit">
              <div>
                <h3 className="queue-customer">{active.progress.visit.customer}</h3>
                <p className="visit-services">{servicesOf(active.progress.visit)}</p>
                <p className="visit-timing">
                  Início às {formatClock(active.progress.startedAt)} · Etapa prevista até {formatClock(active.endsAt)}
                </p>
              </div>
              <div className="queue-timer">
                <span className="queue-timer-label" id="countdown-label">Tempo restante estimado</span>
                <strong className="countdown-value" role="timer" aria-labelledby="countdown-label">
                  {formatCountdown(active.completesAt, snapshot.now)}
                </strong>
              </div>
              <progress
                className="queue-progress"
                aria-label="Progresso estimado do atendimento"
                max={1}
                value={estimatedProgress(snapshot.now, active.progress.startedAt, active.completesAt)}
              />
            </div>
          ) : (
            <p className="empty-message">
              {pauses.length > 0
                ? 'Aguardando a retomada.'
                : started ? 'O barbeiro está disponível.' : 'Aguardando a abertura da fila.'}
            </p>
          )}
          {pauses.length > 0 && (
            <ul className="ongoing-list" aria-label="Atendimentos em pausa">
              {pauses.map(({ progress, readyAt }) => (
                <li key={progress.visit.id}>
                  <div className="ongoing-heading">
                    <strong>{progress.visit.customer}</strong>
                    <span className="visit-state">Em pausa</span>
                  </div>
                  <p className="visit-services">{servicesOf(progress.visit)}</p>
                  <p className="visit-timing">
                    Pausa desde {formatClock(progress.stageStartedAt)} · Fim previsto às {formatClock(readyAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel queue-next" aria-labelledby="next-title" aria-live="polite">
          <h2 id="next-title">Próxima chamada</h2>
          {next ? (
            <>
              <p className="queue-customer">{next.visit.customer}</p>
              <dl className="next-call-time">
                <dt>Início previsto</dt>
                <dd><time dateTime={formatClock(next.startsAt)}>{formatClock(next.startsAt)}</time></dd>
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
        <h2 id="queue-title">Fila de atendimento</h2>
        {waiting.length > 0 ? (
          <table className="queue-table" aria-labelledby="queue-title" role="table">
            <thead>
              <tr>
                <th scope="col">Pos.</th>
                <th scope="col">Cliente e serviços</th>
                <th scope="col">Horário previsto</th>
              </tr>
            </thead>
            <tbody>
              {waiting.map(({ visit, startsAt, waitMinutes, durationMinutes }, index) => {
                const time = started && startsAt !== null ? formatClock(startsAt) : null;
                return (
                  <tr key={visit.id} role="row">
                    <td className="position-cell">{index + 1}º</td>
                    <th scope="row" className="customer-cell">
                      {visit.customer}
                      <small>{servicesOf(visit)}</small>
                    </th>
                    <td className="metric-cell">
                      <span className="mobile-label" aria-hidden="true">Horário previsto</span>
                      <span className="queue-estimate">
                        {time ? <time dateTime={time}>{time}</time> : 'A confirmar'}
                      </span>
                      <small>
                        {started && waitMinutes !== null && <>Espera de {Math.ceil(waitMinutes)} min · </>}
                        Duração de {durationMinutes} min
                      </small>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="empty-message">Nenhum cliente aguardando.</p>
        )}
      </section>
    </>
  );
}
