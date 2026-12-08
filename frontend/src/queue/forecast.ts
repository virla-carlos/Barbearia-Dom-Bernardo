export type ServiceStage = {
  kind: 'work' | 'pause';
  minutes: number;
};

export type Service = {
  name: string;
  stages: readonly ServiceStage[];
};

export type Visit = {
  id: string;
  customer: string;
  services: readonly Service[];
};

type WaitingVisit = Visit & { present?: boolean };

type VisitProgress = {
  visit: Visit;
  startedAt: number;
  stageIndex: number;
  stageStartedAt: number;
  estimatedEndsAt?: number;
};

// Os horários da sessão usam minutos desde a época Unix, com fração para os segundos.
export type QueueSnapshot = {
  now: number;
  active: VisitProgress | null;
  paused: readonly VisitProgress[];
  waiting: readonly WaitingVisit[];
};

type WorkPlan = {
  visit: Visit;
  stages: readonly ServiceStage[];
  stageIndex: number;
};

type Resumption = WorkPlan & { readyAt: number };

type VisitEstimate = {
  visit: WaitingVisit;
  startsAt: number;
  waitMinutes: number;
  durationMinutes: number;
};

type ResumptionEstimate = {
  visit: Visit;
  startsAt: number;
  endsAt: number;
};

const noticeLeadMinutes = 15;

export function planFor(visit: Visit, stageIndex = 0): WorkPlan {
  return {
    visit,
    stages: visit.services.flatMap((service) => service.stages),
    stageIndex,
  };
}

export function workBlock(plan: WorkPlan, startsAt: number, estimatedEndsAt?: number) {
  let stageIndex = plan.stageIndex;
  let endsAt = startsAt;

  while (plan.stages[stageIndex]?.kind === 'work') {
    endsAt += plan.stages[stageIndex].minutes;
    stageIndex += 1;
  }

  return { endsAt: estimatedEndsAt ?? endsAt, nextStageIndex: stageIndex };
}

export function currentPauses(paused: readonly VisitProgress[]) {
  return paused.map((progress) => {
    const plan = planFor(progress.visit, progress.stageIndex);
    const pause = plan.stages[plan.stageIndex];

    return {
      progress,
      plan: { ...plan, stageIndex: plan.stageIndex + 1 },
      readyAt: progress.stageStartedAt + pause.minutes,
    };
  });
}

export function forecastQueue(snapshot: QueueSnapshot) {
  const pauses = currentPauses(snapshot.paused);
  const resumptions: Resumption[] = pauses.map(({ plan, readyAt }) => ({
    ...plan,
    readyAt,
  }));
  let activeCompletesAt: number | null = null;

  function scheduleWork(plan: WorkPlan, startsAt: number, estimatedEndsAt?: number) {
    const { endsAt, nextStageIndex } = workBlock(plan, startsAt, estimatedEndsAt);
    const availableAt = Math.max(snapshot.now, endsAt);
    const pause = plan.stages[nextStageIndex];

    if (pause?.kind === 'pause') {
      resumptions.push({
        ...plan,
        stageIndex: nextStageIndex + 1,
        readyAt: availableAt + pause.minutes,
      });
    } else if (plan.visit.id === snapshot.active?.visit.id) {
      activeCompletesAt = availableAt;
    }

    return availableAt;
  }

  const active = snapshot.active
    ? {
        progress: snapshot.active,
        endsAt: scheduleWork(
          planFor(snapshot.active.visit, snapshot.active.stageIndex),
          snapshot.active.stageStartedAt,
          snapshot.active.estimatedEndsAt,
        ),
      }
    : null;

  const waitingPlans = snapshot.waiting.map((visit) => {
    const plan = planFor(visit);
    const durationMinutes = plan.stages.reduce((total, stage) => total + stage.minutes, 0);
    return { visit, plan, durationMinutes };
  });
  const beforeNext: ResumptionEstimate[] = [];

  if (!active && waitingPlans.length > 0 && waitingPlans.every(({ visit }) => visit.present !== true)) {
    return {
      active,
      pauses,
      beforeNext,
      waiting: waitingPlans.map(({ visit, durationMinutes }) => ({
        visit,
        durationMinutes,
        startsAt: null,
        waitMinutes: null,
      })),
      next: null,
      awaitingPresence: true,
    };
  }

  let barberAvailableAt = active?.endsAt ?? snapshot.now;
  const waiting: VisitEstimate[] = [];

  while (waiting.length < waitingPlans.length || (active && activeCompletesAt === null && resumptions.length > 0)) {
    const hasWaiting = waiting.length < waitingPlans.length;
    resumptions.sort((first, second) => first.readyAt - second.readyAt);
    const resumption = resumptions[0];

    if (resumption && (!hasWaiting || resumption.readyAt <= barberAvailableAt)) {
      resumptions.shift();
      const startsAt = Math.max(barberAvailableAt, resumption.readyAt);
      barberAvailableAt = scheduleWork(resumption, startsAt);

      if (hasWaiting && waiting.length === 0) {
        beforeNext.push({ visit: resumption.visit, startsAt, endsAt: barberAvailableAt });
      }

      continue;
    }

    const { visit, plan, durationMinutes } = waitingPlans[waiting.length];
    const startsAt = barberAvailableAt;

    waiting.push({
      visit,
      startsAt,
      waitMinutes: startsAt - snapshot.now,
      durationMinutes,
    });

    barberAvailableAt = scheduleWork(plan, startsAt);
  }

  const firstWaiting = waiting[0];

  return {
    active: active ? { ...active, completesAt: activeCompletesAt ?? active.endsAt } : null,
    pauses,
    beforeNext,
    waiting,
    awaitingPresence: false,
    next: firstWaiting
      ? { ...firstWaiting, noticeAt: firstWaiting.startsAt - noticeLeadMinutes }
      : null,
  };
}
