import { Types } from 'mongoose';
import { badRequest } from './appError.js';

export function getRouteParam(value: string | string[] | undefined, fieldName = 'id'): string {
  const normalized = Array.isArray(value) ? value[0] : value;
  if (!normalized) {
    throw badRequest(`Missing ${fieldName}`);
  }
  return normalized;
}

export function parseObjectId(
  value: string | string[] | undefined,
  fieldName = 'id',
): Types.ObjectId {
  const normalized = getRouteParam(value, fieldName);
  if (!Types.ObjectId.isValid(normalized)) {
    throw badRequest(`Invalid ${fieldName}`);
  }
  return new Types.ObjectId(normalized);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
