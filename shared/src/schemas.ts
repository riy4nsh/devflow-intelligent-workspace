import { z } from 'zod';
import {
  PROJECT_ROLES,
  PROJECT_STATUSES,
  USER_STATUSES,
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_STATUSES,
  WORK_ITEM_TYPES,
} from './constants.js';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(120),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(USER_STATUSES),
});

export const projectKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,9}$/, 'Project key must be 2-10 uppercase letters or digits starting with a letter');

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(100),
  key: projectKeySchema,
  description: z.string().trim().max(2000).optional().default(''),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(100).optional(),
  description: z.string().trim().max(2000).optional(),
});

export const projectListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([...PROJECT_STATUSES, 'all']).optional().default('active'),
  sortBy: z.enum(['updatedAt', 'createdAt', 'name', 'key']).optional().default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(12),
});

export const addProjectMemberSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Valid email is required').optional(),
    userId: z.string().trim().min(1).optional(),
    role: z.enum(PROJECT_ROLES),
  })
  .refine((data) => Boolean(data.email || data.userId), {
    message: 'Either email or userId must be provided',
    path: ['email'],
  });

export const updateProjectMemberSchema = z.object({
  role: z.enum(PROJECT_ROLES),
});

export const labelSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[a-zA-Z0-9._-]+$/, 'Labels may only contain letters, numbers, dots, hyphens, and underscores');

export const createWorkItemSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  description: z.string().trim().max(5000).optional().default(''),
  type: z.enum(WORK_ITEM_TYPES).optional().default('task'),
  priority: z.enum(WORK_ITEM_PRIORITIES).optional().default('medium'),
  status: z.enum(WORK_ITEM_STATUSES).optional().default('backlog'),
  assigneeId: z.string().trim().min(1).nullable().optional().default(null),
  labels: z.array(labelSchema).max(10).optional().default([]),
  dueDate: z.string().datetime({ offset: true }).nullable().optional().default(null),
});

export const updateWorkItemSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160).optional(),
  description: z.string().trim().max(5000).optional(),
  type: z.enum(WORK_ITEM_TYPES).optional(),
  priority: z.enum(WORK_ITEM_PRIORITIES).optional(),
  status: z.enum(WORK_ITEM_STATUSES).optional(),
  assigneeId: z.string().trim().min(1).nullable().optional(),
  labels: z.array(labelSchema).max(10).optional(),
  dueDate: z.string().datetime({ offset: true }).nullable().optional(),
});

export const moveWorkItemSchema = z.object({
  status: z.enum(WORK_ITEM_STATUSES),
  targetOrder: z.number().int().min(0),
});

export const workItemListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  type: z.enum([...WORK_ITEM_TYPES, 'all']).optional().default('all'),
  status: z.enum([...WORK_ITEM_STATUSES, 'all']).optional().default('all'),
  priority: z.enum([...WORK_ITEM_PRIORITIES, 'all']).optional().default('all'),
  assigneeId: z.string().trim().max(64).optional(),
  label: z.string().trim().max(32).optional(),
  sortBy: z
    .enum(['updatedAt', 'createdAt', 'dueDate', 'priority', 'status', 'order', 'title'])
    .optional()
    .default('order'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(3000),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
export type UpdateProjectMemberInput = z.infer<typeof updateProjectMemberSchema>;
export type CreateWorkItemInput = z.infer<typeof createWorkItemSchema>;
export type UpdateWorkItemInput = z.infer<typeof updateWorkItemSchema>;
export type MoveWorkItemInput = z.infer<typeof moveWorkItemSchema>;
export type WorkItemListQuery = z.infer<typeof workItemListQuerySchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
