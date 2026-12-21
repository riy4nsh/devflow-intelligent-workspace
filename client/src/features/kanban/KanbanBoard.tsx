import { useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  KANBAN_COLUMNS,
  WORK_ITEM_STATUSES,
  WORK_ITEM_STATUS_LABELS,
  type PaginatedResponse,
  type WorkItemDto,
  type WorkItemStatus,
} from '@devflow/shared';
import { Bug, Calendar, CheckSquare, GripVertical, Plus } from 'lucide-react';
import { ApiClientError } from '../../api/client';
import { workItemsApi } from '../../api/endpoints';
import { Avatar, PriorityBadge } from '../../components/ui';
import { formatShortDate } from '../../utils/format';

const COLUMN_DOT_COLORS: Record<WorkItemStatus, string> = {
  backlog: 'bg-slate-400',
  todo: 'bg-sky-500',
  in_progress: 'bg-indigo-500',
  in_review: 'bg-violet-500',
  done: 'bg-emerald-500',
};

function isOverdue(item: WorkItemDto): boolean {
  if (!item.dueDate || item.status === 'done') return false;
  return new Date(item.dueDate).getTime() < Date.now();
}

function KanbanCard({
  item,
  canEdit,
  onSelect,
  onStatusChange,
}: {
  item: WorkItemDto;
  canEdit: boolean;
  onSelect: (item: WorkItemDto) => void;
  onStatusChange: (item: WorkItemDto, nextStatus: WorkItemStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !canEdit,
    data: { status: item.status, item },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const overdue = isOverdue(item);

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid={`kanban-card-${item.key}`}
      className={`min-w-0 rounded-lg border border-slate-200 bg-white p-3 shadow-card transition-shadow hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 ${
        isDragging ? 'opacity-60 shadow-lg ring-2 ring-indigo-500' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1">
          {item.type === 'bug' ? (
            <Bug className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-label="Bug" />
          ) : (
            <CheckSquare className="h-3.5 w-3.5 shrink-0 text-indigo-600" aria-label="Task" />
          )}
          <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {item.key}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <PriorityBadge priority={item.priority} />
          {canEdit && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Drag ${item.key}`}
              className="cursor-grab rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelect(item)}
        className="mt-2 block w-full break-words text-left text-[13px] font-medium leading-snug text-slate-900 hover:text-indigo-600 focus:outline-none dark:text-slate-100 dark:hover:text-indigo-400"
      >
        {item.title}
      </button>

      {item.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {item.labels.slice(0, 3).map((label) => (
            <span
              key={label}
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {label}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <div className="flex items-center gap-1.5 text-[11px]">
          {item.dueDate ? (
            <span
              className={`inline-flex items-center gap-1 ${
                overdue
                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Calendar className="h-3 w-3" />
              {formatShortDate(item.dueDate)}
            </span>
          ) : (
            <span className="text-slate-400">No due date</span>
          )}
        </div>

        {item.assignee ? (
          <Avatar
            name={item.assignee.name}
            avatarId={item.assignee.avatarId}
            email={item.assignee.email}
            color={item.assignee.avatarColor}
            size="xs"
          />
        ) : (
          <span className="text-[11px] text-slate-400">Unassigned</span>
        )}
      </div>

      {canEdit && (
        <div className="mt-2.5">
          <label className="sr-only" htmlFor={`status-select-${item.id}`}>
            Change status for {item.key}
          </label>
          <select
            id={`status-select-${item.id}`}
            aria-label={`Change status for ${item.key}`}
            value={item.status}
            onChange={(e) => onStatusChange(item, e.target.value as WorkItemStatus)}
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {WORK_ITEM_STATUSES.map((st) => (
              <option key={st} value={st}>
                Move to: {WORK_ITEM_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

function KanbanColumn({
  status,
  label,
  items,
  canEdit,
  onSelectItem,
  onAddInColumn,
  onStatusChange,
}: {
  status: WorkItemStatus;
  label: string;
  items: WorkItemDto[];
  canEdit: boolean;
  onSelectItem: (item: WorkItemDto) => void;
  onAddInColumn: (status: WorkItemStatus) => void;
  onStatusChange: (item: WorkItemDto, nextStatus: WorkItemStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { status },
  });

  return (
    <div
      ref={setNodeRef}
      data-testid={`kanban-column-${status}`}
      className={`flex min-h-[380px] min-w-0 flex-col rounded-xl border p-2.5 transition-colors ${
        isOver
          ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-600 dark:bg-indigo-950/30'
          : 'border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60'
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-1 px-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${COLUMN_DOT_COLORS[status]}`}
            aria-hidden="true"
          />
          <h3 className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            {label}
          </h3>
          <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300">
            {items.length}
          </span>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => onAddInColumn(status)}
            aria-label={`Add work item to ${label}`}
            className="rounded p-1 text-slate-500 hover:bg-white hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {items.map((item) => (
            <KanbanCard
              key={item.id}
              item={item}
              canEdit={canEdit}
              onSelect={onSelectItem}
              onStatusChange={onStatusChange}
            />
          ))}
          {items.length === 0 && (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
              No items in {label}
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export function KanbanBoard({
  projectId,
  queryKey,
  items,
  canEdit,
  onSelectItem,
  onAddInColumn,
}: {
  projectId: string;
  queryKey: unknown[];
  items: WorkItemDto[];
  canEdit: boolean;
  onSelectItem: (item: WorkItemDto) => void;
  onAddInColumn: (status: WorkItemStatus) => void;
}) {
  const queryClient = useQueryClient();
  const [boardError, setBoardError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const itemsByStatus = useMemo(() => {
    const grouped: Record<WorkItemStatus, WorkItemDto[]> = {
      backlog: [],
      todo: [],
      in_progress: [],
      in_review: [],
      done: [],
    };
    for (const item of items) {
      grouped[item.status].push(item);
    }
    for (const status of WORK_ITEM_STATUSES) {
      grouped[status].sort((a, b) => a.order - b.order);
    }
    return grouped;
  }, [items]);

  const moveMutation = useMutation({
    mutationFn: ({
      workItemId,
      status,
      targetOrder,
    }: {
      workItemId: string;
      status: WorkItemStatus;
      targetOrder: number;
    }) => workItemsApi.move(projectId, workItemId, { status, targetOrder }),
    onMutate: async ({ workItemId, status, targetOrder }) => {
      setBoardError(null);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<PaginatedResponse<WorkItemDto>>(queryKey);

      if (previous) {
        const moving = previous.items.find((i) => i.id === workItemId);
        if (moving) {
          const others = previous.items.filter((i) => i.id !== workItemId);
          const targetCol = others
            .filter((i) => i.status === status)
            .sort((a, b) => a.order - b.order);
          const clampedIndex = Math.max(0, Math.min(targetOrder, targetCol.length));
          const updatedMoving: WorkItemDto = { ...moving, status };
          targetCol.splice(clampedIndex, 0, updatedMoving);
          const reindexedTarget = targetCol.map((item, idx) => ({ ...item, order: idx }));

          const untouched = others.filter((i) => i.status !== status);
          queryClient.setQueryData<PaginatedResponse<WorkItemDto>>(queryKey, {
            ...previous,
            items: [...untouched, ...reindexedTarget],
          });
        }
      }

      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      setBoardError(
        err instanceof ApiClientError
          ? err.message
          : 'Could not move work item. Reverted to previous state.',
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['workItems', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || !canEdit) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const activeItem = items.find((i) => i.id === activeId);
    if (!activeItem) return;

    let targetStatus: WorkItemStatus;
    let targetOrder: number;

    if (overId.startsWith('column:')) {
      targetStatus = overId.replace('column:', '') as WorkItemStatus;
      targetOrder = itemsByStatus[targetStatus].length;
    } else {
      const overItem = items.find((i) => i.id === overId);
      if (!overItem) return;
      targetStatus = overItem.status;
      const columnItems = itemsByStatus[targetStatus].filter((i) => i.id !== activeId);
      const overIdx = columnItems.findIndex((i) => i.id === overId);
      targetOrder = overIdx >= 0 ? overIdx : columnItems.length;
    }

    moveMutation.mutate({ workItemId: activeId, status: targetStatus, targetOrder });
  };

  const handleExplicitStatusChange = (item: WorkItemDto, nextStatus: WorkItemStatus) => {
    if (item.status === nextStatus) return;
    moveMutation.mutate({
      workItemId: item.id,
      status: nextStatus,
      targetOrder: itemsByStatus[nextStatus].length,
    });
  };

  return (
    <div className="space-y-3">
      {boardError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {boardError}
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              status={col.id}
              label={col.label}
              items={itemsByStatus[col.id]}
              canEdit={canEdit}
              onSelectItem={onSelectItem}
              onAddInColumn={onAddInColumn}
              onStatusChange={handleExplicitStatusChange}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
