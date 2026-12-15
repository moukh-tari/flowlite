import { ChevronDown, ChevronUp, Play } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useRunHistory } from '../api/queries';
import type { LogLevel, RunResponse } from '../api/types';
import { Button, IconButton } from '../components/Button';
import { StatusIcon, statusLabel } from '../components/StatusIcon';
import { formatDuration, formatRelative, formatTime } from '../workflow/format';
import { NODE_KINDS } from '../workflow/catalog';
import type { WorkflowEditor } from './useWorkflowEditor';

type Tab = 'steps' | 'log' | 'input' | 'history';

const TABS: { id: Tab; label: string }[] = [
  { id: 'steps', label: 'Steps' },
  { id: 'log', label: 'Log' },
  { id: 'input', label: 'Input' },
  { id: 'history', label: 'History' },
];

interface RunPanelProps {
  editor: WorkflowEditor;
  onRun: () => void;
  onFocusStep: (nodeId: string) => void;
}

/** Bottom panel: the latest run's status, its steps in order, the log, the input and past runs. */
export function RunPanel({ editor, onRun, onFocusStep }: RunPanelProps) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<Tab>('steps');
  const run = editor.run;
  const revealedAll = editor.trace?.complete ?? true;

  return (
    <section aria-labelledby="run-panel-title" className="flex shrink-0 flex-col border-t border-rule bg-panel">
      <div className="flex h-11 items-center gap-3 px-3 sm:px-4">
        <h2 id="run-panel-title" className="text-xs font-bold text-ink">
          Run
        </h2>
        <RunHeadline run={run} pending={editor.running} settled={revealedAll} />
        <div role="tablist" aria-label="Run details" className="ml-auto hidden items-center gap-0.5 sm:flex">
          {TABS.map((item) => (
            <button
              key={item.id}
              role="tab"
              type="button"
              id={`run-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="run-tabpanel"
              onClick={() => {
                setTab(item.id);
                setOpen(true);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                tab === item.id ? 'bg-paper text-ink ring-1 ring-rule' : 'text-slate hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <IconButton
          label={open ? 'Collapse run panel' : 'Expand run panel'}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="ml-auto sm:ml-0"
        >
          {open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
        </IconButton>
      </div>

      {open && (
        <div
          id="run-tabpanel"
          role="tabpanel"
          aria-labelledby={`run-tab-${tab}`}
          className="h-40 overflow-y-auto border-t border-rule bg-paper sm:h-48"
        >
          {run && !editor.runIsCurrent && tab !== 'history' && (
            <p className="border-b border-caution/25 bg-caution-tint px-4 py-1.5 text-2xs text-[#7a5112]">
              You changed the workflow after this run, so the canvas no longer shows its route. Run it again to see the
              new one.
            </p>
          )}
          {tab === 'history' ? (
            <HistoryTab editor={editor} />
          ) : !run ? (
            <EmptyRun onRun={onRun} running={editor.running} />
          ) : tab === 'steps' ? (
            <StepsTab run={run} revealed={editor.runIsCurrent ? countRevealed(editor) : run.result.steps.length} onFocusStep={onFocusStep} />
          ) : tab === 'log' ? (
            <LogTab run={run} />
          ) : (
            <pre className="p-4 font-mono text-[0.75rem] leading-5 text-ink-soft">{JSON.stringify(run.input, null, 2)}</pre>
          )}
        </div>
      )}
    </section>
  );
}

function countRevealed(editor: WorkflowEditor): number {
  return Object.values(editor.trace?.nodes ?? {}).filter((mark) => mark.order != null).length;
}

function RunHeadline({ run, pending, settled }: { run: RunResponse | null; pending: boolean; settled: boolean }) {
  if (pending) {
    return <span className="text-2xs text-slate">Running…</span>;
  }
  if (!run || !settled) {
    return null;
  }
  const { result } = run;
  return (
    <p className="flex min-w-0 items-center gap-1.5 text-2xs text-slate" role="status">
      <StatusIcon status={result.status} className="size-3.5" />
      <span className={`font-bold ${result.status === 'SUCCEEDED' ? 'text-go' : 'text-halt'}`}>{statusLabel(result.status)}</span>
      {result.outcome && <span className="truncate"> with outcome “{result.outcome}”</span>}
      <span className="hidden md:inline"> in {formatDuration(result.durationMs)}</span>
    </p>
  );
}

function EmptyRun({ onRun, running }: { onRun: () => void; running: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="max-w-sm text-xs text-slate">
        Run the workflow to see which steps it takes. Each step gets its place in the order on the canvas.
      </p>
      <Button variant="secondary" size="sm" icon={<Play className="size-3.5" />} onClick={onRun} busy={running}>
        Run workflow
      </Button>
    </div>
  );
}

function StepsTab({ run, revealed, onFocusStep }: { run: RunResponse; revealed: number; onFocusStep: (id: string) => void }) {
  const steps = run.result.steps.slice(0, revealed);
  const skipped = Object.values(run.result.nodeStatuses).filter((status) => status === 'SKIPPED').length;
  return (
    <div>
      <ol className="divide-y divide-rule">
        {steps.map((step) => (
          <li key={step.order}>
            <button
              type="button"
              onClick={() => onFocusStep(step.nodeId)}
              className="grid w-full animate-fade-in grid-cols-[1.5rem_1rem_minmax(0,1fr)_auto] items-start gap-x-2.5 px-4 py-2 text-left hover:bg-panel"
            >
              <span className="text-2xs font-bold text-slate tabular-nums">{step.order}</span>
              <StatusIcon status={step.status} className="mt-px size-4" />
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-ink">
                  {step.label}
                  <span className="ml-1.5 font-normal text-slate">{NODE_KINDS[step.type].name}</span>
                </span>
                <span className={`block text-2xs ${step.status === 'FAILED' ? 'text-halt' : 'text-slate'}`}>{step.summary}</span>
              </span>
              <span className="text-2xs text-mist tabular-nums">{formatDuration(step.durationMs)}</span>
            </button>
          </li>
        ))}
      </ol>
      {revealed >= run.result.steps.length && (
        <p className="border-t border-rule px-4 py-2 text-2xs text-slate">
          {run.result.error ? <span className="text-halt">{run.result.error} </span> : null}
          {skipped > 0 ? `${skipped} step${skipped === 1 ? '' : 's'} not on this route.` : 'Every step ran.'}
        </p>
      )}
    </div>
  );
}

const LEVEL_STYLES: Record<LogLevel, string> = {
  INFO: 'text-route',
  WARN: 'text-caution',
  ERROR: 'text-halt',
};

function LogTab({ run }: { run: RunResponse }) {
  const labels = new Map(run.result.steps.map((step) => [step.nodeId, step.label]));
  return (
    <table className="w-full text-left text-2xs">
      <caption className="sr-only">Run log</caption>
      <thead className="sticky top-0 bg-paper text-slate">
        <tr className="border-b border-rule">
          <th scope="col" className="py-1.5 pr-2 pl-4 font-semibold">Time</th>
          <th scope="col" className="px-2 py-1.5 font-semibold">Level</th>
          <th scope="col" className="hidden px-2 py-1.5 font-semibold sm:table-cell">Step</th>
          <th scope="col" className="py-1.5 pr-4 pl-2 font-semibold">Message</th>
        </tr>
      </thead>
      <tbody className="font-mono text-[0.6875rem]">
        {run.result.logs.map((entry, index) => (
          <tr key={index} className="border-b border-rule/60 align-top">
            <td className="py-1.5 pr-2 pl-4 whitespace-nowrap text-mist tabular-nums">{formatTime(entry.at)}</td>
            <td className={`px-2 py-1.5 font-bold ${LEVEL_STYLES[entry.level]}`}>{entry.level}</td>
            <td className="hidden max-w-40 truncate px-2 py-1.5 font-sans text-slate sm:table-cell">
              {entry.nodeId ? labels.get(entry.nodeId) ?? entry.nodeId : 'Engine'}
            </td>
            <td className="py-1.5 pr-4 pl-2 break-words text-ink">{entry.message}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function HistoryTab({ editor }: { editor: WorkflowEditor }) {
  const history = useRunHistory(editor.id);
  if (editor.id == null) {
    return <Notice>Save the workflow to keep a history of its runs.</Notice>;
  }
  if (history.isPending) {
    return <Notice>Loading past runs…</Notice>;
  }
  if (history.isError) {
    return <Notice tone="error">Couldn't load past runs. {history.error.message}</Notice>;
  }
  if (history.data.length === 0) {
    return <Notice>No runs yet. Runs you start appear here, newest first.</Notice>;
  }
  return (
    <ul className="divide-y divide-rule">
      {history.data.map((past) => (
        <li key={past.id}>
          <button
            type="button"
            onClick={() => editor.showRun(past)}
            aria-current={editor.run?.id === past.id ? 'true' : undefined}
            className={`flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs hover:bg-panel ${
              editor.run?.id === past.id ? 'bg-route-tint/50' : ''
            }`}
          >
            <StatusIcon status={past.result.status} />
            <span className="font-semibold text-ink">{past.result.outcome ?? statusLabel(past.result.status)}</span>
            <span className="truncate text-2xs text-slate">
              {past.result.steps.length} steps, saved version {past.workflowVersion + 1}
            </span>
            <span className="ml-auto shrink-0 text-2xs text-mist">{formatRelative(past.result.startedAt)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Notice({ children, tone }: { children: ReactNode; tone?: 'error' }) {
  return <p className={`p-4 text-xs ${tone === 'error' ? 'text-halt' : 'text-slate'}`}>{children}</p>;
}
