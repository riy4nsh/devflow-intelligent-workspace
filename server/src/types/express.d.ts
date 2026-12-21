import type { GlobalRole, ProjectRole } from '@devflow/shared';
import type { ProjectDocument } from '../models/Project.js';
import type { UserDocument } from '../models/User.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      validatedQuery?: unknown;
      auth?: {
        userId: string;
        globalRole: GlobalRole;
        user: UserDocument;
      };
      projectContext?: {
        project: ProjectDocument;
        role: ProjectRole | null;
      };
    }
  }
}

export {};
