# DevFlow System Architecture

## Architectural Style

DevFlow is organized as a modular monolith across three npm workspaces directly inside the repository root:

- `shared/` (`@devflow/shared`) — Domain constants, public DTO types, Zod 4 validation schemas, centralized RBAC permission matrix, and the deterministic project health calculation.
- `server/` (`@devflow/server`) — Express 4 + TypeScript REST API, Mongoose 9 persistence layer (MongoDB Atlas and replica-set ready), centralized root `.env` validation, security middleware, OpenAPI 3.0.3 specification, Swagger UI, and deterministic sample workspace seed tooling.
- `client/` (`@devflow/client`) — React 18 + TypeScript + Vite + Tailwind CSS single-page application using TanStack Query for server state, React Hook Form + Zod 4 for forms, `@dnd-kit` for accessible Kanban interactions, and Recharts for delivery analytics.

## Backend Layering

Each backend domain module (`auth`, `users`, `projects`, `workItems`, `comments`, `activity`, `analytics`) follows a consistent responsibility boundary:

1. **Routes (`*Routes.ts`)** — Attach authentication, centralized authorization (`requireProjectPermission` / `requireGlobalAdmin`), rate limiters, and Zod request/query validation middleware.
2. **Controllers (`*Controller.ts`)** — Extract validated request parameters, invoke service operations, manage HttpOnly cookies where applicable, and return serialized DTO responses.
3. **Services (`*Service.ts`)** — Implement business rules, cross-project isolation checks, assignee eligibility validation, MongoDB transaction boundaries, and activity event recording.
4. **Models (`server/src/models/`)** — Mongoose schemas with strict validation, unique constraints, and compound indexes.
5. **Serializers (`server/src/utils/serializers.ts`)** — Convert Mongoose documents into explicit public DTOs so internal fields (`passwordHash`, refresh token hashes, internal sequences) are never leaked.

## Database Architecture & Transactions

DevFlow persists data across seven MongoDB collections:

| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `users` | Account identity, global role, status | Unique `email`; `{ status, createdAt }` |
| `refreshsessions` | Hashed refresh tokens, rotation chains, family revocation | Unique `tokenHash`; `{ userId, revokedAt }`; `tokenFamily`; TTL `expiresAt` |
| `projects` | Project metadata, lifecycle state, work-item sequence counter | Unique `key`; `{ status, updatedAt }`; `ownerId` |
| `projectmembers` | Project membership and project-scoped roles | Unique `{ projectId, userId }`; `{ userId, role }` |
| `workitems` | Tasks, bugs, Kanban status, persistent order, dates | Unique `{ projectId, key }`; `{ projectId, status, order }`; `{ projectId, assigneeId }`; `{ projectId, type, priority }`; `{ projectId, dueDate }` |
| `comments` | Work-item discussion entries | `{ workItemId, createdAt }`; `projectId` |
| `activityevents` | Project audit and collaboration timeline | `{ projectId, createdAt }`; `createdAt` |

Multi-document mutations execute inside MongoDB replica-set transactions via `withTransaction()`:
- Creating a project (creates `Project`, Owner `ProjectMember`, and `ActivityEvent`).
- Deleting a project safely (cascades `Comment`, `WorkItem`, `ActivityEvent`, `ProjectMember`, and `Project`).
- Rotating refresh tokens (creates successor `RefreshSession` and marks predecessor rotated).
- Removing a member (deletes membership, unassigns open work items, records activity).
- Creating, updating, moving/reordering, and deleting work items alongside activity events.
- Creating comments alongside activity events.

## Authentication & Session Security

- **Passwords**: Hashed with `bcryptjs` (cost 12 in development/production). `passwordHash` uses `select: false` on the Mongoose schema.
- **Access Tokens**: Short-lived signed JWT (`ACCESS_TOKEN_TTL`, default `15m`) stored in an `HttpOnly` cookie (`devflow_access`, `SameSite` configured via `COOKIE_SAME_SITE`).
- **Refresh Tokens**: Cryptographically random opaque tokens (`REFRESH_TOKEN_TTL`, default `7d`) stored in an `HttpOnly` cookie (`devflow_refresh`, scoped to `/api/v1/auth`). Only the HMAC-SHA256 digest is persisted in `RefreshSession`.
- **Rotation & Reuse Detection**: Every `/api/v1/auth/refresh` call rotates the refresh token within the same `tokenFamily`. If a previously rotated or revoked token is replayed, the server immediately revokes all active sessions in that `tokenFamily` and rejects the request with `401 Unauthorized`.
- **Zero `localStorage` Tokens**: Neither access tokens nor refresh tokens are ever exposed to browser JavaScript or stored in `localStorage`/`sessionStorage`.
- **Account Status & Immediate Revocation**: Suspended users are blocked at login, token refresh, and authenticated request middleware. Both `logout-all` and account suspension increment the internal `User.tokenVersion` counter verified on every authenticated request, immediately invalidating existing unexpired access tokens as well as refresh sessions.

## Frontend Architecture

- **Server State**: Managed exclusively through TanStack Query with cache invalidation and optimistic rollback on Kanban board moves.
- **Auth State**: Minimal React context restoring sessions via `GET /api/v1/auth/me` and transparent single-flight cookie refresh on `401` responses in `client/src/api/client.ts`.
- **Permission-Aware UI**: Uses `@devflow/shared` permission helpers to hide unavailable controls while relying strictly on backend enforcement for security.
