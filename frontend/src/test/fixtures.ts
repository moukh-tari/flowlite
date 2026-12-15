import type { ExecutionResult, RunResponse, WorkflowDefinition } from '../api/types';

export const orderDefinition: WorkflowDefinition = {
  nodes: [
    { id: 'start', type: 'START', label: 'New order', position: { x: 0, y: 100 }, config: { input: { order: { id: 'SO-1', total: 1200 } } } },
    { id: 'check', type: 'CONDITION', label: 'Over the limit?', position: { x: 300, y: 100 }, config: { field: 'order.total', operator: 'GREATER_THAN', value: '1000' } },
    { id: 'warn', type: 'LOG', label: 'Ask finance', position: { x: 600, y: 0 }, config: { level: 'WARN', message: 'Order {{order.id}} needs approval' } },
    { id: 'review', type: 'END', label: 'Review', position: { x: 900, y: 0 }, config: { outcome: 'Sent for approval' } },
    { id: 'approved', type: 'END', label: 'Approved', position: { x: 600, y: 200 }, config: { outcome: 'Approved' } },
  ],
  edges: [
    { id: 'e1', source: 'start', target: 'check', sourceHandle: '' },
    { id: 'e2', source: 'check', target: 'warn', sourceHandle: 'true' },
    { id: 'e3', source: 'warn', target: 'review', sourceHandle: '' },
    { id: 'e4', source: 'check', target: 'approved', sourceHandle: 'false' },
  ],
};

export const succeededResult: ExecutionResult = {
  status: 'SUCCEEDED',
  startedAt: '2026-03-02T09:30:00Z',
  durationMs: 4.2,
  outcome: 'Sent for approval',
  steps: [
    { order: 1, nodeId: 'start', type: 'START', label: 'New order', status: 'SUCCEEDED', summary: 'Started with 1 input field', durationMs: 0.2 },
    { order: 2, nodeId: 'check', type: 'CONDITION', label: 'Over the limit?', status: 'SUCCEEDED', exit: 'true', summary: 'Yes: order.total is greater than 1000 (found 1200)', durationMs: 1.1 },
    { order: 3, nodeId: 'warn', type: 'LOG', label: 'Ask finance', status: 'SUCCEEDED', summary: 'Logged: Order SO-1 needs approval', durationMs: 0.3 },
    { order: 4, nodeId: 'review', type: 'END', label: 'Review', status: 'SUCCEEDED', summary: 'Outcome: Sent for approval', durationMs: 0.1 },
  ],
  nodeStatuses: { start: 'SUCCEEDED', check: 'SUCCEEDED', warn: 'SUCCEEDED', review: 'SUCCEEDED', approved: 'SKIPPED' },
  traversedEdgeIds: ['e1', 'e2', 'e3'],
  logs: [
    { at: '2026-03-02T09:30:00Z', level: 'INFO', nodeId: 'start', message: 'Started with 1 input field.' },
    { at: '2026-03-02T09:30:00Z', level: 'WARN', nodeId: 'warn', message: 'Order SO-1 needs approval' },
  ],
};

export const failedResult: ExecutionResult = {
  ...succeededResult,
  status: 'FAILED',
  outcome: undefined,
  error: '"Over the limit?" failed: Expected a number at "order.total" but found "lots".',
  steps: [
    succeededResult.steps[0]!,
    { ...succeededResult.steps[1]!, status: 'FAILED', exit: undefined, summary: 'Expected a number at "order.total" but found "lots".' },
  ],
  nodeStatuses: { start: 'SUCCEEDED', check: 'FAILED', warn: 'SKIPPED', review: 'SKIPPED', approved: 'SKIPPED' },
  traversedEdgeIds: ['e1'],
};

export function runOf(result: ExecutionResult, id = 1): RunResponse {
  return { id, workflowId: 7, workflowVersion: 0, input: { order: { id: 'SO-1', total: 1200 } }, result };
}
