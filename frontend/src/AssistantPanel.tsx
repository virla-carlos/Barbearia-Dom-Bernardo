import { useState } from 'react';
import type { FormEvent } from 'react';
import { forecastQueue } from './queue/forecast';
import { serviceCatalog } from './queue/scenarios';
import { canCloseQueueDay, formatClock, isQueueOperating, nextNotice, queueStatusLabels, registrationError } from './queue/session';
import type { QueueSession, SessionAction } from './queue/session';

type AssistantPanelProps = {
  session: QueueSession;
  dispatch: (action: SessionAction) => boolean | Promise<boolean>;
  pending?: boolean;
  requestError?: string | null;
};

export function AssistantPanel({ session, dispatch, pending = false, requestError }: AssistantPanelProps) {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const services = serviceCatalog.filter((service) => selected.includes(service.name));
  const duration = services.flatMap((service) => service.stages).reduce((total, stage) => total + stage.minutes, 0);
  const { snapshot, status, feedback, notices } = session;
  const { active, pauses } = forecastQueue(snapshot);
  const notice = nextNotice(session);
  const registrationOpen = status === 'open' && !pending;
  const readyToClose = canCloseQueueDay(session);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!registrationOpen) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const registration = {
      customer: String(fields.get('customer') ?? ''),
      phone: String(fields.get('phone') ?? ''),
      allowsNotice: fields.has('allowsNotice'),
      services,
    };
    const error = registrationError(registration);
    setFormError(error);
    if (error) return;

    if (await dispatch({ type: 'register', registration })) {
      form.reset();
      setSelected([]);
    }
  }

  function extend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || pending) return;

    const fields = new FormData(event.currentTarget);
    dispatch({ type: 'extend', visitId: active.progress.visit.id, minutes: Number(fields.get('minutes')) });
  }

  return (
    <>
      <section className="panel assistant-toolbar" aria-labelledby="assistant-operations">
        <div>
          <h2 id="assistant-operations">Operação da fila</h2>
          <p className="empty-message">{queueStatusLabels[status]}</p>
          {status === 'intake-closed' && readyToClose && (
            <p className="assistant-form-note">Pronta para encerrar.</p>
          )}
        </div>
        <div className="assistant-clock">
          <div className="simulation-time">
            <span>Hora atual</span>
            <time dateTime={formatClock(snapshot.now)}>{formatClock(snapshot.now)}</time>
          </div>
        </div>
        <div className="assistant-actions">
          {status === 'awaiting-opening' && (
            <button className="test-button test-button-primary" type="button" disabled={pending} onClick={() => dispatch({ type: 'start' })}>
              Iniciar fila
            </button>
          )}
          {status === 'open' && (
            <button className="test-button" type="button" disabled={pending} onClick={() => dispatch({ type: 'close-intake' })}>
              Encerrar entrada na fila
            </button>
          )}
          {isQueueOperating(status) && (
            <button
              className="test-button test-button-primary"
              type="button"
              disabled={pending || !readyToClose}
              onClick={() => dispatch({ type: 'close-day' })}
            >
              Encerrar fila do dia
            </button>
          )}
        </div>
        {requestError && <p className="assistant-feedback assistant-error" role="alert">{requestError}</p>}
        {feedback && !requestError && <p className="assistant-feedback" role="status">{feedback}</p>}
      </section>

      <div className="assistant-grid">
        <section className="panel" aria-labelledby="registration-title">
          <h2 id="registration-title">Cadastrar cliente</h2>
          <form className="assistant-form" onSubmit={register}>
            <label htmlFor="test-customer">Nome de teste</label>
            <input id="test-customer" name="customer" autoComplete="off" maxLength={60} required disabled={!registrationOpen} />
            <label htmlFor="test-phone">Telefone fictício com DDD</label>
            <input id="test-phone" name="phone" type="tel" autoComplete="off" maxLength={16} required disabled={!registrationOpen} />
            <fieldset className="service-options" disabled={!registrationOpen}>
              <legend>Serviços solicitados</legend>
              {serviceCatalog.map((service) => (
                <label className="test-checkbox" key={service.name}>
                  <input
                    type="checkbox"
                    checked={selected.includes(service.name)}
                    onChange={(event) => {
                      const { checked } = event.currentTarget;
                      setSelected((names) => checked ? [...names, service.name] : names.filter((name) => name !== service.name));
                    }}
                  />
                  <span>{service.name}</span>
                  <span className="service-duration">{service.stages.reduce((total, stage) => total + stage.minutes, 0)} min</span>
                </label>
              ))}
            </fieldset>
            <p className="assistant-form-note">Duração estimada <strong>{duration} min</strong></p>
            <label className="test-checkbox">
              <input name="allowsNotice" type="checkbox" disabled={!registrationOpen} />
              <span>Cliente autorizou o aviso</span>
            </label>
            {formError && <p className="assistant-error" role="alert">{formError}</p>}
            <button className="test-button test-button-primary" type="submit" disabled={!registrationOpen}>
              Cadastrar na fila
            </button>
          </form>
        </section>

        <section className="panel" aria-labelledby="current-visit-title">
          <h2 id="current-visit-title">Atendimento em andamento</h2>
          {active ? (
            <>
              <p className="next-customer">{active.progress.visit.customer}</p>
              <p className="empty-message">{active.progress.visit.services.map((service) => service.name).join(' + ')}</p>
              <dl className="call-times">
                <div><dt>Início</dt><dd>{formatClock(active.progress.startedAt)}</dd></div>
                <div><dt>Término previsto da etapa</dt><dd>{formatClock(active.endsAt)}</dd></div>
              </dl>
              <form key={active.progress.visit.id} className="assistant-form" onSubmit={extend}>
                <label htmlFor="remaining-minutes">Minutos restantes</label>
                <div className="assistant-actions">
                  <input id="remaining-minutes" name="minutes" type="number" min={1} step={1} required disabled={pending} />
                  <button className="test-button" type="submit" disabled={pending}>Estender atendimento</button>
                </div>
                <button
                  className="test-button"
                  type="button"
                  disabled={pending}
                  onClick={() => dispatch({ type: 'finish', visitId: active.progress.visit.id })}
                >
                  Encerrar atendimento
                </button>
              </form>
            </>
          ) : (
            <p className="empty-message">{isQueueOperating(status) ? 'O barbeiro está disponível.' : 'Nenhum atendimento em andamento.'}</p>
          )}
          {pauses.length > 0 && (
            <ul className="assistant-list" aria-label="Atendimentos em pausa">
              {pauses.map(({ progress, readyAt }) => (
                <li key={progress.visit.id}>
                  <strong>{progress.visit.customer}</strong>
                  <span>Em pausa até {formatClock(readyAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="assistant-grid">
        <section className="panel" aria-labelledby="presence-title">
          <h2 id="presence-title">Presença na fila</h2>
          {snapshot.waiting.length > 0 ? (
            <ol className="assistant-list">
              {snapshot.waiting.map((visit) => (
                <li key={visit.id}>
                  <div>
                    <strong>{visit.customer}</strong>
                    <p className="assistant-form-note">{visit.present ? 'Presença confirmada' : 'Presença pendente'}</p>
                  </div>
                  <button
                    type="button"
                    className="test-button"
                    disabled={pending}
                    aria-label={visit.present ? `Marcar ${visit.customer} como a caminho` : `Confirmar presença de ${visit.customer}`}
                    onClick={() => dispatch({ type: 'presence', visitId: visit.id, present: !visit.present })}
                  >
                    {visit.present ? 'Marcar a caminho' : 'Confirmar presença'}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty-message">Nenhum cliente aguardando.</p>
          )}
        </section>

        <section className="panel" aria-labelledby="notice-title">
          <h2 id="notice-title">Avisos simulados</h2>
          {notice ? (
            <>
              <p className="next-customer">{notice.visit.customer}</p>
              {notice.contact && <p className="assistant-form-note">Telefone de teste {notice.contact.phone}</p>}
              <p className="empty-message">
                {notice.recorded
                  ? 'Aviso já registrado para este atendimento.'
                  : notice.contact?.allowsNotice
                    ? `Aviso automático previsto para ${formatClock(notice.dueAt)}.`
                    : 'Aguardando autorização para enviar o aviso.'}
              </p>
              <button
                className="test-button notice-button"
                type="button"
                disabled={pending || !notice.contact?.allowsNotice || notice.recorded}
                onClick={() => dispatch({ type: 'notify', visitId: notice.visit.id })}
              >
                Antecipar aviso
              </button>
            </>
          ) : (
            <p className="empty-message">O destinatário aparece quando há uma próxima chamada prevista.</p>
          )}
          {notices.length > 0 && (
            <ul className="assistant-list" aria-label="Histórico de avisos simulados">
              {notices.map(({ visitId, customer, at, mode }) => (
                <li key={visitId}>
                  <strong>{customer}</strong>
                  <span>{formatClock(at)} · {mode === 'manual' ? 'Antecipado' : 'Automático'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
