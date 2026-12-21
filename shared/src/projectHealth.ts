import type { HealthStatus, ProjectHealthDto } from './types.js';

export interface ProjectHealthInput {
  totalItems: number;
  completedItems: number;
  overdueItems: number;
  openBugs: number;
  urgentOpenItems: number;
}

export const HEALTH_WEIGHTS = {
  overdue: 40,
  openBugs: 25,
  urgentOpen: 15,
  incomplete: 20,
} as const;

export const HEALTH_THRESHOLDS = {
  healthy: 75,
  atRisk: 45,
} as const;

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function calculateProjectHealth(input: ProjectHealthInput): ProjectHealthDto {
  const totalItems = Math.max(0, input.totalItems);
  const completedItems = clamp(Math.max(0, input.completedItems), 0, totalItems);
  const activeItems = totalItems - completedItems;
  const overdueItems = clamp(Math.max(0, input.overdueItems), 0, activeItems);
  const openBugs = clamp(Math.max(0, input.openBugs), 0, activeItems);
  const urgentOpenItems = clamp(Math.max(0, input.urgentOpenItems), 0, activeItems);

  if (totalItems === 0) {
    return {
      score: 100,
      status: 'healthy',
      metrics: {
        totalItems: 0,
        completedItems: 0,
        activeItems: 0,
        overdueItems: 0,
        openBugs: 0,
        urgentOpenItems: 0,
        completionRate: 1,
        overdueRate: 0,
        openBugRate: 0,
        urgentOpenRate: 0,
      },
      penalties: {
        overduePenalty: 0,
        bugPenalty: 0,
        urgentPenalty: 0,
        incompletePenalty: 0,
      },
    };
  }

  const completionRate = completedItems / totalItems;
  const overdueRate = activeItems > 0 ? overdueItems / activeItems : 0;
  const openBugRate = activeItems > 0 ? openBugs / activeItems : 0;
  const urgentOpenRate = activeItems > 0 ? urgentOpenItems / activeItems : 0;

  const overduePenalty = roundToTwo(overdueRate * HEALTH_WEIGHTS.overdue);
  const bugPenalty = roundToTwo(openBugRate * HEALTH_WEIGHTS.openBugs);
  const urgentPenalty = roundToTwo(urgentOpenRate * HEALTH_WEIGHTS.urgentOpen);
  const incompletePenalty = roundToTwo((1 - completionRate) * HEALTH_WEIGHTS.incomplete);

  const rawScore = 100 - overduePenalty - bugPenalty - urgentPenalty - incompletePenalty;
  const score = Math.round(clamp(rawScore, 0, 100));

  let status: HealthStatus = 'critical';
  if (score >= HEALTH_THRESHOLDS.healthy) {
    status = 'healthy';
  } else if (score >= HEALTH_THRESHOLDS.atRisk) {
    status = 'at_risk';
  }

  return {
    score,
    status,
    metrics: {
      totalItems,
      completedItems,
      activeItems,
      overdueItems,
      openBugs,
      urgentOpenItems,
      completionRate: roundToTwo(completionRate),
      overdueRate: roundToTwo(overdueRate),
      openBugRate: roundToTwo(openBugRate),
      urgentOpenRate: roundToTwo(urgentOpenRate),
    },
    penalties: {
      overduePenalty,
      bugPenalty,
      urgentPenalty,
      incompletePenalty,
    },
  };
}
