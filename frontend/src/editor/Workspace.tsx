import { useQueryClient } from '@tanstack/react-query';
import { useReactFlow } from '@xyflow/react';
import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../api/client';
import { queryKeys, useWorkflow, useWorkflowList } from '../api/queries';
import type { NodeType, ValidationIssue, WorkflowDraft } from '../api/types';
import { workflowsApi } from '../api/workflows';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useHashRoute, type Route } from '../hooks/useHashRoute';
import { exportFileName, exportWorkflow, parseWorkflowFile } from '../workflow/fileFormat';
import { blankDraft, createStep } from '../workflow/graph';
import { Canvas } from './Canvas';
import { Inspector } from './Inspector';
import { CanvasOverlayContext, groupIssues } from './overlay';
import { Palette } from './Palette';
import { RunPanel } from './RunPanel';
import { Topbar } from './Topbar';
import { sourceFromDetail, useWorkflowEditor } from './useWorkflowEditor';
import { WorkflowList } from './WorkflowList';

function routeKey(route: Route): string {
  return route.kind === 'workflow' ? `workflow:${route.id}` : route.kind;
}

/** The editor screen: library and palette, canvas, settings and run panel, plus the actions that tie them together. */
export function Workspace() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { fitView, screenToFlowPosition } = useReactFlow();
  const editor = useWorkflowEditor();
  const [route, navigate] = useHashRoute();
  const list = useWorkflowList();
  const workflow = useWorkflow(route.kind === 'workflow' ? route.id : null);

  const [canvasKey, setCanvasKey] = useState(0);
  const loadedKey = useRef<string | null>(null);
  const pendingDraft = useRef<WorkflowDraft | null>(null);
  const canvasArea = useRef<HTMLDivElement>(null);

  const [issuesOpen, setIssuesOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<Route | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // With nothing chosen, open the most recently edited workflow, or a blank one.
  useEffect(() => {
    if (route.kind !== 'none' || !list.isSuccess) return;
    const first = list.data[0];
    navigate(first ? { kind: 'workflow', id: first.id } : { kind: 'new' }, { replace: true });
  }, [route, list.isSuccess, list.data, navigate]);

  // Load the routed workflow into the editor once it arrives.
  useEffect(() => {
    const key = routeKey(route);
    if (loadedKey.current === key) return;
    if (route.kind === 'new') {
      editor.load({ id: null, version: null, draft: pendingDraft.current ?? blankDraft() });
      pendingDraft.current = null;
    } else if (route.kind === 'workflow' && workflow.data && workflow.data.id === route.id) {
      editor.load(sourceFromDetail(workflow.data));
    } else {
      return;
    }
    loadedKey.current = key;
    setCanvasKey((value) => value + 1);
  }, [route, workflow.data, editor]);

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!editor.dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [editor.dirty]);

  // Open settings on small screens when a step is selected.
  const selectedId = editor.selected?.id;
  useEffect(() => {
    if (selectedId) setInspectorOpen(true);
  }, [selectedId]);

  const openRoute = useCallback(
    (next: Route) => {
      setLibraryOpen(false);
      if (routeKey(next) === routeKey(route) && next.kind !== 'new') return;
      if (editor.dirty) {
        setPendingRoute(next);
        return;
      }
      loadedKey.current = null;
      navigate(next);
    },
    [editor.dirty, navigate, route],
  );

  const save = useCallback(async () => {
    if (!editor.name.trim()) {
      toast.error('Give the workflow a name before saving.');
      return false;
    }
    try {
      const wasNew = editor.isNew;
      const saved = await editor.save();
      if (wasNew) {
        loadedKey.current = routeKey({ kind: 'workflow', id: saved.id });
        navigate({ kind: 'workflow', id: saved.id }, { replace: true });
      }
      toast.success(`Saved “${saved.name}”.`);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  }, [editor, navigate, toast]);

  const run = useCallback(async () => {
    if (!editor.name.trim()) {
      toast.error('Give the workflow a name before running it.');
      return;
    }
    const attempt = await editor.runWorkflow();
    if (attempt.kind === 'invalid') {
      const count = attempt.report.errorCount;
      toast.error(`Fix ${count} problem${count === 1 ? '' : 's'} before running.`);
      setIssuesOpen(true);
    } else if (attempt.kind === 'error') {
      toast.error(errorMessage(attempt.error));
    }
  }, [editor, toast]);

  // When a run or save creates the workflow, move the URL to its new id.
  useEffect(() => {
    if (route.kind === 'new' && editor.id != null) {
      loadedKey.current = routeKey({ kind: 'workflow', id: editor.id });
      navigate({ kind: 'workflow', id: editor.id }, { replace: true });
    }
  }, [route.kind, editor.id, navigate]);

  // Keyboard shortcuts: Ctrl/Cmd+S saves, Ctrl/Cmd+Enter runs.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key === 's') {
        event.preventDefault();
        if (editor.loaded && (editor.dirty || editor.isNew) && !editor.saving) void save();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (editor.loaded && !editor.running) void run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editor.loaded, editor.dirty, editor.isNew, editor.saving, editor.running, save, run]);

  const focusStep = useCallback(
    (nodeId: string) => {
      editor.selectOnly(nodeId);
      void fitView({ nodes: [{ id: nodeId }], duration: 300, maxZoom: 1.1, padding: '30%' });
    },
    [editor, fitView],
  );

  const onSelectIssue = useCallback(
    (issue: ValidationIssue) => {
      const nodeId = issue.nodeId ?? editor.edges.find((edge) => edge.id === issue.edgeId)?.source;
      if (nodeId) focusStep(nodeId);
    },
    [editor.edges, focusStep],
  );

  const addAtCentre = useCallback(
    (type: NodeType) => {
      const rect = canvasArea.current?.getBoundingClientRect();
      const centre = rect
        ? screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
        : { x: 0, y: 0 };
      // Nudge each new step so repeated clicks don't stack exactly on top of each other.
      const offset = (editor.nodes.length % 5) * 24;
      editor.addStep(createStep(type, { x: centre.x - 120 + offset, y: centre.y - 32 + offset }, editor.nodes));
      setLibraryOpen(false);
    },
    [editor, screenToFlowPosition],
  );

  const onImport = useCallback(
    async (file: File) => {
      const parsed = parseWorkflowFile(await file.text());
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      pendingDraft.current = parsed.draft;
      openRoute({ kind: 'new' });
      if (!editor.dirty) toast.success(`Imported “${parsed.draft.name}”. Save it to keep it.`);
    },
    [editor.dirty, openRoute, toast],
  );

  const onExport = useCallback(() => {
    const blob = new Blob([exportWorkflow(editor.draft)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName(editor.name);
    link.click();
    URL.revokeObjectURL(url);
  }, [editor.draft, editor.name]);

  const onDelete = useCallback(async () => {
    if (editor.id == null) return;
    setDeleting(true);
    try {
      await workflowsApi.remove(editor.id);
      const name = editor.name;
      queryClient.removeQueries({ queryKey: queryKeys.workflow(editor.id) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows, exact: true });
      setConfirmDelete(false);
      loadedKey.current = null;
      editor.load({ id: null, version: null, draft: blankDraft() });
      navigate({ kind: 'none' }, { replace: true });
      toast.success(`Deleted “${name}”.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  }, [editor, navigate, queryClient, toast]);

  const overlay = useMemo(
    () => ({ ...groupIssues(editor.validation?.issues), trace: editor.trace, removeEdge: editor.removeEdge }),
    [editor.validation, editor.trace, editor.removeEdge],
  );

  const notFound = route.kind === 'workflow' && workflow.error instanceof ApiError && workflow.error.status === 404;
  const loadFailed = route.kind === 'workflow' && workflow.isError && !notFound;
  const waiting = !editor.loaded || (route.kind === 'workflow' && loadedKey.current !== routeKey(route));

  return (
    <CanvasOverlayContext.Provider value={overlay}>
      <div className="flex h-full flex-col">
        <Topbar
          editor={editor}
          issuesOpen={issuesOpen}
          onIssuesOpenChange={setIssuesOpen}
          onSelectIssue={onSelectIssue}
          onSave={() => void save()}
          onRun={() => void run()}
          onImport={(file) => void onImport(file)}
          onToggleLibrary={() => setLibraryOpen((open) => !open)}
          onToggleInspector={() => setInspectorOpen((open) => !open)}
        />

        <div className="relative flex min-h-0 flex-1">
          {libraryOpen && (
            <button
              type="button"
              aria-label="Close workflows"
              className="absolute inset-0 z-20 animate-fade-in bg-ink/25 lg:hidden"
              onClick={() => setLibraryOpen(false)}
            />
          )}
          <aside
            aria-label="Workflows and steps"
            className={`absolute inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-rule bg-panel transition-transform duration-200 lg:static lg:z-auto lg:w-64 lg:translate-x-0 ${
              libraryOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
            }`}
          >
            <WorkflowList
              activeId={editor.id}
              onOpen={(id) => openRoute({ kind: 'workflow', id })}
              onNew={() => openRoute({ kind: 'new' })}
            />
            <Palette onAdd={addAtCentre} />
          </aside>

          <main className="flex min-w-0 flex-1 flex-col">
            <div ref={canvasArea} className="relative min-h-0 flex-1">
              {notFound || loadFailed ? (
                <div className="flex h-full items-center justify-center p-6">
                  <div role="alert" className="max-w-sm rounded-xl border border-rule bg-paper p-5 text-center">
                    <p className="text-sm font-bold text-ink">
                      {notFound ? 'This workflow no longer exists' : "Couldn't open this workflow"}
                    </p>
                    <p className="mt-1 text-xs text-slate">
                      {notFound ? 'It may have been deleted. Pick another one from the list, or start a new one.' : errorMessage(workflow.error)}
                    </p>
                    <div className="mt-4 flex justify-center gap-2">
                      {loadFailed && (
                        <Button size="sm" icon={<RotateCw className="size-3" />} onClick={() => workflow.refetch()}>
                          Try again
                        </Button>
                      )}
                      <Button size="sm" variant="primary" onClick={() => openRoute({ kind: 'new' })}>
                        New workflow
                      </Button>
                    </div>
                  </div>
                </div>
              ) : waiting ? (
                <div className="flex h-full items-center justify-center text-xs text-slate" role="status">
                  Opening workflow…
                </div>
              ) : (
                <Canvas key={canvasKey} editor={editor} />
              )}
            </div>
            <RunPanel editor={editor} onRun={() => void run()} onFocusStep={focusStep} />
          </main>

          {inspectorOpen && (
            <button
              type="button"
              aria-label="Close settings"
              className="absolute inset-0 z-20 animate-fade-in bg-ink/25 xl:hidden"
              onClick={() => setInspectorOpen(false)}
            />
          )}
          <aside
            aria-label="Settings"
            className={`absolute inset-y-0 right-0 z-30 w-[min(20rem,100vw)] border-l border-rule bg-panel transition-transform duration-200 xl:static xl:z-auto xl:w-80 xl:translate-x-0 ${
              inspectorOpen ? 'translate-x-0 shadow-xl' : 'translate-x-full'
            }`}
          >
            <Inspector
              editor={editor}
              issuesByNode={overlay.issuesByNode}
              onExport={onExport}
              onDelete={() => setConfirmDelete(true)}
              onClose={() => setInspectorOpen(false)}
            />
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={pendingRoute != null}
        title="Discard unsaved changes?"
        confirmLabel="Discard changes"
        tone="danger"
        onCancel={() => {
          setPendingRoute(null);
          pendingDraft.current = null;
        }}
        onConfirm={() => {
          const next = pendingRoute!;
          setPendingRoute(null);
          loadedKey.current = null;
          navigate(next);
          if (pendingDraft.current) toast.success(`Imported “${pendingDraft.current.name}”. Save it to keep it.`);
        }}
      >
        “{editor.name || 'This workflow'}” has changes you haven't saved. They'll be lost if you leave.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete “${editor.name}”?`}
        confirmLabel="Delete workflow"
        tone="danger"
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void onDelete()}
      >
        The workflow and its run history will be removed. This can't be undone. Export it first if you might need it again.
      </ConfirmDialog>
    </CanvasOverlayContext.Provider>
  );
}
