import { serviceCatalog } from '../../../frontend/src/queue/scenarios.ts';
import { createQueueSession, queueDisplay, queueSessionReducer } from '../../../frontend/src/queue/session.ts';
import type { QueueSession, SessionAction } from '../../../frontend/src/queue/session.ts';

type StoredQueue = {
  day: string;
  revision: number | null;
  now: number;
  session: QueueSession | null;
};

type Command =
  | { kind: 'read' | 'tick' }
  | { kind: 'action'; day: string; revision: number | null; action: SessionAction };

const url = Deno.env.get('SUPABASE_URL');
const clockSecret = Deno.env.get('QUEUE_CLOCK_SECRET');
const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

function defaultKey(variable: string, legacy: string) {
  const keys = Deno.env.get(variable);
  return keys ? (JSON.parse(keys) as Record<string, string>).default ?? Deno.env.get(legacy) : Deno.env.get(legacy);
}

const publishableKey = defaultKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const secretKey = defaultKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseAction(value: unknown): SessionAction | null {
  if (!isRecord(value)) return null;

  switch (value.type) {
    case 'start':
    case 'close-intake':
    case 'close-day':
      return { type: value.type };
    case 'register': {
      const registration = value.registration;
      if (!isRecord(registration)) return null;

      const { customer, phone, services, allowsNotice } = registration;
      if (typeof customer !== 'string' || customer.length > 60
        || typeof phone !== 'string' || phone.length > 16
        || typeof allowsNotice !== 'boolean' || !Array.isArray(services)) return null;

      const matchingServices = serviceCatalog.filter(({ name }) => services.includes(name));
      if (matchingServices.length === 0 || matchingServices.length !== services.length) return null;

      return { type: 'register', registration: { customer, phone, allowsNotice, services: matchingServices } };
    }
    case 'presence':
      return typeof value.visitId === 'string' && typeof value.present === 'boolean'
        ? { type: value.type, visitId: value.visitId, present: value.present }
        : null;
    case 'finish':
    case 'notify':
      return typeof value.visitId === 'string' ? { type: value.type, visitId: value.visitId } : null;
    case 'extend':
      return typeof value.visitId === 'string' && typeof value.minutes === 'number'
        ? { type: value.type, visitId: value.visitId, minutes: value.minutes }
        : null;
    default:
      return null;
  }
}

function parseCommand(value: unknown): Command | null {
  if (!isRecord(value)) return null;
  if (value.kind === 'read' || value.kind === 'tick') return { kind: value.kind };
  if (value.kind !== 'action' || typeof value.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.day)) return null;

  const revision = value.revision;
  if (revision !== null && (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1)) return null;

  const action = parseAction(value.action);
  return action ? { kind: 'action', action, day: value.day, revision } : null;
}

function authenticatedClock(received: string | null) {
  if (!clockSecret || !received || received.length !== clockSecret.length) return false;
  let difference = 0;
  for (let index = 0; index < clockSecret.length; index += 1) {
    difference |= clockSecret.charCodeAt(index) ^ received.charCodeAt(index);
  }
  return difference === 0;
}

async function callRpc(name: string, key: string, body: object, authorisation?: string) {
  const requestHeaders: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (authorisation) requestHeaders.Authorization = authorisation;
  else if (key.startsWith('eyJ')) requestHeaders.Authorization = `Bearer ${key}`;

  return await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: requestHeaders,
    body: JSON.stringify(body),
  });
}

function changed(previous: QueueSession, next: QueueSession) {
  return previous.status !== next.status
    || previous.snapshot.active !== next.snapshot.active
    || previous.snapshot.paused !== next.snapshot.paused
    || previous.snapshot.waiting !== next.snapshot.waiting
    || previous.notices !== next.notices;
}

function abbreviatedName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

async function applyCommand(command: Command, key: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const read = await callRpc('read_queue_state', key, {});
    if (!read.ok) throw new Error('read_queue_state failed');
    const current = await read.json() as StoredQueue;
    const previous = current.session ?? createQueueSession(current.now);
    let session = queueSessionReducer(previous, { type: 'sync-time', now: current.now });
    let applied = false;

    if (command.kind === 'action') {
      if (command.day !== current.day || command.revision !== current.revision || changed(previous, session)) {
        session = { ...session, feedback: 'A fila foi atualizada. Confira o painel e tente novamente.' };
      } else {
        const updated = queueSessionReducer(session, { ...command.action, now: current.now });
        applied = changed(session, updated);
        session = updated;
      }
    }

    let revision = current.revision;
    if (changed(previous, session)) {
      const write = await callRpc('save_queue_state', key, {
        p_day: current.day,
        p_revision: revision,
        p_state: { ...session, feedback: null },
        p_public_state: queueDisplay(session, abbreviatedName),
      });
      if (!write.ok) throw new Error('save_queue_state failed');
      if (!(await write.json())) continue;
      revision = (revision ?? 0) + 1;
    }

    if (command.kind === 'tick') return reply({ updated: revision !== current.revision });

    return reply({ ...current, revision, session, applied });
  }

  return reply({ error: 'A fila recebeu várias atualizações. Confira o painel e tente novamente.' }, 409);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply({ error: 'Use POST para operar a fila.' }, 405);
  if (!url || !publishableKey || !secretKey) return reply({ error: 'A conexão com a fila precisa ser configurada.' }, 503);

  try {
    const command = parseCommand(await request.json().catch(() => null));
    if (!command) return reply({ error: 'Confira os dados da operação.' }, 400);

    if (command.kind === 'tick') {
      if (!authenticatedClock(request.headers.get('x-queue-clock-secret'))) {
        return reply({ error: 'A rotina do relógio precisa estar autorizada.' }, 403);
      }
    } else {
      const authorization = request.headers.get('Authorization');
      if (!authorization?.startsWith('Bearer ')) return reply({ error: 'Entre com a conta da assistente.' }, 401);

      const verification = await callRpc('queue_is_operator', publishableKey, {}, authorization);
      if (verification.status === 401) return reply({ error: 'Entre novamente com a conta da assistente.' }, 401);
      if (verification.status === 403) return reply({ error: 'Esta conta aguarda autorização para operar a fila.' }, 403);
      if (!verification.ok) throw new Error('queue_is_operator failed');
      if (await verification.json() !== true) return reply({ error: 'Esta conta aguarda autorização para operar a fila.' }, 403);
    }

    return await applyCommand(command, secretKey);
  } catch (error) {
    console.error('Falha ao operar a fila', error instanceof Error ? error.message : 'erro inesperado');
    return reply({ error: 'A operação da fila está indisponível. Tente novamente.' }, 503);
  }
});
