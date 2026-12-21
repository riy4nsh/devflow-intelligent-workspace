import type { NextFunction, Request, Response } from 'express';
import type { WorkItemListQuery } from '@devflow/shared';
import {
  createWorkItem,
  deleteWorkItem,
  getWorkItemById,
  listWorkItems,
  moveWorkItem,
  updateWorkItem,
} from './workItemService.js';
import { getRouteParam } from '../../utils/objectId.js';

export async function listWorkItemsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listWorkItems(
      req.projectContext!.project._id,
      req.validatedQuery as WorkItemListQuery,
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createWorkItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const workItem = await createWorkItem(
      req.projectContext!.project,
      req.auth!.user._id,
      req.body,
    );
    res.status(201).json({ workItem });
  } catch (err) {
    next(err);
  }
}

export async function getWorkItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const workItem = await getWorkItemById(
      req.projectContext!.project._id,
      getRouteParam(req.params.workItemId, 'workItemId'),
    );
    res.status(200).json({ workItem });
  } catch (err) {
    next(err);
  }
}

export async function updateWorkItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const workItem = await updateWorkItem(
      req.projectContext!.project,
      getRouteParam(req.params.workItemId, 'workItemId'),
      req.auth!.user._id,
      req.body,
    );
    res.status(200).json({ workItem });
  } catch (err) {
    next(err);
  }
}

export async function moveWorkItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const workItem = await moveWorkItem(
      req.projectContext!.project,
      getRouteParam(req.params.workItemId, 'workItemId'),
      req.auth!.user._id,
      req.body,
    );
    res.status(200).json({ workItem });
  } catch (err) {
    next(err);
  }
}

export async function deleteWorkItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteWorkItem(
      req.projectContext!.project,
      getRouteParam(req.params.workItemId, 'workItemId'),
      req.auth!.user._id,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
