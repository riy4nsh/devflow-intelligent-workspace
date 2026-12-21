import { describe, expect, it } from 'vitest';
import { calculateProjectHealth } from '../projectHealth.js';
import {
  addProjectMemberSchema,
  createProjectSchema,
  createWorkItemSchema,
  registerSchema,
} from '../schemas.js';

describe('calculateProjectHealth', () => {
  it('returns 100 healthy when project has no work items', () => {
    const result = calculateProjectHealth({
      totalItems: 0,
      completedItems: 0,
      overdueItems: 0,
      openBugs: 0,
      urgentOpenItems: 0,
    });
    expect(result.score).toBe(100);
    expect(result.status).toBe('healthy');
    expect(result.metrics.completionRate).toBe(1);
  });

  it('returns deterministic healthy score for well-managed project', () => {
    const result = calculateProjectHealth({
      totalItems: 10,
      completedItems: 8,
      overdueItems: 0,
      openBugs: 0,
      urgentOpenItems: 0,
    });
    expect(result.score).toBe(96);
    expect(result.status).toBe('healthy');
    expect(result.penalties.incompletePenalty).toBe(4);
  });

  it('flags at_risk and critical statuses with exact penalties', () => {
    const atRisk = calculateProjectHealth({
      totalItems: 10,
      completedItems: 5,
      overdueItems: 2,
      openBugs: 2,
      urgentOpenItems: 1,
    });
    expect(atRisk.score).toBe(61);
    expect(atRisk.status).toBe('at_risk');

    const critical = calculateProjectHealth({
      totalItems: 10,
      completedItems: 1,
      overdueItems: 8,
      openBugs: 6,
      urgentOpenItems: 5,
    });
    expect(critical.score).toBeLessThan(45);
    expect(critical.status).toBe('critical');
  });
});

describe('shared validation schemas', () => {
  it('enforces strong passwords on registration', () => {
    expect(
      registerSchema.safeParse({
        name: 'Aarav Kulkarni',
        email: 'AARAV@Company.in',
        password: 'weak',
      }).success,
    ).toBe(false);

    const parsed = registerSchema.parse({
      name: 'Aarav Kulkarni',
      email: 'AARAV@Company.in',
      password: 'Password123',
    });
    expect(parsed.email).toBe('aarav@company.in');
  });

  it('normalizes project keys to uppercase and validates format', () => {
    const parsed = createProjectSchema.parse({
      name: 'Core Platform',
      key: 'core',
      description: 'Backend API services',
    });
    expect(parsed.key).toBe('CORE');
    expect(createProjectSchema.safeParse({ name: 'Bad', key: '1INVALID' }).success).toBe(false);
  });

  it('requires email or userId when adding project member', () => {
    expect(addProjectMemberSchema.safeParse({ role: 'developer' }).success).toBe(false);
    expect(
      addProjectMemberSchema.safeParse({ email: 'dev@example.com', role: 'developer' }).success,
    ).toBe(true);
  });

  it('applies defaults for work items and validates labels', () => {
    const parsed = createWorkItemSchema.parse({
      title: 'Implement auth cookies',
      labels: ['auth', 'security-v1'],
    });
    expect(parsed.type).toBe('task');
    expect(parsed.priority).toBe('medium');
    expect(parsed.status).toBe('backlog');
    expect(
      createWorkItemSchema.safeParse({ title: 'Bad label', labels: ['bad label!'] }).success,
    ).toBe(false);
  });
});
