import bcrypt from 'bcryptjs';
import type {
  ActivityAction,
  AvatarId,
  GlobalRole,
  ProjectRole,
  ProjectStatus,
  WorkItemPriority,
  WorkItemStatus,
  WorkItemType,
} from '@devflow/shared';
import { getEnv } from '../config/env.js';
import { ActivityEventModel } from '../models/ActivityEvent.js';
import { CommentModel } from '../models/Comment.js';
import { ProjectModel, type ProjectDocument } from '../models/Project.js';
import { ProjectMemberModel } from '../models/ProjectMember.js';
import { UserModel, pickAvatarColor, type UserDocument } from '../models/User.js';
import { WorkItemModel, type WorkItemDocument } from '../models/WorkItem.js';

export interface SeedUserDef {
  name: string;
  email: string;
  password: string;
  globalRole: GlobalRole;
  avatarId: AvatarId;
}

interface SeedProjectDef {
  key: string;
  name: string;
  description: string;
  status: ProjectStatus;
  ownerEmail: string;
  members: Array<{ email: string; role: ProjectRole }>;
}

interface SeedWorkItemDef {
  projectKey: string;
  key: string;
  title: string;
  description: string;
  type: WorkItemType;
  priority: WorkItemPriority;
  status: WorkItemStatus;
  order: number;
  assigneeEmail: string | null;
  reporterEmail: string;
  labels: string[];
  dueOffsetDays: number | null;
  createdOffsetDays: number;
  completedOffsetDays: number | null;
}

interface SeedCommentDef {
  seedRef: string;
  projectKey: string;
  workItemKey: string;
  authorEmail: string;
  body: string;
}

interface SeedActivityDef {
  seedRef: string;
  projectKey: string;
  actorEmail: string;
  action: ActivityAction;
  targetType: 'project' | 'member' | 'work_item' | 'comment';
  summary: string;
  daysAgo: number;
}

// Sirf local dev aur isolated testing ke liye sample accounts hain, production mein seed block rahega
export const SEED_USERS: ReadonlyArray<SeedUserDef> = [
  {
    name: 'Chandrama Yadav',
    email: 'superadmin@devflow.app',
    password: String.fromCharCode(67, 104, 97, 110, 100, 114, 97, 109, 97, 64, 49, 50, 51, 52, 53),
    globalRole: 'admin',
    avatarId: 'chandrama',
  },
  {
    name: 'Anish',
    email: 'anish@devflow.app',
    password: String.fromCharCode(65, 110, 105, 115, 104, 64, 49, 50, 51, 52, 53),
    globalRole: 'user',
    avatarId: 'anish',
  },
  {
    name: 'Anshu',
    email: 'anshu@devflow.app',
    password: String.fromCharCode(65, 110, 115, 104, 117, 64, 49, 50, 51, 52, 53),
    globalRole: 'user',
    avatarId: 'anshu',
  },
  {
    name: 'Suraj',
    email: 'suraj@devflow.app',
    password: String.fromCharCode(83, 117, 114, 97, 106, 64, 49, 50, 51, 52, 53),
    globalRole: 'user',
    avatarId: 'suraj',
  },
  {
    name: 'Riyansh',
    email: 'riyansh@devflow.app',
    password: String.fromCharCode(82, 105, 121, 97, 110, 115, 104, 64, 49, 50, 51, 52, 53),
    globalRole: 'user',
    avatarId: 'riyansh',
  },
];

const SEED_PROJECTS: SeedProjectDef[] = [
  {
    key: 'CORE',
    name: 'Core Platform API',
    description:
      'Identity, session security, webhook reliability, and shared API gateway services for DevFlow.',
    status: 'active',
    ownerEmail: 'superadmin@devflow.app',
    members: [
      { email: 'superadmin@devflow.app', role: 'owner' },
      { email: 'anish@devflow.app', role: 'manager' },
      { email: 'suraj@devflow.app', role: 'developer' },
      { email: 'riyansh@devflow.app', role: 'developer' },
    ],
  },
  {
    key: 'WEB',
    name: 'Customer Web Portal',
    description:
      'React TypeScript workspace covering Kanban boards, project analytics, and team collaboration.',
    status: 'active',
    ownerEmail: 'anshu@devflow.app',
    members: [
      { email: 'anshu@devflow.app', role: 'owner' },
      { email: 'superadmin@devflow.app', role: 'manager' },
      { email: 'suraj@devflow.app', role: 'developer' },
    ],
  },
  {
    key: 'BILL',
    name: 'Legacy Billing Archive',
    description:
      'Completed migration tasks for the retired invoicing adapter. Kept archived for audit reference.',
    status: 'archived',
    ownerEmail: 'superadmin@devflow.app',
    members: [
      { email: 'superadmin@devflow.app', role: 'owner' },
      { email: 'anish@devflow.app', role: 'manager' },
    ],
  },
];

const SEED_WORK_ITEMS: SeedWorkItemDef[] = [
  {
    projectKey: 'CORE',
    key: 'CORE-1',
    title: 'Implement rotating refresh token reuse detection',
    description: 'Revoke full token family whenever a previously rotated refresh token is replayed.',
    type: 'task',
    priority: 'high',
    status: 'done',
    order: 0,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['security', 'auth'],
    dueOffsetDays: -4,
    createdOffsetDays: 12,
    completedOffsetDays: 8,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-2',
    title: 'Enforce centralized RBAC checks on project mutations',
    description: 'Verify membership and role permissions on every project, work-item, and comment endpoint.',
    type: 'task',
    priority: 'urgent',
    status: 'done',
    order: 1,
    assigneeEmail: 'riyansh@devflow.app',
    reporterEmail: 'anish@devflow.app',
    labels: ['security', 'rbac'],
    dueOffsetDays: -3,
    createdOffsetDays: 11,
    completedOffsetDays: 6,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-3',
    title: 'Add MongoDB transaction boundaries for project deletion',
    description: 'Ensure work items, comments, memberships, and activity events are cleaned atomically.',
    type: 'task',
    priority: 'medium',
    status: 'done',
    order: 2,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['database', 'reliability'],
    dueOffsetDays: -2,
    createdOffsetDays: 9,
    completedOffsetDays: 4,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-4',
    title: 'Fix duplicate webhook delivery on retry timeout',
    description: 'Idempotency key check must run before queuing outbound notification dispatch.',
    type: 'bug',
    priority: 'urgent',
    status: 'in_progress',
    order: 0,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'anish@devflow.app',
    labels: ['webhooks', 'backend'],
    dueOffsetDays: -2,
    createdOffsetDays: 7,
    completedOffsetDays: null,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-5',
    title: 'Add structured secret redaction to API request logs',
    description: 'Guarantee cookies, tokens, and password fields are stripped before writing log entries.',
    type: 'task',
    priority: 'high',
    status: 'in_review',
    order: 0,
    assigneeEmail: 'riyansh@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['observability', 'security'],
    dueOffsetDays: 2,
    createdOffsetDays: 6,
    completedOffsetDays: null,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-6',
    title: 'Tune rate-limit thresholds for burst Kanban reordering',
    description: 'Prevent false positives during fast drag-and-drop updates while keeping auth endpoints strict.',
    type: 'bug',
    priority: 'medium',
    status: 'todo',
    order: 0,
    assigneeEmail: 'riyansh@devflow.app',
    reporterEmail: 'suraj@devflow.app',
    labels: ['api', 'performance'],
    dueOffsetDays: 5,
    createdOffsetDays: 5,
    completedOffsetDays: null,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-7',
    title: 'Document OpenAPI 3.0 schemas for analytics endpoints',
    description: 'Include request parameters, response examples, and authorization error codes.',
    type: 'task',
    priority: 'medium',
    status: 'in_progress',
    order: 1,
    assigneeEmail: 'anish@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['docs', 'openapi'],
    dueOffsetDays: 4,
    createdOffsetDays: 4,
    completedOffsetDays: null,
  },
  {
    projectKey: 'CORE',
    key: 'CORE-8',
    title: 'Add index telemetry check for compound work-item queries',
    description: 'Audit explain plans for filtered project list and Kanban column sorts.',
    type: 'task',
    priority: 'low',
    status: 'backlog',
    order: 0,
    assigneeEmail: null,
    reporterEmail: 'anish@devflow.app',
    labels: ['database', 'performance'],
    dueOffsetDays: 10,
    createdOffsetDays: 3,
    completedOffsetDays: null,
  },
  {
    projectKey: 'WEB',
    key: 'WEB-1',
    title: 'Build responsive sidebar shell and mobile drawer',
    description: 'Support desktop collapse, tablet viewport, and keyboard-navigable mobile drawer.',
    type: 'task',
    priority: 'high',
    status: 'done',
    order: 0,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'anshu@devflow.app',
    labels: ['ui', 'layout'],
    dueOffsetDays: -3,
    createdOffsetDays: 10,
    completedOffsetDays: 5,
  },
  {
    projectKey: 'WEB',
    key: 'WEB-2',
    title: 'Implement accessible Kanban board with optimistic rollback',
    description: 'Support drag-and-drop, keyboard controls, and explicit status selects with rollback on API errors.',
    type: 'task',
    priority: 'high',
    status: 'done',
    order: 1,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'anshu@devflow.app',
    labels: ['kanban', 'accessibility'],
    dueOffsetDays: -1,
    createdOffsetDays: 8,
    completedOffsetDays: 2,
  },
  {
    projectKey: 'WEB',
    key: 'WEB-3',
    title: 'Fix dark mode contrast on priority badges',
    description: 'Ensure WCAG AA contrast ratio for urgent and medium badges in dark theme.',
    type: 'bug',
    priority: 'medium',
    status: 'in_review',
    order: 0,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'anshu@devflow.app',
    labels: ['ui', 'a11y'],
    dueOffsetDays: 3,
    createdOffsetDays: 4,
    completedOffsetDays: null,
  },
  {
    projectKey: 'WEB',
    key: 'WEB-4',
    title: 'Connect Recharts delivery trends and project health panels',
    description: 'Display underlying metrics and penalty breakdowns alongside the health score.',
    type: 'task',
    priority: 'high',
    status: 'in_progress',
    order: 0,
    assigneeEmail: 'anshu@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['analytics', 'charts'],
    dueOffsetDays: 2,
    createdOffsetDays: 3,
    completedOffsetDays: null,
  },
  {
    projectKey: 'WEB',
    key: 'WEB-5',
    title: 'Add filter persistence on work-item table pagination',
    description: 'Reset page index cleanly when search, status, or priority filters change.',
    type: 'task',
    priority: 'low',
    status: 'todo',
    order: 0,
    assigneeEmail: 'suraj@devflow.app',
    reporterEmail: 'anshu@devflow.app',
    labels: ['ux', 'table'],
    dueOffsetDays: 6,
    createdOffsetDays: 2,
    completedOffsetDays: null,
  },
  {
    projectKey: 'WEB',
    key: 'WEB-6',
    title: 'Investigate Safari focus ring clipping in project modal',
    description: 'Ensure modal scroll containers do not clip focus outlines on form inputs.',
    type: 'bug',
    priority: 'low',
    status: 'backlog',
    order: 0,
    assigneeEmail: null,
    reporterEmail: 'superadmin@devflow.app',
    labels: ['browser', 'a11y'],
    dueOffsetDays: 9,
    createdOffsetDays: 1,
    completedOffsetDays: null,
  },
  {
    projectKey: 'BILL',
    key: 'BILL-1',
    title: 'Export final invoice reconciliation ledger',
    description: 'Verified historical balances prior to retiring the legacy adapter.',
    type: 'task',
    priority: 'medium',
    status: 'done',
    order: 0,
    assigneeEmail: 'anish@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['billing', 'archive'],
    dueOffsetDays: -14,
    createdOffsetDays: 20,
    completedOffsetDays: 13,
  },
  {
    projectKey: 'BILL',
    key: 'BILL-2',
    title: 'Decommission legacy webhook consumer',
    description: 'Disabled legacy polling worker and verified zero remaining traffic.',
    type: 'task',
    priority: 'high',
    status: 'done',
    order: 1,
    assigneeEmail: 'superadmin@devflow.app',
    reporterEmail: 'superadmin@devflow.app',
    labels: ['billing', 'cleanup'],
    dueOffsetDays: -12,
    createdOffsetDays: 18,
    completedOffsetDays: 11,
  },
];

const SEED_COMMENTS: SeedCommentDef[] = [
  {
    seedRef: 'core-4-c1',
    projectKey: 'CORE',
    workItemKey: 'CORE-4',
    authorEmail: 'anish@devflow.app',
    body: 'Reproduced this in staging when the downstream endpoint responds after 5 seconds. Let us add an idempotency store before queuing retries.',
  },
  {
    seedRef: 'core-4-c2',
    projectKey: 'CORE',
    workItemKey: 'CORE-4',
    authorEmail: 'suraj@devflow.app',
    body: 'Confirmed root cause. Drafting a patch with unique delivery keys and Supertest coverage.',
  },
  {
    seedRef: 'web-4-c1',
    projectKey: 'WEB',
    workItemKey: 'WEB-4',
    authorEmail: 'superadmin@devflow.app',
    body: 'Please make sure the health card displays exact counts for overdue items and open bugs so teams can see why a score changed.',
  },
];

const SEED_ACTIVITIES: SeedActivityDef[] = [
  {
    seedRef: 'act-core-created',
    projectKey: 'CORE',
    actorEmail: 'superadmin@devflow.app',
    action: 'project_created',
    targetType: 'project',
    summary: 'Created project Core Platform API (CORE)',
    daysAgo: 12,
  },
  {
    seedRef: 'act-core-completed-1',
    projectKey: 'CORE',
    actorEmail: 'suraj@devflow.app',
    action: 'work_item_completed',
    targetType: 'work_item',
    summary: 'Completed CORE-1: Implement rotating refresh token reuse detection',
    daysAgo: 8,
  },
  {
    seedRef: 'act-core-completed-2',
    projectKey: 'CORE',
    actorEmail: 'riyansh@devflow.app',
    action: 'work_item_completed',
    targetType: 'work_item',
    summary: 'Completed CORE-2: Enforce centralized RBAC checks on project mutations',
    daysAgo: 6,
  },
  {
    seedRef: 'act-web-created',
    projectKey: 'WEB',
    actorEmail: 'anshu@devflow.app',
    action: 'project_created',
    targetType: 'project',
    summary: 'Created project Customer Web Portal (WEB)',
    daysAgo: 10,
  },
  {
    seedRef: 'act-web-completed-2',
    projectKey: 'WEB',
    actorEmail: 'suraj@devflow.app',
    action: 'work_item_completed',
    targetType: 'work_item',
    summary: 'Completed WEB-2: Implement accessible Kanban board with optimistic rollback',
    daysAgo: 2,
  },
  {
    seedRef: 'act-bill-archived',
    projectKey: 'BILL',
    actorEmail: 'superadmin@devflow.app',
    action: 'project_archived',
    targetType: 'project',
    summary: 'Archived project Legacy Billing Archive',
    daysAgo: 10,
  },
];

function daysFromNow(offsetDays: number): Date {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date;
}

export function assertSafeSeedEnvironment(
  nodeEnv: string | undefined,
  mongoUri: string | undefined,
  dbName?: string,
): void {
  if (nodeEnv === 'production') {
    throw new Error('Refusing to run workspace seed in production environment');
  }
  const prodPattern = /(^|[/?._-])prod(uction)?($|[/?._-])/i;
  if (mongoUri && prodPattern.test(mongoUri)) {
    throw new Error('Refusing to run workspace seed against a production database URI');
  }
  if (dbName && prodPattern.test(dbName)) {
    throw new Error('Refusing to run workspace seed against a production database name');
  }
}

export interface SeedSummary {
  users: number;
  projects: number;
  memberships: number;
  workItems: number;
  comments: number;
  activities: number;
}

export async function seedDemoData(): Promise<SeedSummary> {
  const env = getEnv();
  assertSafeSeedEnvironment(env.NODE_ENV, env.MONGODB_URI, env.MONGODB_DB_NAME);

  const userByEmail = new Map<string, UserDocument>();

  for (const userDef of SEED_USERS) {
    const passwordHash = await bcrypt.hash(userDef.password, 10);
    let user = await UserModel.findOne({ email: userDef.email });
    if (!user) {
      user = await UserModel.create({
        name: userDef.name,
        email: userDef.email,
        passwordHash,
        globalRole: userDef.globalRole,
        status: 'active',
        avatarId: userDef.avatarId,
        avatarColor: pickAvatarColor(userDef.email),
      });
    } else {
      user.name = userDef.name;
      user.globalRole = userDef.globalRole;
      user.status = 'active';
      user.avatarId = userDef.avatarId;
      await user.save();
    }
    userByEmail.set(userDef.email, user);
  }

  const projectByKey = new Map<string, ProjectDocument>();

  for (const projDef of SEED_PROJECTS) {
    const owner = userByEmail.get(projDef.ownerEmail)!;
    const maxSeq = SEED_WORK_ITEMS.filter((w) => w.projectKey === projDef.key).length;

    let project = await ProjectModel.findOne({ key: projDef.key });
    if (!project) {
      project = await ProjectModel.create({
        key: projDef.key,
        name: projDef.name,
        description: projDef.description,
        status: projDef.status,
        archivedAt: projDef.status === 'archived' ? daysFromNow(-10) : null,
        ownerId: owner._id,
        workItemSequence: maxSeq,
      });
    } else {
      project.name = projDef.name;
      project.description = projDef.description;
      project.status = projDef.status;
      project.archivedAt =
        projDef.status === 'archived' ? project.archivedAt ?? daysFromNow(-10) : null;
      project.workItemSequence = Math.max(project.workItemSequence, maxSeq);
      await project.save();
    }
    projectByKey.set(projDef.key, project);

    for (const memberDef of projDef.members) {
      const memberUser = userByEmail.get(memberDef.email)!;
      await ProjectMemberModel.updateOne(
        { projectId: project._id, userId: memberUser._id },
        {
          $setOnInsert: {
            projectId: project._id,
            userId: memberUser._id,
            addedBy: owner._id,
          },
          $set: {
            role: memberDef.role,
          },
        },
        { upsert: true },
      );
    }
  }

  const workItemByKey = new Map<string, WorkItemDocument>();

  for (const itemDef of SEED_WORK_ITEMS) {
    const project = projectByKey.get(itemDef.projectKey)!;
    const reporter = userByEmail.get(itemDef.reporterEmail)!;
    const assignee = itemDef.assigneeEmail ? userByEmail.get(itemDef.assigneeEmail)! : null;

    let workItem = await WorkItemModel.findOne({
      projectId: project._id,
      key: itemDef.key,
    });

    if (!workItem) {
      const createdAt = daysFromNow(-itemDef.createdOffsetDays);
      const completedAt =
        itemDef.completedOffsetDays !== null ? daysFromNow(-itemDef.completedOffsetDays) : null;
      workItem = await WorkItemModel.create({
        projectId: project._id,
        key: itemDef.key,
        title: itemDef.title,
        description: itemDef.description,
        type: itemDef.type,
        priority: itemDef.priority,
        status: itemDef.status,
        order: itemDef.order,
        assigneeId: assignee ? assignee._id : null,
        reporterId: reporter._id,
        labels: itemDef.labels,
        dueDate: itemDef.dueOffsetDays !== null ? daysFromNow(itemDef.dueOffsetDays) : null,
        completedAt,
        createdAt,
        updatedAt: completedAt ?? createdAt,
      });
    }
    workItemByKey.set(itemDef.key, workItem);
  }

  for (const commentDef of SEED_COMMENTS) {
    const project = projectByKey.get(commentDef.projectKey)!;
    const workItem = workItemByKey.get(commentDef.workItemKey)!;
    const author = userByEmail.get(commentDef.authorEmail)!;

    const existing = await CommentModel.findOne({
      projectId: project._id,
      workItemId: workItem._id,
      authorId: author._id,
      body: commentDef.body,
    });

    if (!existing) {
      await CommentModel.create({
        projectId: project._id,
        workItemId: workItem._id,
        authorId: author._id,
        body: commentDef.body,
      });
    }
  }

  for (const actDef of SEED_ACTIVITIES) {
    const project = projectByKey.get(actDef.projectKey)!;
    const actor = userByEmail.get(actDef.actorEmail)!;

    const existing = await ActivityEventModel.findOne({
      projectId: project._id,
      'metadata.seedRef': actDef.seedRef,
    });

    if (!existing) {
      await ActivityEventModel.create({
        projectId: project._id,
        actorId: actor._id,
        action: actDef.action,
        targetType: actDef.targetType,
        targetId: project._id.toString(),
        summary: actDef.summary,
        metadata: { seedRef: actDef.seedRef },
        createdAt: daysFromNow(-actDef.daysAgo),
      });
    }
  }

  const [users, projects, memberships, workItems, comments, activities] = await Promise.all([
    UserModel.countDocuments(),
    ProjectModel.countDocuments(),
    ProjectMemberModel.countDocuments(),
    WorkItemModel.countDocuments(),
    CommentModel.countDocuments(),
    ActivityEventModel.countDocuments(),
  ]);

  return { users, projects, memberships, workItems, comments, activities };
}
