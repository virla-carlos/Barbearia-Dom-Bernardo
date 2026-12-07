import { advanceQueue } from './flow';
import { forecastQueue, planFor, workBlock } from './forecast';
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
  | { type: 'advance-time'; minutes: number }
  | { type: 'notify'; visitId: string };

const endOfDay = 24 * 60;

export const initialQueueSession: QueueSession = {
  snapshot: { now: 9 * 60, active: null, paused: [], waiting: [] },
  started: false,
  contacts: {},
  notices: [],
  nextId: 1,
  feedback: null,
};

export function formatClock(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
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

function advanceClock(session: QueueSession, minutes: number): QueueSession {
  const target = session.snapshot.now + minutes;
  if (!Number.isInteger(minutes) || minutes <= 0 || target >= endOfDay) {
    return { ...session, feedback: 'Avance o relógio dentro do dia de teste.' };
  }

  let updated = session;
  // Avalia cada minuto para aplicar a troca e o aviso na ordem em que vencem.
  for (let now = session.snapshot.now + 1; now <= target; now += 1) {
    updated = updateQueue(updated, { ...updated.snapshot, now });
  }

  return { ...updated, feedback: `Hora de teste atualizada para ${formatClock(target)}.` };
}

export function queueSessionReducer(session: QueueSession, action: SessionAction): QueueSession {
  const { snapshot } = session;

  switch (action.type) {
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

      if (!Number.isInteger(action.minutes) || action.minutes <= 0 || estimatedEndsAt <= endsAt || estimatedEndsAt >= endOfDay) {
        return { ...session, feedback: 'Informe minutos restantes que estendam a previsão dentro do dia de teste.' };
      }

      return updateQueue(
        { ...session, feedback: `Nova previsão de término às ${formatClock(estimatedEndsAt)}.` },
        { ...snapshot, active: { ...active, estimatedEndsAt } },
      );
    }
    case 'advance-time':
      return advanceClock(session, action.minutes);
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
