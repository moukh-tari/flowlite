import type { Connection, Edge, Node } from '@xyflow/react';
import type { NodeConfig, NodeType, WorkflowDefinition, WorkflowDraft } from '../api/types';
import { NODE_KINDS } from './catalog';

/** Data held by each React Flow node. Run and validation state are kept elsewhere. */
export type StepData = {
  label: string;
  config: NodeConfig;
};

export type StepNode = Node<StepData, NodeType>;
export type TrackEdge = Edge<Record<string, never>, 'track'>;

export function toFlow(definition: WorkflowDefinition): { nodes: StepNode[]; edges: TrackEdge[] } {
  return {
    nodes: definition.nodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: { x: node.position.x, y: node.position.y },
      data: { label: node.label, config: node.config ?? {} },
    })),
    edges: definition.edges.map((edge) => trackEdge(edge.id, edge.source, edge.target, edge.sourceHandle)),
  };
}

export function toDefinition(nodes: StepNode[], edges: TrackEdge[]): WorkflowDefinition {
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      type: node.type as NodeType,
      label: node.data.label.trim(),
      position: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
      config: node.data.config,
    })),
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle ?? '',
    })),
  };
}

/** Stable text form of a draft. Equal strings mean nothing worth saving has changed. */
export function draftSignature(draft: WorkflowDraft): string {
  return JSON.stringify([draft.name.trim(), (draft.description ?? '').trim(), draft.definition]);
}

/** Like {@link draftSignature} but ignores layout, so moving a step doesn't invalidate a run. */
export function logicSignature(definition: WorkflowDefinition): string {
  return JSON.stringify({
    nodes: definition.nodes.map(({ id, type, label, config }) => ({ id, type, label, config })),
    edges: definition.edges,
  });
}

export function trackEdge(id: string, source: string, target: string, sourceHandle: string | null | undefined): TrackEdge {
  return { id, source, target, sourceHandle: sourceHandle || null, type: 'track' };
}

/** A new step with a readable id that doesn't clash with existing ones (e.g. "condition-2"). */
export function createStep(type: NodeType, position: { x: number; y: number }, existing: StepNode[]): StepNode {
  const kind = NODE_KINDS[type];
  const prefix = type.toLowerCase();
  const taken = new Set(existing.map((node) => node.id));
  let n = existing.filter((node) => node.type === type).length + 1;
  while (taken.has(`${prefix}-${n}`)) n += 1;
  return {
    id: `${prefix}-${n}`,
    type,
    position,
    data: { label: kind.defaultLabel, config: kind.defaultConfig() },
    selected: true,
  };
}

const STEP_SIZE = { width: 224, height: 64 };
const GAP = 24;

/**
 * The free spot nearest to {@code desired} where a step won't overlap existing
 * ones, searching outwards ring by ring so new steps land close to where the
 * user is looking and never stack.
 */
export function findFreePosition(desired: { x: number; y: number }, nodes: StepNode[]): { x: number; y: number } {
  const overlaps = (x: number, y: number) =>
    nodes.some((node) => {
      const width = node.measured?.width ?? STEP_SIZE.width;
      const height = node.measured?.height ?? STEP_SIZE.height;
      return (
        x < node.position.x + width + GAP &&
        x + STEP_SIZE.width + GAP > node.position.x &&
        y < node.position.y + height + GAP &&
        y + STEP_SIZE.height + GAP > node.position.y
      );
    });
  const dx = STEP_SIZE.width + GAP;
  const dy = STEP_SIZE.height + GAP;
  for (let ring = 0; ring <= 4; ring += 1) {
    for (const [col, row] of ringOffsets(ring)) {
      const x = desired.x + col * dx;
      const y = desired.y + row * dy;
      if (!overlaps(x, y)) return { x: Math.round(x), y: Math.round(y) };
    }
  }
  return { x: Math.round(desired.x), y: Math.round(desired.y) };
}

/** Grid offsets at a given distance from the centre, nearest first (vertical before horizontal). */
function ringOffsets(ring: number): [number, number][] {
  if (ring === 0) return [[0, 0]];
  const cells: [number, number][] = [];
  for (let col = -ring; col <= ring; col += 1) {
    for (let row = -ring; row <= ring; row += 1) {
      if (Math.max(Math.abs(col), Math.abs(row)) === ring) cells.push([col, row]);
    }
  }
  return cells.sort((a, b) => Math.abs(a[0]) + Math.abs(a[1]) - (Math.abs(b[0]) + Math.abs(b[1])) || Math.abs(a[0]) - Math.abs(b[0]));
}

/** The starting point for a new workflow: Start connected to End. */
export function blankDraft(): WorkflowDraft {
  return {
    name: 'Untitled workflow',
    description: '',
    definition: {
      nodes: [
        { id: 'start', type: 'START', label: 'Start', position: { x: 0, y: 120 }, config: { input: {} } },
        { id: 'end', type: 'END', label: 'Done', position: { x: 380, y: 120 }, config: { outcome: 'Done' } },
      ],
      edges: [{ id: 'e-start-end', source: 'start', target: 'end', sourceHandle: '' }],
    },
  };
}

export type ConnectionCheck = { ok: true } | { ok: false; reason: string };

/** Rules the canvas enforces while dragging a connection. The backend validator still checks everything. */
export function checkConnection(connection: Connection | TrackEdge, nodes: StepNode[]): ConnectionCheck {
  const source = nodes.find((node) => node.id === connection.source);
  const target = nodes.find((node) => node.id === connection.target);
  if (!source || !target) {
    return { ok: false, reason: 'Both ends must be steps.' };
  }
  if (source.id === target.id) {
    return { ok: false, reason: "A step can't connect to itself." };
  }
  if (!NODE_KINDS[target.type as NodeType].hasEntry) {
    return { ok: false, reason: 'Nothing can lead into the Start step.' };
  }
  if (NODE_KINDS[source.type as NodeType].exits.length === 0) {
    return { ok: false, reason: "End steps can't lead anywhere." };
  }
  return { ok: true };
}

/**
 * Adds a connection. Each exit leads to one step, so connecting an exit that
 * is already used replaces its old connection instead of adding a second.
 */
export function connect(edges: TrackEdge[], connection: Connection): TrackEdge[] {
  const handle = connection.sourceHandle ?? '';
  const kept = edges.filter((edge) => !(edge.source === connection.source && (edge.sourceHandle ?? '') === handle));
  const id = `e-${connection.source}-${connection.target}${handle ? `-${handle}` : ''}`;
  return [...kept, trackEdge(uniqueId(id, kept), connection.source, connection.target, handle)];
}

function uniqueId(base: string, edges: TrackEdge[]): string {
  const taken = new Set(edges.map((edge) => edge.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
