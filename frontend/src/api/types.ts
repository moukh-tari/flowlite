/** Types mirroring the FlowLite REST API. */

export type NodeType = 'START' | 'CONDITION' | 'LOG' | 'END';

export type NodeConfig = Record<string, unknown>;

export interface WorkflowNodeDto {
  id: string;
  type: NodeType;
  label: string;
  position: { x: number; y: number };
  config: NodeConfig;
}

export interface WorkflowEdgeDto {
  id: string;
  source: string;
  target: string;
  /** "true" / "false" for condition exits, "" for single-exit steps. */
  sourceHandle: string;
}

export interface WorkflowDefinition {
  nodes: WorkflowNodeDto[];
  edges: WorkflowEdgeDto[];
}

export type Severity = 'ERROR' | 'WARNING';

export interface ValidationIssue {
  severity: Severity;
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
}

export interface ValidationReport {
  valid: boolean;
  errorCount: number;
  warningCount: number;
  issues: ValidationIssue[];
}

export type RunStatus = 'SUCCEEDED' | 'FAILED';
export type StepStatus = 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export interface WorkflowSummary {
  id: number;
  name: string;
  description?: string;
  stepCount: number;
  updatedAt: string;
  lastRunStatus?: RunStatus;
  lastRunAt?: string;
}

export interface WorkflowDetail {
  id: number;
  name: string;
  description?: string;
  definition: WorkflowDefinition;
  version: number;
  createdAt: string;
  updatedAt: string;
  validation: ValidationReport;
}

/** What the editor sends to create or update a workflow, and the shape of exported files. */
export interface WorkflowDraft {
  name: string;
  description?: string;
  definition: WorkflowDefinition;
}

export interface StepResult {
  order: number;
  nodeId: string;
  type: NodeType;
  label: string;
  status: StepStatus;
  exit?: string;
  summary: string;
  durationMs: number;
}

export interface LogEntry {
  at: string;
  level: LogLevel;
  nodeId?: string;
  message: string;
}

export interface ExecutionResult {
  status: RunStatus;
  startedAt: string;
  durationMs: number;
  outcome?: string;
  error?: string;
  steps: StepResult[];
  nodeStatuses: Record<string, StepStatus>;
  traversedEdgeIds: string[];
  logs: LogEntry[];
}

export interface RunResponse {
  id: number;
  workflowId: number;
  workflowVersion: number;
  input: Record<string, unknown>;
  result: ExecutionResult;
}

/** RFC 9457 problem body returned by the API on errors. */
export interface ProblemDetail {
  title?: string;
  detail?: string;
  status?: number;
  fields?: Record<string, string>;
  validation?: ValidationReport;
}
