import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ValidationIssue, ValidationReport } from '../api/types';
import { Spinner } from '../components/Spinner';

interface IssuesButtonProps {
  report: ValidationReport | undefined;
  pending: boolean;
  failed: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectIssue: (issue: ValidationIssue) => void;
}

/** Toolbar summary of validation, with a popover listing each problem. */
export function IssuesButton({ report, pending, failed, open, onOpenChange, onSelectIssue }: IssuesButtonProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onOpenChange(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  const errors = report?.errorCount ?? 0;
  const warnings = report?.warningCount ?? 0;
  let label: string;
  let icon;
  let tone: string;
  if (failed && !report) {
    label = "Can't check";
    icon = <CircleAlert className="size-3.5" />;
    tone = 'text-slate';
  } else if (!report) {
    label = 'Checking';
    icon = <Spinner />;
    tone = 'text-slate';
  } else if (errors > 0) {
    label = `${errors} problem${errors === 1 ? '' : 's'}`;
    icon = <CircleAlert className="size-3.5" />;
    tone = 'text-halt';
  } else if (warnings > 0) {
    label = `Ready, ${warnings} note${warnings === 1 ? '' : 's'}`;
    icon = <TriangleAlert className="size-3.5" />;
    tone = 'text-caution';
  } else {
    label = 'Ready to run';
    icon = <CircleCheck className="size-3.5" />;
    tone = 'text-go';
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={() => onOpenChange(!open)}
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 sm:px-2.5 text-xs font-semibold transition-colors hover:bg-ink/5 ${tone}`}
      >
        {pending && report ? <Spinner /> : icon}
        <span className="hidden sm:inline" aria-hidden="true">
          {label}
        </span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Workflow problems"
          className="absolute right-0 z-30 mt-1.5 w-[min(22rem,calc(100vw-1.5rem))] animate-sheet-in overflow-hidden rounded-xl border border-rule bg-paper shadow-[0_16px_40px_-20px_rgb(24_36_47/0.45)]"
        >
          {!report || report.issues.length === 0 ? (
            <p className="p-4 text-xs text-slate">
              {failed ? "Couldn't reach the server to check this workflow." : 'Nothing to fix. Every step is connected and set up.'}
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-rule overflow-y-auto">
              {report.issues.map((issue, index) => (
                <li key={`${issue.code}-${index}`}>
                  <button
                    type="button"
                    disabled={!issue.nodeId && !issue.edgeId}
                    onClick={() => {
                      onSelectIssue(issue);
                      onOpenChange(false);
                    }}
                    className="flex w-full items-start gap-2 px-3.5 py-2.5 text-left text-xs enabled:hover:bg-panel"
                  >
                    {issue.severity === 'ERROR' ? (
                      <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-halt" aria-label="Problem" role="img" />
                    ) : (
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-caution" aria-label="Note" role="img" />
                    )}
                    <span className="text-ink">{issue.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
