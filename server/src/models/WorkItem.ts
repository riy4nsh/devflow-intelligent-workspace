import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_STATUSES,
  WORK_ITEM_TYPES,
  type WorkItemPriority,
  type WorkItemStatus,
  type WorkItemType,
} from '@devflow/shared';

export interface WorkItemDocument extends Document {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  key: string;
  title: string;
  description: string;
  type: WorkItemType;
  priority: WorkItemPriority;
  status: WorkItemStatus;
  order: number;
  assigneeId: Types.ObjectId | null;
  reporterId: Types.ObjectId;
  labels: string[];
  dueDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const workItemSchema = new Schema<WorkItemDocument>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 5000,
    },
    type: {
      type: String,
      enum: WORK_ITEM_TYPES,
      default: 'task',
      required: true,
    },
    priority: {
      type: String,
      enum: WORK_ITEM_PRIORITIES,
      default: 'medium',
      required: true,
    },
    status: {
      type: String,
      enum: WORK_ITEM_STATUSES,
      default: 'backlog',
      required: true,
    },
    order: {
      type: Number,
      default: 0,
      min: 0,
    },
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    labels: {
      type: [String],
      default: [],
    },
    dueDate: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

workItemSchema.index({ projectId: 1, key: 1 }, { unique: true });
workItemSchema.index({ projectId: 1, status: 1, order: 1 });
workItemSchema.index({ projectId: 1, assigneeId: 1 });
workItemSchema.index({ projectId: 1, type: 1, priority: 1 });
workItemSchema.index({ projectId: 1, dueDate: 1 });

export const WorkItemModel = mongoose.model<WorkItemDocument>('WorkItem', workItemSchema);
