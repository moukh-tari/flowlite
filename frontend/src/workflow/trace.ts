import type { ExecutionResult, StepStatus } from '../api/types';

export interface StepMark {
  status: StepStatus;
  /** Position in the run, starting at 1. Missing for skipped steps. */
  order?: number;
}

export interface TraceView {
  nodes: Record<string, StepMark>;
  edges: Set<string>;
  /** True once every step of the run has been revealed. */
  complete: boolean;
}

/**
 * The canvas state after revealing the first {@code revealed} steps of a run.
 * Steps not yet revealed get no mark; once the run is fully revealed, steps
 * that never ran are marked as skipped.
 */
export function traceAt(result: ExecutionResult, revealed: number): TraceView {
  const shown = result.steps.slice(0, Math.max(0, revealed));
  const complete = shown.length >= result.steps.length;
  const nodes: Record<string, StepMark> = {};
  if (complete) {
    for (const [nodeId, status] of Object.entries(result.nodeStatuses)) {
      nodes[nodeId] = { status };
    }
  }
  for (const step of shown) {
    nodes[step.nodeId] = { status: step.status, order: step.order };
  }
  // An edge lights up once the step it leads to has been revealed.
  const edges = new Set(result.traversedEdgeIds.slice(0, Math.max(0, shown.length - 1)));
  return { nodes, edges, complete };
}
