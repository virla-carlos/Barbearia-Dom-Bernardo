import { currentPauses, planFor, workBlock } from './forecast';
import type { QueueSnapshot } from './forecast';

export function advanceQueue(snapshot: QueueSnapshot): QueueSnapshot {
  const { active, now, waiting } = snapshot;
  let paused = snapshot.paused;

  if (active) {
    const plan = planFor(active.visit, active.stageIndex);
    const block = workBlock(plan, active.stageStartedAt, active.estimatedEndsAt);

    if (now < block.endsAt) {
      return snapshot;
    }

    if (plan.stages[block.nextStageIndex]?.kind === 'pause') {
      paused = [
        ...paused,
        {
          visit: active.visit,
          startedAt: active.startedAt,
          stageIndex: block.nextStageIndex,
          stageStartedAt: now,
        },
      ];
    }
  }

  const resumption = currentPauses(paused)
    .filter(({ readyAt }) => readyAt <= now)
    .sort((first, second) => first.readyAt - second.readyAt)[0];

  if (resumption) {
    return {
      ...snapshot,
      active: {
        visit: resumption.progress.visit,
        startedAt: resumption.progress.startedAt,
        stageIndex: resumption.plan.stageIndex,
        stageStartedAt: now,
      },
      paused: paused.filter((progress) => progress !== resumption.progress),
    };
  }

  const firstPresent = waiting.findIndex((visit) => visit.present === true);
  if (firstPresent === -1) {
    return active ? { ...snapshot, active: null, paused } : snapshot;
  }

  return {
    ...snapshot,
    active: {
      visit: waiting[firstPresent],
      startedAt: now,
      stageIndex: 0,
      stageStartedAt: now,
    },
    paused,
    waiting: waiting.filter((_, index) => index !== firstPresent),
  };
}
