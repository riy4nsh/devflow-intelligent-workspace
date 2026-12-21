import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { PROJECT_STATUSES, type ProjectStatus } from '@devflow/shared';

export interface ProjectDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  archivedAt: Date | null;
  ownerId: Types.ObjectId;
  workItemSequence: number;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<ProjectDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    key: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z][A-Z0-9]{1,9}$/,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'active',
      required: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    workItemSequence: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

projectSchema.index({ status: 1, updatedAt: -1 });
projectSchema.index({ name: 1 });

export const ProjectModel = mongoose.model<ProjectDocument>('Project', projectSchema);
