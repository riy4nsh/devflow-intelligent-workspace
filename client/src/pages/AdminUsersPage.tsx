import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PROJECT_ROLE_LABELS } from '@devflow/shared';
import { Search } from 'lucide-react';
import { usersApi } from '../api/endpoints';
import {
  Avatar,
  EmptyState,
  ErrorState,
  LoadingState,
  SuperAdminBadge,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { formatShortDate } from '../utils/format';

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', { search, roleFilter, statusFilter }],
    queryFn: () =>
      usersApi.list({
        search: search.trim() || undefined,
        globalRole: roleFilter === 'all' ? undefined : roleFilter,
        status: statusFilter === 'all' ? undefined : statusFilter,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: 'active' | 'suspended' }) =>
      usersApi.updateStatus(userId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          User Directory
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Super Admin workspace view for team memberships, global roles, and account access status.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter users by name or email..."
            aria-label="Search users"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <select
          aria-label="Filter by global role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'user')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="all">All roles</option>
          <option value="admin">Super Admin</option>
          <option value="user">Member</option>
        </select>

        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {usersQuery.isLoading ? (
        <LoadingState label="Loading users..." />
      ) : usersQuery.isError ? (
        <ErrorState
          message={usersQuery.error.message}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : usersQuery.data && usersQuery.data.items.length === 0 ? (
        <EmptyState
          title="No matching team members"
          description="Try adjusting your search query, role filter, or account status filter."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Team Member
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Global Role
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Projects
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Joined
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {usersQuery.data!.items.map((account) => {
                const isSelf = account.id === currentUser?.id;
                const memberships = account.memberships ?? [];
                return (
                  <tr
                    key={account.id}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={account.name}
                          avatarId={account.avatarId}
                          email={account.email}
                          color={account.avatarColor}
                          roleLabel={account.globalRole === 'admin' ? 'Super Admin' : 'Member'}
                          size="sm"
                        />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {account.name}
                          </div>
                          <div className="text-xs text-slate-500">{account.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {account.globalRole === 'admin' ? (
                        <SuperAdminBadge />
                      ) : (
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Member
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {memberships.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {memberships.map((m) => (
                            <Link
                              key={`${account.id}-${m.projectId}`}
                              to={`/projects/${m.projectId}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <span className="font-mono font-semibold">{m.projectKey}</span>
                              <span className="text-slate-400">·</span>
                              <span>{PROJECT_ROLE_LABELS[m.role]}</span>
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No projects</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          account.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {account.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatShortDate(account.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isSelf ? (
                        <span className="text-xs text-slate-400">Current session</span>
                      ) : (
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              userId: account.id,
                              status: account.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            account.status === 'active'
                              ? 'border border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300'
                              : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300'
                          }`}
                        >
                          {account.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
