import type { QueueSnapshot, Service, Visit } from './forecast';

const fade: Service = {
  name: 'Corte disfarçado',
  stages: [{ kind: 'work', minutes: 20 }],
};

const scissors: Service = {
  name: 'Corte na tesoura',
  stages: [{ kind: 'work', minutes: 10 }],
};

const pigmentation: Service = {
  name: 'Pigmentação',
  stages: [
    { kind: 'work', minutes: 10 },
    { kind: 'pause', minutes: 30 },
    { kind: 'work', minutes: 10 },
  ],
};

export const serviceCatalog = [fade, scissors, pigmentation] as const;

const ana: Visit = { id: 'ana', customer: 'Ana M.', services: [pigmentation] };
const bruno: Visit = { id: 'bruno', customer: 'Bruno P.', services: [fade, scissors] };

const waiting: readonly Visit[] = [
  { id: 'carla', customer: 'Carla R.', services: [fade, scissors, pigmentation] },
  { id: 'diego', customer: 'Diego L.', services: [fade] },
  { id: 'elisa', customer: 'Elisa N.', services: [scissors] },
];

const brunoInProgress = {
  visit: bruno,
  startedAt: 9 * 60 + 25,
  stageIndex: 0,
  stageStartedAt: 9 * 60 + 25,
};

const simple: QueueSnapshot = {
  now: 9 * 60 + 30,
  active: brunoInProgress,
  paused: [],
  waiting,
};

const atHandoff: QueueSnapshot = {
  ...simple,
  now: 9 * 60 + 55,
  waiting: waiting.map((visit) => ({ ...visit, present: visit.id !== 'carla' })),
};

export const scenarios = [
  {
    id: 'simultaneous',
    label: 'Atendimentos simultâneos',
    snapshot: {
      ...simple,
      paused: [
        { visit: ana, startedAt: 9 * 60 + 10, stageIndex: 1, stageStartedAt: 9 * 60 + 20 },
      ],
    },
  },
  { id: 'simple', label: 'Corte único', snapshot: simple },
  {
    id: 'empty',
    label: 'Fila vazia',
    snapshot: { now: simple.now, active: null, paused: [], waiting: [] },
  },
  { id: 'automatic-start', label: 'Início automático', snapshot: atHandoff },
  {
    id: 'awaiting-presence',
    label: 'Aguardando presença',
    snapshot: {
      ...atHandoff,
      waiting: waiting.map((visit) => ({ ...visit, present: false })),
    },
  },
  {
    id: 'extended',
    label: 'Atendimento prorrogado',
    snapshot: {
      ...atHandoff,
      active: { ...brunoInProgress, estimatedEndsAt: 10 * 60 + 10 },
    },
  },
] satisfies readonly { id: string; label: string; snapshot: QueueSnapshot }[];
