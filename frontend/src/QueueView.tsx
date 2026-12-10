import { formatClock, formatCountdown, isQueueOperating, queueStatusLabels } from './queue/session';
import type { QueueDisplay } from './queue/session';

type QueueViewProps = {
  queue: QueueDisplay;
  now: number;
};

function estimatedProgress(now: number, startedAt: number, completesAt: number) {
  const estimatedDuration = completesAt - startedAt;
  if (estimatedDuration <= 0) return 0;

  return Math.max(0, Math.min(1, (now - startedAt) / estimatedDuration));
}

export function QueueView({ queue, now }: QueueViewProps) {
  const { status, active, pauses, next, beforeNext, waiting, awaitingPresence } = queue;
  const operating = isQueueOperating(status);
  const readyToClose = status === 'intake-closed' && !active && pauses.length === 0 && waiting.length === 0;
  const queueStatus = awaitingPresence ? 'Aguardando confirmação de presença.' : 'A próxima chamada aparece quando há alguém na fila.';

  return (
    <>
      {status === 'intake-closed' && (
        <p className="queue-status panel" role="status">
          {readyToClose ? 'Entrada encerrada. Atendimentos do dia concluídos.' : 'Entrada encerrada. Atendimento aos clientes já inscritos.'}
        </p>
      )}
      <div className="queue-overview">
        <section className="panel queue-current" aria-labelledby="ongoing-title">
          <h2 id="ongoing-title">Em atendimento</h2>
          {active ? (
            <div className="active-visit">
              <div>
                <h3 className="queue-customer">{active.visit.customer}</h3>
                <p className="visit-services">{active.visit.services}</p>
                <p className="visit-timing">
                  Início às {formatClock(active.startedAt)} · Etapa prevista até {formatClock(active.endsAt)}
                </p>
              </div>
              <div className="queue-timer">
                <span className="queue-timer-label" id="countdown-label">Tempo restante estimado</span>
                <strong className="countdown-value" role="timer" aria-labelledby="countdown-label">
                  {formatCountdown(active.completesAt, now)}
                </strong>
              </div>
              <progress
                className="queue-progress"
                aria-label="Progresso estimado do atendimento"
                max={1}
                value={estimatedProgress(now, active.startedAt, active.completesAt)}
              />
            </div>
          ) : (
            <p className="empty-message">
              {pauses.length > 0
                ? 'Aguardando a retomada.'
                : operating && !readyToClose ? 'O barbeiro está disponível.' : queueStatusLabels[status]}
            </p>
          )}
          {pauses.length > 0 && (
            <ul className="ongoing-list" aria-label="Atendimentos em pausa">
              {pauses.map(({ visit, startedAt, readyAt }) => (
                <li key={visit.id}>
                  <div className="ongoing-heading">
                    <strong>{visit.customer}</strong>
                    <span className="visit-state">Em pausa</span>
                  </div>
                  <p className="visit-services">{visit.services}</p>
                  <p className="visit-timing">
                    Pausa desde {formatClock(startedAt)} · Fim previsto às {formatClock(readyAt)}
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
              <p className="queue-customer">{next.customer}</p>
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
            <p className="empty-message">
              {readyToClose || status === 'closed' ? 'Nenhuma chamada pendente.' : operating ? queueStatus : 'A previsão aparece após o início da fila.'}
            </p>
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
              {waiting.map(({ visit, startsAt, durationMinutes }, index) => {
                const time = startsAt === null ? null : formatClock(startsAt);
                const waitMinutes = startsAt === null ? null : Math.max(0, Math.ceil(startsAt - now));
                return (
                  <tr key={visit.id} role="row">
                    <td className="position-cell">{index + 1}º</td>
                    <th scope="row" className="customer-cell">
                      {visit.customer}
                      <small>{visit.services}</small>
                    </th>
                    <td className="metric-cell">
                      <span className="mobile-label" aria-hidden="true">Horário previsto</span>
                      <span className="queue-estimate">
                        {time ? <time dateTime={time}>{time}</time> : 'A confirmar'}
                      </span>
                      <small>
                        {waitMinutes !== null && <>Espera de {waitMinutes} min · </>}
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
