import { CircleCheck, CircleDashed, CircleX } from 'lucide-react';
import type { RunStatus, StepStatus } from '../api/types';

const LABELS: Record<StepStatus, string> = { SUCCEEDED: 'Succeeded', FAILED: 'Failed', SKIPPED: 'Skipped' };

export function StatusIcon({ status, className = 'size-4' }: { status: StepStatus | RunStatus; className?: string }) {
  const label = LABELS[status];
  if (status === 'SUCCEEDED') return <CircleCheck className={`${className} text-go`} aria-label={label} role="img" />;
  if (status === 'FAILED') return <CircleX className={`${className} text-halt`} aria-label={label} role="img" />;
  return <CircleDashed className={`${className} text-mist`} aria-label={label} role="img" />;
}

export function statusLabel(status: StepStatus | RunStatus): string {
  return LABELS[status];
}
