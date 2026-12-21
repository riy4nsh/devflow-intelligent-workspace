import { describe, expect, it } from 'vitest';
import {
  canDeleteComment,
  canManageMemberRole,
  hasProjectPermission,
  isGlobalAdmin,
} from '../permissions.js';

describe('Authorization permission matrix', () => {
  it('grants global admins full access regardless of project role', () => {
    expect(isGlobalAdmin('admin')).toBe(true);
    expect(isGlobalAdmin('user')).toBe(false);
    expect(hasProjectPermission('admin', null, 'project:delete')).toBe(true);
    expect(canManageMemberRole('admin', null, 'owner')).toBe(true);
    expect(canDeleteComment('admin', null, 'u1', 'u2')).toBe(true);
  });

  it('denies non-members all project permissions', () => {
    expect(hasProjectPermission('user', null, 'project:view')).toBe(false);
    expect(hasProjectPermission('user', undefined, 'workItem:view')).toBe(false);
    expect(canManageMemberRole('user', null, 'viewer')).toBe(false);
  });

  it('restricts viewers to read-only access', () => {
    expect(hasProjectPermission('user', 'viewer', 'project:view')).toBe(true);
    expect(hasProjectPermission('user', 'viewer', 'analytics:view')).toBe(true);
    expect(hasProjectPermission('user', 'viewer', 'workItem:create')).toBe(false);
    expect(hasProjectPermission('user', 'viewer', 'comment:create')).toBe(false);
    expect(canDeleteComment('user', 'viewer', 'u1', 'u1')).toBe(false);
  });

  it('allows developers to manage work items and their own comments only', () => {
    expect(hasProjectPermission('user', 'developer', 'workItem:create')).toBe(true);
    expect(hasProjectPermission('user', 'developer', 'workItem:edit')).toBe(true);
    expect(hasProjectPermission('user', 'developer', 'workItem:delete')).toBe(false);
    expect(hasProjectPermission('user', 'developer', 'member:manage')).toBe(false);
    expect(canDeleteComment('user', 'developer', 'u1', 'u1')).toBe(true);
    expect(canDeleteComment('user', 'developer', 'u1', 'u2')).toBe(false);
  });

  it('prevents managers from deleting projects or managing owners', () => {
    expect(hasProjectPermission('user', 'manager', 'project:edit')).toBe(true);
    expect(hasProjectPermission('user', 'manager', 'project:archive')).toBe(true);
    expect(hasProjectPermission('user', 'manager', 'project:delete')).toBe(false);
    expect(canManageMemberRole('user', 'manager', 'developer')).toBe(true);
    expect(canManageMemberRole('user', 'manager', 'owner')).toBe(false);
    expect(canDeleteComment('user', 'manager', 'u1', 'u2')).toBe(true);
  });

  it('grants owners full project control including owner role management', () => {
    expect(hasProjectPermission('user', 'owner', 'project:delete')).toBe(true);
    expect(canManageMemberRole('user', 'owner', 'owner')).toBe(true);
  });
});
