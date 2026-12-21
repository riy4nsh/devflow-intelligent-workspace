import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface CommentDocument extends Document {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  workItemId: Types.ObjectId;
  authorId: Types.ObjectId;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<CommentDocument>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    workItemId: {
      type: Schema.Types.ObjectId,
      ref: 'WorkItem',
      required: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 3000,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

commentSchema.index({ workItemId: 1, createdAt: 1 });

export const CommentModel = mongoose.model<CommentDocument>('Comment', commentSchema);
