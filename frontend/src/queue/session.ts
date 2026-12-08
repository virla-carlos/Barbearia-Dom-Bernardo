import { advanceQueue } from './flow';
import { currentPauses, forecastQueue, planFor, workBlock } from './forecast';
import type { QueueSnapshot, Service } from './forecast';

type Contact = {
  phone: string;
  allowsNotice: boolean;
};

type Registration = Contact & {
  customer: string;
  services: readonly Service[];
};

type SimulatedNotice = {
  visitId: string;
  customer: string;
  at: number;
  mode: 'automatic' | 'manual';
};

export type QueueSession = {
  snapshot: QueueSnapshot;
  started: boolean;
  contacts: Readonly<Record<string, Contact>>;
  notices: readonly SimulatedNotice[];
  nextId: number;
  feedback: string | null;
};

export type SessionAction =
  | { type: 'register'; registration: Registration }
  | { type: 'presence'; visitId: string; present: boolean }
  | { type: 'start' }
  | { type: 'finish'; visitId: string }
  | { type: 'extend'; visitId: string; minutes: number }
  | { type: 'notify'; visitId: string };

type TimedSessionAction = (SessionAction | { type: 'sync-time' }) & { now: number };

const millisecondsPerMinute = 60_000;
const clockFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Sao_Paulo',
});

export function queueTimeNow() {
  return Date.now() / millisecondsPerMinute;
}

export function createQueueSession(now: number): QueueSession {
  return {
    snapshot: { now, active: null, paused: [], waiting: [] },
    started: false,
    contacts: {},
    notices: [],
    nextId: 1,
    feedback: null,
  };
}

export function formatClock(minutes: number) {
  return clockFormatter.format(Math.round(minutes * millisecondsPerMinute));
}

export function formatCountdown(endsAt: number, now: number) {
  const remainingMs = Math.round((endsAt - now) * millisecondsPerMinute);
  const seconds = Math.max(0, Math.ceil(remainingMs / 1_000));
  const minutesText = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secondsText = String(seconds % 60).padStart(2, '0');
  return `${minutesText}:${secondsText}`;
}

function phoneDigits(phone: string) {
  return phone.replace(/[\s().-]/g, '');
}

export function registrationError({ customer, phone, services }: Registration) {
  if (!customer.trim()) return 'Informe o nome de teste do cliente.';
  if (!/^\d{10,11}$/.test(phoneDigits(phone))) return 'Informe um telefone fictício com DDD e 10 ou 11 dígitos.';
  if (services.length === 0) return 'Selecione pelo menos um serviço.';
  return null;
}

export function nextNotice(session: QueueSession) {
  const next = session.started ? forecastQueue(session.snapshot).next : null;
  if (!next || next.startsAt <= session.snapshot.now) return null;

  return {
    visit: next.visit,
    dueAt: next.noticeAt,
    contact: session.contacts[next.visit.id],
    recorded: session.notices.some((notice) => notice.visitId === next.visit.id),
  };
}

function recordNotice(
  session: QueueSession,
  visit: { id: string; customer: string },
  mode: SimulatedNotice['mode'],
): QueueSession {
  return {
    ...session,
    notices: [...session.notices, { visitId: visit.id, customer: visit.customer, at: session.snapshot.now, mode }],
  };
}

function updateQueue(session: QueueSession, snapshot: QueueSnapshot): QueueSession {
  if (!session.started) return { ...session, snapshot };

  const updated = { ...session, snapshot: advanceQueue(snapshot) };
  const notice = nextNotice(updated);

  if (notice?.contact?.allowsNotice && !notice.recorded && notice.dueAt <= snapshot.now) {
    return recordNotice(updated, notice.visit, 'automatic');
  }

  return updated;
}

function nextTransitionAt({ active, paused }: QueueSnapshot) {
  if (active) {
    return workBlock(planFor(active.visit, active.stageIndex), active.stageStartedAt, active.estimatedEndsAt).endsAt;
  }

  return Math.min(...currentPauses(paused).map(({ readyAt }) => readyAt));
}

function syncClock(session: QueueSession, target: number): QueueSession {
  if (!Number.isFinite(target) || target <= session.snapshot.now) return session;
  if (!session.started) return updateQueue(session, { ...session.snapshot, now: target });

  let updated = session;
  // Processa os prazos em ordem quando o navegador atrasa a atualização.
  while (updated.snapshot.now < target) {
    const previousTime = updated.snapshot.now;
    const transitionAt = nextTransitionAt(updated.snapshot);
    const notice = nextNotice(updated);
    const noticeAt = notice?.contact?.allowsNotice && !notice.recorded ? notice.dueAt : Infinity;
    const now = Math.min(
      target,
      transitionAt > previousTime ? transitionAt : Infinity,
      noticeAt > previousTime ? noticeAt : Infinity,
    );
    updated = updateQueue(updated, { ...updated.snapshot, now });
  }

  return updated;
}

export function queueSessionReducer(previous: QueueSession, action: TimedSessionAction): QueueSession {
  const session = syncClock(previous, action.now);
  const { snapshot } = session;

  switch (action.type) {
    case 'sync-time':
      return session;
    case 'register': {
      const { customer, phone, services, allowsNotice } = action.registration;
      const error = registrationError(action.registration);
      if (error) return { ...session, feedback: error };

      const visit = { id: `teste-${session.nextId}`, customer: customer.trim(), services, present: false };
      return updateQueue(
        {
          ...session,
          contacts: { ...session.contacts, [visit.id]: { phone: phoneDigits(phone), allowsNotice } },
          nextId: session.nextId + 1,
          feedback: `${visit.customer} entrou na fila.`,
        },
        { ...snapshot, waiting: [...snapshot.waiting, visit] },
      );
    }
    case 'presence': {
      const visit = snapshot.waiting.find(({ id }) => id === action.visitId);
      if (!visit || visit.present === action.present) return session;

      const waiting = snapshot.waiting.map((entry) =>
        entry.id === action.visitId ? { ...entry, present: action.present } : entry,
      );
      const feedback = action.present
        ? `Presença confirmada para ${visit.customer}.`
        : `${visit.customer} voltou a aguardar presença.`;
      return updateQueue({ ...session, feedback }, { ...snapshot, waiting });
    }
    case 'start': {
      if (session.started) return session;
      const opened = updateQueue({ ...session, started: true }, snapshot);
      const { active } = opened.snapshot;
      const feedback = active
        ? `${active.visit.customer} iniciou o atendimento às ${formatClock(active.startedAt)}.`
        : 'Aguardando presença para iniciar o primeiro atendimento.';
      return { ...opened, feedback };
    }
    case 'finish': {
      if (snapshot.active?.visit.id !== action.visitId) return session;

      return updateQueue(
        { ...session, feedback: `Atendimento de ${snapshot.active.visit.customer} encerrado.` },
        { ...snapshot, active: null },
      );
    }
    case 'extend': {
      const { active, now } = snapshot;
      if (active?.visit.id !== action.visitId) return session;

      const { endsAt } = workBlock(planFor(active.visit, active.stageIndex), active.stageStartedAt, active.estimatedEndsAt);
      const estimatedEndsAt = now + action.minutes;

      if (!Number.isSafeInteger(action.minutes) || action.minutes <= 0 || estimatedEndsAt <= endsAt
        || !Number.isFinite(new Date(estimatedEndsAt * millisecondsPerMinute).getTime())) {
        return { ...session, feedback: 'Informe uma quantidade de minutos que estenda a previsão atual.' };
      }

      return updateQueue(
        { ...session, feedback: `Nova previsão de término às ${formatClock(estimatedEndsAt)}.` },
        { ...snapshot, active: { ...active, estimatedEndsAt } },
      );
    }
    case 'notify': {
      const notice = nextNotice(session);
      if (!notice || notice.visit.id !== action.visitId) {
        return { ...session, feedback: 'Confira o próximo destinatário na fila.' };
      }
      if (!notice.contact?.allowsNotice) {
        return { ...session, feedback: 'O cliente ainda precisa autorizar o aviso.' };
      }
      if (notice.recorded) {
        return { ...session, feedback: 'O aviso deste atendimento já está registrado.' };
      }

      return recordNotice(
        { ...session, feedback: `Aviso simulado para ${notice.visit.customer}.` },
        notice.visit,
        'manual',
      );
    }
  }
}
