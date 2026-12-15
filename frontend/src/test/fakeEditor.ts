import { vi } from 'vitest';
import type { WorkflowEditor } from '../editor/useWorkflowEditor';
import { toFlow } from '../workflow/graph';
import { orderDefinition } from './fixtures';

/** A stand-in for useWorkflowEditor with the order workflow loaded. Override what a test needs. */
export function fakeEditor(overrides: Partial<WorkflowEditor> = {}): WorkflowEditor {
  const { nodes, edges } = toFlow(orderDefinition);
  return {
    loaded: true,
    id: 7,
    version: 0,
    name: 'Order routing',
    setName: vi.fn(),
    description: '',
    setDescription: vi.fn(),
    nodes,
    edges,
    onNodesChange: vi.fn(),
    onEdgesChange: vi.fn(),
    onConnect: vi.fn(),
    definition: orderDefinition,
    draft: { name: 'Order routing', description: '', definition: orderDefinition },
    dirty: false,
    isNew: false,
    validation: { valid: true, errorCount: 0, warningCount: 0, issues: [] },
    validationError: null,
    validationPending: false,
    selected: null,
    load: vi.fn(),
    save: vi.fn(),
    saving: false,
    runWorkflow: vi.fn(),
    running: false,
    run: null,
    runIsCurrent: false,
    showRun: vi.fn(),
    clearRun: vi.fn(),
    trace: null,
    updateStep: vi.fn(),
    addStep: vi.fn(),
    removeStep: vi.fn(),
    removeEdge: vi.fn(),
    selectOnly: vi.fn(),
    ...overrides,
  } as WorkflowEditor;
}
