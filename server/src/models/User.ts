import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  DEFAULT_AVATAR_ID,
  GLOBAL_ROLES,
  USER_STATUSES,
  type GlobalRole,
  type UserStatus,
} from '@devflow/shared';

export interface UserDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  globalRole: GlobalRole;
  status: UserStatus;
  avatarId: string;
  avatarColor: string;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const AVATAR_COLORS = [
  '#4338ca',
  '#0f766e',
  '#1d4ed8',
  '#6d28d9',
  '#047857',
  '#334155',
  '#b45309',
];

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

const userSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    globalRole: {
      type: String,
      enum: GLOBAL_ROLES,
      default: 'user',
      required: true,
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: 'active',
      required: true,
    },
    avatarId: {
      type: String,
      required: true,
      trim: true,
      default: DEFAULT_AVATAR_ID,
    },
    avatarColor: {
      type: String,
      required: true,
      default: '#4338ca',
    },
    tokenVersion: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.index({ status: 1, createdAt: -1 });

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
