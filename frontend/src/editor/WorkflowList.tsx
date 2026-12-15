import { Plus, RotateCw } from 'lucide-react';
import { errorMessage } from '../api/client';
import { useWorkflowList } from '../api/queries';
import { Button } from '../components/Button';
import { StatusIcon, statusLabel } from '../components/StatusIcon';
import { formatRelative } from '../workflow/format';

interface WorkflowListProps {
  activeId: number | null;
  onOpen: (id: number) => void;
  onNew: () => void;
}

export function WorkflowList({ activeId, onOpen, onNew }: WorkflowListProps) {
  const list = useWorkflowList();

  return (
    <section aria-labelledby="workflows-title" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h2 id="workflows-title" className="text-xs font-bold text-ink">
          Workflows
        </h2>
        <Button size="sm" variant="ghost" icon={<Plus className="size-3.5" />} onClick={onNew}>
          New
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {list.isPending && (
          <ul aria-label="Loading workflows" className="space-y-1 px-1">
            {[0, 1, 2].map((row) => (
              <li key={row} className="h-12 animate-pulse rounded-md bg-rule/50" />
            ))}
          </ul>
        )}

        {list.isError && (
          <div role="alert" className="mx-1 rounded-md border border-halt/25 bg-halt-tint p-3 text-2xs text-halt">
            <p>{errorMessage(list.error)}</p>
            <Button size="sm" className="mt-2" icon={<RotateCw className="size-3" />} onClick={() => list.refetch()}>
              Try again
            </Button>
          </div>
        )}

        {list.isSuccess && list.data.length === 0 && (
          <p className="mx-1 rounded-md border border-dashed border-rule p-3 text-2xs text-slate">
            No saved workflows yet. Build one on the canvas and save it, or import a workflow file.
          </p>
        )}

        {list.isSuccess && list.data.length > 0 && (
          <ul className="space-y-0.5">
            {list.data.map((workflow) => {
              const active = workflow.id === activeId;
              return (
                <li key={workflow.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(workflow.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative w-full rounded-md px-3 py-2 text-left transition-colors ${
                      active ? 'bg-paper shadow-[0_1px_2px_rgb(24_36_47/0.08)] ring-1 ring-rule' : 'hover:bg-ink/[0.04]'
                    }`}
                  >
                    {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-route" />}
                    <span className="block truncate text-xs font-semibold text-ink">{workflow.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-2xs text-slate">
                      <span>
                        {workflow.stepCount} step{workflow.stepCount === 1 ? '' : 's'}
                      </span>
                      {workflow.lastRunStatus && workflow.lastRunAt && (
                        <>
                          <span aria-hidden="true">/</span>
                          <StatusIcon status={workflow.lastRunStatus} className="size-3" />
                          <span>
                            <span className="sr-only">Last run {statusLabel(workflow.lastRunStatus).toLowerCase()}, </span>
                            {formatRelative(workflow.lastRunAt)}
                          </span>
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
