import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface RefreshSessionDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenFamily: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  replacedBySessionId: Types.ObjectId | null;
  userAgent: string;
  ipAddress: string;
  createdAt: Date;
  updatedAt: Date;
}

const refreshSessionSchema = new Schema<RefreshSessionDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenFamily: {
      type: String,
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      default: null,
    },
    replacedBySessionId: {
      type: Schema.Types.ObjectId,
      ref: 'RefreshSession',
      default: null,
    },
    userAgent: {
      type: String,
      default: '',
      maxlength: 300,
    },
    ipAddress: {
      type: String,
      default: '',
      maxlength: 100,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

refreshSessionSchema.index({ userId: 1, revokedAt: 1 });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

export const RefreshSessionModel = mongoose.model<RefreshSessionDocument>(
  'RefreshSession',
  refreshSessionSchema,
);
