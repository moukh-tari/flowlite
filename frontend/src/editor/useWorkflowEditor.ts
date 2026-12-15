import { useQueryClient } from '@tanstack/react-query';
import { useEdgesState, useNodesState, type Connection } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import { queryKeys, useValidation } from '../api/queries';
import type { RunResponse, ValidationReport, WorkflowDetail, WorkflowDraft } from '../api/types';
import { workflowsApi } from '../api/workflows';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import {
  connect,
  draftSignature,
  logicSignature,
  toDefinition,
  toFlow,
  type StepData,
  type StepNode,
  type TrackEdge,
} from '../workflow/graph';
import { traceAt, type TraceView } from '../workflow/trace';

const STEP_REVEAL_MS = 320;

export interface OpenSource {
  id: number | null;
  version: number | null;
  draft: WorkflowDraft;
}

export function sourceFromDetail(detail: WorkflowDetail): OpenSource {
  return {
    id: detail.id,
    version: detail.version,
    draft: { name: detail.name, description: detail.description ?? '', definition: detail.definition },
  };
}

export type RunAttempt =
  | { kind: 'ran'; run: RunResponse }
  | { kind: 'invalid'; report: ValidationReport }
  | { kind: 'error'; error: unknown };

/**
 * State and actions for the open workflow: the graph, dirty tracking, live
 * validation, saving, and running with an animated trace.
 */
export function useWorkflowEditor() {
  const queryClient = useQueryClient();
  const reducedMotion = usePrefersReducedMotion();

  const [nodes, setNodes, onNodesChange] = useNodesState<StepNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<TrackEdge>([]);
  const [id, setId] = useState<number | null>(null);
  const [version, setVersion] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [run, setRun] = useState<RunResponse | null>(null);
  const [runLogic, setRunLogic] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  const definition = useMemo(() => toDefinition(nodes, edges), [nodes, edges]);
  const draft = useMemo<WorkflowDraft>(() => ({ name, description, definition }), [name, description, definition]);
  const signature = useMemo(() => draftSignature(draft), [draft]);
  const logic = useMemo(() => logicSignature(definition), [definition]);
  const dirty = loaded && signature !== savedSignature;

  // Validate on the server shortly after the user stops editing. Layout changes don't count as edits.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- definition is captured whenever its logic changes
  const logicPair = useMemo(() => ({ logic, definition }), [logic]);
  const debounced = useDebouncedValue(logicPair, 300);
  const validation = useValidation(debounced.definition, debounced.logic);
  const validationPending = debounced.logic !== logic || validation.isFetching;

  const load = useCallback(
    (source: OpenSource) => {
      const flow = toFlow(source.draft.definition);
      setNodes(flow.nodes);
      setEdges(flow.edges);
      setId(source.id);
      setVersion(source.version);
      setName(source.draft.name);
      setDescription(source.draft.description ?? '');
      setSavedSignature(
        source.id == null
          ? null
          : draftSignature({
              name: source.draft.name,
              description: source.draft.description ?? '',
              definition: toDefinition(flow.nodes, flow.edges),
            }),
      );
      setRun(null);
      setRunLogic(null);
      setRevealed(0);
      setLoaded(true);
    },
    [setNodes, setEdges],
  );

  const save = useCallback(async (): Promise<WorkflowDetail> => {
    const sent = draft;
    setSaving(true);
    try {
      const saved =
        id == null ? await workflowsApi.create(sent) : await workflowsApi.update(id, sent, version ?? 0);
      setId(saved.id);
      setVersion(saved.version);
      setSavedSignature(draftSignature(sent));
      queryClient.setQueryData(queryKeys.workflow(saved.id), saved);
      queryClient.setQueryData(queryKeys.validation(logicSignature(sent.definition)), saved.validation);
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows, exact: true });
      return saved;
    } finally {
      setSaving(false);
    }
  }, [draft, id, version, queryClient]);

  /** Saves if needed, then runs the saved workflow. */
  const runWorkflow = useCallback(async (): Promise<RunAttempt> => {
    setRunning(true);
    try {
      const target = id == null || dirty ? (await save()).id : id;
      const response = await workflowsApi.run(target);
      setRun(response);
      setRunLogic(logic);
      setRevealed(reducedMotion ? response.result.steps.length : 1);
      await queryClient.invalidateQueries({ queryKey: queryKeys.runs(target) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows, exact: true });
      return { kind: 'ran', run: response };
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.problem.validation) {
        queryClient.setQueryData(queryKeys.validation(logic), error.problem.validation);
        return { kind: 'invalid', report: error.problem.validation };
      }
      return { kind: 'error', error };
    } finally {
      setRunning(false);
    }
  }, [id, dirty, save, logic, reducedMotion, queryClient]);

  /** Shows a past run without animating it. */
  const showRun = useCallback(
    (past: RunResponse) => {
      setRun(past);
      setRunLogic(logic);
      setRevealed(past.result.steps.length);
    },
    [logic],
  );

  const clearRun = useCallback(() => {
    setRun(null);
    setRunLogic(null);
    setRevealed(0);
  }, []);

  // Reveal the run one step at a time so the route reads as a sequence.
  useEffect(() => {
    if (!run || revealed >= run.result.steps.length) return;
    const timer = setTimeout(() => setRevealed((count) => count + 1), STEP_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [run, revealed]);

  // A run only describes the graph it ran on. Moving steps keeps it; changing logic hides the trace.
  const runIsCurrent = run != null && runLogic === logic;
  const trace: TraceView | null = useMemo(
    () => (run && runIsCurrent ? traceAt(run.result, revealed) : null),
    [run, runIsCurrent, revealed],
  );

  const updateStep = useCallback(
    (nodeId: string, patch: Partial<StepData>) => {
      setNodes((all) =>
        all.map((node) => (node.id === nodeId ? { ...node, data: { ...node.data, ...patch } } : node)),
      );
    },
    [setNodes],
  );

  const addStep = useCallback(
    (step: StepNode) => {
      setNodes((all) => [...all.map((node) => ({ ...node, selected: false })), step]);
      setEdges((all) => all.map((edge) => ({ ...edge, selected: false })));
    },
    [setNodes, setEdges],
  );

  const removeStep = useCallback(
    (nodeId: string) => {
      setNodes((all) => all.filter((node) => node.id !== nodeId));
      setEdges((all) => all.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    },
    [setNodes, setEdges],
  );

  const removeEdge = useCallback(
    (edgeId: string) => setEdges((all) => all.filter((edge) => edge.id !== edgeId)),
    [setEdges],
  );

  const onConnect = useCallback((connection: Connection) => setEdges((all) => connect(all, connection)), [setEdges]);

  const selectOnly = useCallback(
    (nodeId: string | null) => {
      setNodes((all) => all.map((node) => ({ ...node, selected: node.id === nodeId })));
      setEdges((all) => all.map((edge) => ({ ...edge, selected: false })));
    },
    [setNodes, setEdges],
  );

  const selectedNodes = nodes.filter((node) => node.selected);
  const selected = selectedNodes.length === 1 ? selectedNodes[0]! : null;

  return {
    loaded,
    id,
    version,
    name,
    setName,
    description,
    setDescription,
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    definition,
    draft,
    dirty,
    isNew: id == null,
    validation: validation.data,
    validationError: validation.error,
    validationPending,
    selected,
    load,
    save,
    saving,
    runWorkflow,
    running,
    run,
    runIsCurrent,
    showRun,
    clearRun,
    trace,
    updateStep,
    addStep,
    removeStep,
    removeEdge,
    selectOnly,
  };
}

export type WorkflowEditor = ReturnType<typeof useWorkflowEditor>;
