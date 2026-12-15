import { CircleStop, FileText, Play, Split } from 'lucide-react';
import type { NodeType } from '../../api/types';

const ICONS = { START: Play, CONDITION: Split, LOG: FileText, END: CircleStop } as const;

export function StepIcon({ type, className = 'size-3.5' }: { type: NodeType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon className={className} aria-hidden="true" strokeWidth={2.25} />;
}

/** Colour of each step type: text, tint background and border. */
export const STEP_TONES: Record<NodeType, { text: string; tint: string; rail: string }> = {
  START: { text: 'text-go', tint: 'bg-go-tint', rail: 'bg-go' },
  CONDITION: { text: 'text-caution', tint: 'bg-caution-tint', rail: 'bg-caution' },
  LOG: { text: 'text-route', tint: 'bg-route-tint', rail: 'bg-route' },
  END: { text: 'text-halt', tint: 'bg-halt-tint', rail: 'bg-halt' },
};
