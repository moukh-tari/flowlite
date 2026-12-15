import type { NodeType, WorkflowDraft } from '../api/types';

const NODE_TYPES: NodeType[] = ['START', 'CONDITION', 'LOG', 'END'];
const MAX_FILE_BYTES = 512 * 1024;

/** Text of a downloadable workflow file. Same shape as the API's create body. */
export function exportWorkflow(draft: WorkflowDraft): string {
  return `${JSON.stringify({ name: draft.name, description: draft.description ?? '', definition: draft.definition }, null, 2)}\n`;
}

export function exportFileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workflow';
  return `${slug}.flowlite.json`;
}

export type ImportResult = { ok: true; draft: WorkflowDraft } | { ok: false; error: string };

/**
 * Reads a workflow file. Checks only the shape: whether the graph makes sense
 * is up to the validator once the workflow is open.
 */
export function parseWorkflowFile(text: string): ImportResult {
  if (text.length > MAX_FILE_BYTES) {
    return { ok: false, error: 'That file is larger than 512 KB, which is too big for a workflow.' };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  if (!isObject(data) || !isObject(data.definition)) {
    return { ok: false, error: 'That file has no workflow definition. Export one from FlowLite to see the format.' };
  }
  const { nodes, edges } = data.definition;
  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    return { ok: false, error: 'The definition needs "nodes" and "edges" lists.' };
  }
  for (const [index, node] of nodes.entries()) {
    if (!isObject(node) || typeof node.id !== 'string' || !node.id) {
      return { ok: false, error: `Step ${index + 1} has no id.` };
    }
    if (!NODE_TYPES.includes(node.type as NodeType)) {
      return { ok: false, error: `Step "${node.id}" has an unknown type: ${String(node.type)}.` };
    }
  }
  for (const [index, edge] of edges.entries()) {
    if (!isObject(edge) || typeof edge.source !== 'string' || typeof edge.target !== 'string') {
      return { ok: false, error: `Connection ${index + 1} needs a source and a target.` };
    }
  }

  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 120) : 'Imported workflow';
  return {
    ok: true,
    draft: {
      name,
      description: typeof data.description === 'string' ? data.description.slice(0, 500) : '',
      definition: {
        nodes: nodes.map((node) => ({
          id: node.id,
          type: node.type,
          label: typeof node.label === 'string' ? node.label : '',
          position: isObject(node.position)
            ? { x: Number(node.position.x) || 0, y: Number(node.position.y) || 0 }
            : { x: 0, y: 0 },
          config: isObject(node.config) ? node.config : {},
        })),
        edges: edges.map((edge, index) => ({
          id: typeof edge.id === 'string' && edge.id ? edge.id : `e-${index + 1}`,
          source: edge.source,
          target: edge.target,
          sourceHandle: typeof edge.sourceHandle === 'string' ? edge.sourceHandle : '',
        })),
      },
    },
  };
}

function isObject(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
