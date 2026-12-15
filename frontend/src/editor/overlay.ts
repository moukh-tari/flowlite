import { createContext, useContext } from 'react';
import type { ValidationIssue } from '../api/types';
import type { TraceView } from '../workflow/trace';

/**
 * Derived state the canvas draws on top of the graph: validation problems and
 * the current run trace. Kept out of node data so it never marks the workflow
 * as changed.
 */
export interface CanvasOverlay {
  issuesByNode: Map<string, ValidationIssue[]>;
  issuesByEdge: Map<string, ValidationIssue[]>;
  trace: TraceView | null;
  removeEdge: (edgeId: string) => void;
}

export const CanvasOverlayContext = createContext<CanvasOverlay>({
  issuesByNode: new Map(),
  issuesByEdge: new Map(),
  trace: null,
  removeEdge: () => {},
});

export function useCanvasOverlay(): CanvasOverlay {
  return useContext(CanvasOverlayContext);
}

export function groupIssues(issues: ValidationIssue[] | undefined) {
  const issuesByNode = new Map<string, ValidationIssue[]>();
  const issuesByEdge = new Map<string, ValidationIssue[]>();
  for (const issue of issues ?? []) {
    if (issue.nodeId) issuesByNode.set(issue.nodeId, [...(issuesByNode.get(issue.nodeId) ?? []), issue]);
    if (issue.edgeId) issuesByEdge.set(issue.edgeId, [...(issuesByEdge.get(issue.edgeId) ?? []), issue]);
  }
  return { issuesByNode, issuesByEdge };
}
