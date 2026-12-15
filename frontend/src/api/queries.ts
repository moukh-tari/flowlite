import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { WorkflowDefinition } from './types';
import { workflowsApi } from './workflows';

export const queryKeys = {
  workflows: ['workflows'] as const,
  workflow: (id: number) => ['workflows', id] as const,
  runs: (id: number) => ['workflows', id, 'runs'] as const,
  validation: (signature: string) => ['validation', signature] as const,
};

export function useWorkflowList() {
  return useQuery({ queryKey: queryKeys.workflows, queryFn: workflowsApi.list });
}

export function useWorkflow(id: number | null) {
  return useQuery({
    queryKey: queryKeys.workflow(id ?? -1),
    queryFn: () => workflowsApi.get(id!),
    enabled: id != null,
    // The editor owns the open workflow; refetching would overwrite unsaved edits.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useRunHistory(id: number | null) {
  return useQuery({
    queryKey: queryKeys.runs(id ?? -1),
    queryFn: () => workflowsApi.runs(id!),
    enabled: id != null,
  });
}

/** Validates the definition on the server. The signature keys the cache so unchanged graphs aren't re-sent. */
export function useValidation(definition: WorkflowDefinition, signature: string) {
  return useQuery({
    queryKey: queryKeys.validation(signature),
    queryFn: ({ signal }) => workflowsApi.validate(definition, signal),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: 1,
  });
}
