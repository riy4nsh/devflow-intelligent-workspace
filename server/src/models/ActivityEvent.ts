import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { ACTIVITY_ACTIONS, type ActivityAction } from '@devflow/shared';

export interface ActivityEventDocument extends Document {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  actorId: Types.ObjectId;
  action: ActivityAction;
  targetType: 'project' | 'member' | 'work_item' | 'comment';
  targetId: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const activityEventSchema = new Schema<ActivityEventDocument>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTIONS,
      required: true,
    },
    targetType: {
      type: String,
      enum: ['project', 'member', 'work_item', 'comment'],
      required: true,
    },
    targetId: {
      type: String,
      required: true,
    },
    summary: {
      type: String,
      required: true,
      maxlength: 400,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

activityEventSchema.index({ projectId: 1, createdAt: -1 });
activityEventSchema.index({ createdAt: -1 });

export const ActivityEventModel = mongoose.model<ActivityEventDocument>(
  'ActivityEvent',
  activityEventSchema,
);
