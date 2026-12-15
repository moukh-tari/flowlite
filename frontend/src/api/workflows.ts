import { request } from './client';
import type {
  RunResponse,
  ValidationReport,
  WorkflowDefinition,
  WorkflowDetail,
  WorkflowDraft,
  WorkflowSummary,
} from './types';

const json = (body: unknown) => JSON.stringify(body);

export const workflowsApi = {
  list: () => request<WorkflowSummary[]>('/api/workflows'),

  get: (id: number) => request<WorkflowDetail>(`/api/workflows/${id}`),

  create: (draft: WorkflowDraft) =>
    request<WorkflowDetail>('/api/workflows', { method: 'POST', body: json(draft) }),

  update: (id: number, draft: WorkflowDraft, version: number) =>
    request<WorkflowDetail>(`/api/workflows/${id}`, { method: 'PUT', body: json({ ...draft, version }) }),

  remove: (id: number) => request<void>(`/api/workflows/${id}`, { method: 'DELETE' }),

  validate: (definition: WorkflowDefinition, signal?: AbortSignal) =>
    request<ValidationReport>('/api/workflows/validate', { method: 'POST', body: json(definition), signal }),

  run: (id: number, input?: Record<string, unknown>) =>
    request<RunResponse>(`/api/workflows/${id}/runs`, {
      method: 'POST',
      body: input ? json({ input }) : undefined,
    }),

  runs: (id: number) => request<RunResponse[]>(`/api/workflows/${id}/runs`),
};
