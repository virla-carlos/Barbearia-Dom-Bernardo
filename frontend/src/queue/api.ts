import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { QueueDisplay, QueueSession, SessionAction } from './session';

export type QueueVersion = {
  day: string;
  revision: number | null;
  now: number;
};

export type PublicQueue = QueueVersion & { queue: QueueDisplay | null };
export type OperatorQueue = QueueVersion & { session: QueueSession };

type ActionResult = OperatorQueue & { applied: boolean };

function client() {
  if (!supabase) throw new Error('Configure a conexão com o Supabase.');
  return supabase;
}

export async function readPublicQueue(): Promise<PublicQueue> {
  const { data, error } = await client().rpc('read_public_queue').single<PublicQueue>();
  if (error || !data) throw new Error('A fila está temporariamente indisponível.');
  return data;
}

async function invokeQueue<T>(command: { kind: string } & Record<string, unknown>): Promise<T> {
  const { data, error } = await client().functions.invoke<T>('atualizar-fila', { body: command });

  if (error instanceof FunctionsHttpError) {
    const response: unknown = await error.context.json().catch(() => null);
    if (response && typeof response === 'object' && 'error' in response && typeof response.error === 'string') {
      throw new Error(response.error);
    }
  }

  if (error || !data) throw new Error('Confira a conexão com o painel e tente novamente.');
  return data;
}

export function readOperatorQueue() {
  return invokeQueue<OperatorQueue>({ kind: 'read' });
}

export function updateOperatorQueue({ day, revision }: QueueVersion, action: SessionAction) {
  const payload = action.type === 'register'
    ? {
        type: action.type,
        registration: {
          ...action.registration,
          services: action.registration.services.map(({ name }) => name),
        },
      }
    : action;

  return invokeQueue<ActionResult>({ kind: 'action', day, revision, action: payload });
}
