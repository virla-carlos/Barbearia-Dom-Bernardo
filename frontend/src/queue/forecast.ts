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

type VisitProgress = {
  visit: Visit;
  startedAt: number;
  stageIndex: number;
  stageStartedAt: number;
};

// Os horários usam minutos desde a meia-noite do dia simulado.
export type QueueSnapshot = {
  now: number;
  active: VisitProgress | null;
  paused: readonly VisitProgress[];
  waiting: readonly Visit[];
};

type WorkPlan = {
  visit: Visit;
  stages: readonly ServiceStage[];
  stageIndex: number;
};

type Resumption = WorkPlan & { readyAt: number };

type VisitEstimate = {
  visit: Visit;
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

function planFor(visit: Visit, stageIndex = 0): WorkPlan {
  return {
    visit,
    stages: visit.services.flatMap((service) => service.stages),
    stageIndex,
  };
}

export function forecastQueue(snapshot: QueueSnapshot) {
  const pauses = snapshot.paused.map((progress) => {
    const plan = planFor(progress.visit, progress.stageIndex);
    const pause = plan.stages[plan.stageIndex];

    return {
      progress,
      plan: { ...plan, stageIndex: plan.stageIndex + 1 },
      readyAt: progress.stageStartedAt + pause.minutes,
    };
  });

  const resumptions: Resumption[] = pauses.map(({ plan, readyAt }) => ({
    ...plan,
    readyAt,
  }));

  function workUntilPause(plan: WorkPlan, startsAt: number) {
    let stageIndex = plan.stageIndex;
    let endsAt = startsAt;

    while (plan.stages[stageIndex]?.kind === 'work') {
      endsAt += plan.stages[stageIndex].minutes;
      stageIndex += 1;
    }

    endsAt = Math.max(snapshot.now, endsAt);
    const pause = plan.stages[stageIndex];

    if (pause) {
      resumptions.push({
        ...plan,
        stageIndex: stageIndex + 1,
        readyAt: endsAt + pause.minutes,
      });
    }

    return endsAt;
  }

  const active = snapshot.active
    ? {
        progress: snapshot.active,
        endsAt: workUntilPause(
          planFor(snapshot.active.visit, snapshot.active.stageIndex),
          snapshot.active.stageStartedAt,
        ),
      }
    : null;

  let barberAvailableAt = active?.endsAt ?? snapshot.now;
  const waiting: VisitEstimate[] = [];
  const beforeNext: ResumptionEstimate[] = [];

  while (waiting.length < snapshot.waiting.length) {
    resumptions.sort((first, second) => first.readyAt - second.readyAt);
    const resumption = resumptions[0];

    if (resumption && resumption.readyAt <= barberAvailableAt) {
      resumptions.shift();
      const startsAt = barberAvailableAt;
      barberAvailableAt = workUntilPause(resumption, startsAt);

      if (waiting.length === 0) {
        beforeNext.push({ visit: resumption.visit, startsAt, endsAt: barberAvailableAt });
      }

      continue;
    }

    const visit = snapshot.waiting[waiting.length];
    const plan = planFor(visit);
    const startsAt = barberAvailableAt;

    waiting.push({
      visit,
      startsAt,
      waitMinutes: startsAt - snapshot.now,
      durationMinutes: plan.stages.reduce((total, stage) => total + stage.minutes, 0),
    });

    barberAvailableAt = workUntilPause(plan, startsAt);
  }

  const firstWaiting = waiting[0];

  return {
    active,
    pauses,
    beforeNext,
    waiting,
    next: firstWaiting
      ? { ...firstWaiting, noticeAt: firstWaiting.startsAt - noticeLeadMinutes }
      : null,
  };
}
