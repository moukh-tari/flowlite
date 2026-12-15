import { Download, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { LogLevel, NodeType, ValidationIssue } from '../api/types';
import { Button, IconButton } from '../components/Button';
import { Field } from '../components/Field';
import { NODE_KINDS } from '../workflow/catalog';
import type { StepNode } from '../workflow/graph';
import { inputPaths } from '../workflow/inputPaths';
import { OPERATORS, operatorInfo } from '../workflow/operators';
import { STEP_TONES, StepIcon } from './nodes/StepIcon';
import type { WorkflowEditor } from './useWorkflowEditor';

interface InspectorProps {
  editor: WorkflowEditor;
  issuesByNode: Map<string, ValidationIssue[]>;
  onExport: () => void;
  onDelete: () => void;
  onClose?: () => void;
}

/** Right-hand sidebar: settings for the selected step, or for the workflow when nothing is selected. */
export function Inspector({ editor, issuesByNode, onExport, onDelete, onClose }: InspectorProps) {
  const step = editor.selected;
  const startNode = editor.nodes.find((node) => node.type === 'START');
  const paths = useMemo(() => inputPaths(startNode?.data.config.input), [startNode?.data.config.input]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-rule px-4">
        <h2 className="text-xs font-bold text-ink">{step ? 'Step settings' : 'Workflow settings'}</h2>
        {onClose && (
          <IconButton label="Close settings" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {step ? (
          <StepSettings
            key={step.id}
            step={step}
            issues={issuesByNode.get(step.id) ?? []}
            paths={paths}
            onChange={(patch) => editor.updateStep(step.id, patch)}
            onRemove={() => editor.removeStep(step.id)}
          />
        ) : (
          <WorkflowSettings editor={editor} onExport={onExport} onDelete={onDelete} />
        )}
      </div>
    </div>
  );
}

function WorkflowSettings({ editor, onExport, onDelete }: Pick<InspectorProps, 'editor' | 'onExport' | 'onDelete'>) {
  const counts = editor.nodes.reduce<Record<string, number>>((acc, node) => {
    acc[node.type ?? ''] = (acc[node.type ?? ''] ?? 0) + 1;
    return acc;
  }, {});
  const nameError = editor.name.trim() ? undefined : 'Give the workflow a name.';

  return (
    <div className="space-y-5 p-4">
      <Field label="Name" error={nameError}>
        {(props) => (
          <input
            {...props}
            className="field-input"
            value={editor.name}
            maxLength={120}
            onChange={(event) => editor.setName(event.target.value)}
          />
        )}
      </Field>
      <Field label="Description" hint="What the workflow is for. Shown to anyone who opens it.">
        {(props) => (
          <textarea
            {...props}
            className="field-input min-h-20 resize-y"
            value={editor.description}
            maxLength={500}
            onChange={(event) => editor.setDescription(event.target.value)}
          />
        )}
      </Field>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule text-2xs">
        {(['START', 'CONDITION', 'LOG', 'END'] as NodeType[]).map((type) => (
          <div key={type} className="flex items-center justify-between bg-paper px-3 py-2">
            <dt className="flex items-center gap-1.5 text-slate">
              <span className={STEP_TONES[type].text}>
                <StepIcon type={type} className="size-3" />
              </span>
              {NODE_KINDS[type].name}
            </dt>
            <dd className="font-bold text-ink tabular-nums">{counts[type] ?? 0}</dd>
          </div>
        ))}
      </dl>

      <p className="text-2xs text-slate">Select a step on the canvas to change its settings.</p>

      <div className="space-y-2 border-t border-rule pt-4">
        <Button className="w-full" icon={<Download className="size-3.5" />} onClick={onExport}>
          Export as JSON
        </Button>
        {!editor.isNew && (
          <Button variant="danger" className="w-full" icon={<Trash2 className="size-3.5" />} onClick={onDelete}>
            Delete workflow
          </Button>
        )}
      </div>
    </div>
  );
}

interface StepSettingsProps {
  step: StepNode;
  issues: ValidationIssue[];
  paths: string[];
  onChange: (patch: Partial<StepNode['data']>) => void;
  onRemove: () => void;
}

function StepSettings({ step, issues, paths, onChange, onRemove }: StepSettingsProps) {
  const type = step.type as NodeType;
  const kind = NODE_KINDS[type];
  const tone = STEP_TONES[type];
  const config = step.data.config;
  const setConfig = (key: string, value: unknown) => onChange({ config: { ...config, [key]: value } });

  return (
    <div className="space-y-5 p-4">
      <div className="flex items-start gap-3">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tone.tint} ${tone.text}`}>
          <StepIcon type={type} className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">{kind.name}</p>
          <p className="text-2xs text-slate">{kind.description}</p>
        </div>
      </div>

      {issues.length > 0 && (
        <ul className="space-y-1.5" aria-label="Problems with this step">
          {issues.map((issue) => (
            <li
              key={issue.code + issue.message}
              className={`rounded-md border px-2.5 py-2 text-2xs ${
                issue.severity === 'ERROR'
                  ? 'border-halt/25 bg-halt-tint text-halt'
                  : 'border-caution/25 bg-caution-tint text-[#7a5112]'
              }`}
            >
              {issue.message}
            </li>
          ))}
        </ul>
      )}

      <Field label="Step name">
        {(props) => (
          <input
            {...props}
            className="field-input"
            value={step.data.label}
            maxLength={80}
            placeholder={kind.defaultLabel}
            onChange={(event) => onChange({ label: event.target.value })}
          />
        )}
      </Field>

      {type === 'START' && <StartSettings input={config.input} onChange={(input) => setConfig('input', input)} />}
      {type === 'CONDITION' && <ConditionSettings config={config} paths={paths} setConfig={setConfig} />}
      {type === 'LOG' && <LogSettings config={config} paths={paths} setConfig={setConfig} />}
      {type === 'END' && (
        <Field label="Outcome" hint="Recorded as the result of the run, like Approved or Escalated.">
          {(props) => (
            <input
              {...props}
              className="field-input"
              value={String(config.outcome ?? '')}
              maxLength={80}
              placeholder={step.data.label || 'Done'}
              onChange={(event) => setConfig('outcome', event.target.value)}
            />
          )}
        </Field>
      )}

      <div className="border-t border-rule pt-4">
        <Button variant="danger" size="sm" icon={<Trash2 className="size-3.5" />} onClick={onRemove}>
          Remove step
        </Button>
      </div>
    </div>
  );
}

function StartSettings({ input, onChange }: { input: unknown; onChange: (input: Record<string, unknown>) => void }) {
  const [text, setText] = useState(() => JSON.stringify(input ?? {}, null, 2));
  const [error, setError] = useState<string>();

  const update = (next: string) => {
    setText(next);
    try {
      const parsed: unknown = JSON.parse(next || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setError('Test input must be a JSON object, wrapped in { }.');
        return;
      }
      setError(undefined);
      onChange(parsed as Record<string, unknown>);
    } catch {
      setError("This isn't valid JSON yet. Check for missing quotes or commas.");
    }
  };

  return (
    <Field
      label="Test input"
      error={error}
      hint="The data each run starts with. Conditions and messages read fields from it."
    >
      {(props) => (
        <textarea
          {...props}
          className="field-input min-h-56 resize-y font-mono text-[0.75rem] leading-5"
          spellCheck={false}
          value={text}
          onChange={(event) => update(event.target.value)}
        />
      )}
    </Field>
  );
}

interface ConfigProps {
  config: Record<string, unknown>;
  paths: string[];
  setConfig: (key: string, value: unknown) => void;
}

function ConditionSettings({ config, paths, setConfig }: ConfigProps) {
  const operator = operatorInfo(config.operator);
  const listId = 'condition-field-suggestions';
  return (
    <>
      <Field label="Field" hint="A path into the test input, like order.total.">
        {(props) => (
          <>
            <input
              {...props}
              className="field-input font-mono text-[0.8125rem]"
              list={listId}
              value={String(config.field ?? '')}
              placeholder="order.total"
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => setConfig('field', event.target.value)}
            />
            <datalist id={listId}>
              {paths.map((path) => (
                <option key={path} value={path} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Comparison">
        {(props) => (
          <select
            {...props}
            className="field-input"
            value={operator?.id ?? ''}
            onChange={(event) => setConfig('operator', event.target.value)}
          >
            {!operator && <option value="">Choose a comparison</option>}
            {OPERATORS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      {(operator?.needsValue ?? true) && (
        <Field label="Value" hint={operator?.numeric ? 'A number.' : 'Text comparisons are case-sensitive.'}>
          {(props) => (
            <input
              {...props}
              className="field-input"
              inputMode={operator?.numeric ? 'decimal' : 'text'}
              value={String(config.value ?? '')}
              onChange={(event) => setConfig('value', event.target.value)}
            />
          )}
        </Field>
      )}
      <p className="rounded-md bg-panel px-2.5 py-2 text-2xs text-slate ring-1 ring-rule">
        Runs that match continue through <strong className="text-go">Yes</strong>. Everything else goes through{' '}
        <strong className="text-halt">No</strong>.
      </p>
    </>
  );
}

const LEVELS: { id: LogLevel; label: string }[] = [
  { id: 'INFO', label: 'Info' },
  { id: 'WARN', label: 'Warning' },
  { id: 'ERROR', label: 'Error' },
];

function LogSettings({ config, paths, setConfig }: ConfigProps) {
  const level = (config.level as LogLevel) ?? 'INFO';
  const message = String(config.message ?? '');
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-ink-soft">Level</legend>
        <div className="grid grid-cols-3 rounded-md border border-rule bg-panel p-0.5">
          {LEVELS.map((option) => (
            <label
              key={option.id}
              className={`cursor-pointer rounded px-2 py-1 text-center text-xs font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-route ${
                level === option.id ? 'bg-paper text-ink shadow-sm ring-1 ring-rule' : 'text-slate hover:text-ink'
              }`}
            >
              <input
                type="radio"
                name="log-level"
                className="sr-only"
                value={option.id}
                checked={level === option.id}
                onChange={() => setConfig('level', option.id)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Message" hint="Put a field path in double braces to include its value.">
        {(props) => (
          <textarea
            {...props}
            className="field-input min-h-24 resize-y"
            value={message}
            maxLength={500}
            placeholder="Order {{order.id}} needs approval"
            onChange={(event) => setConfig('message', event.target.value)}
          />
        )}
      </Field>
      {paths.length > 0 && (
        <div>
          <p className="mb-1.5 text-2xs text-slate">Insert a field</p>
          <div className="flex flex-wrap gap-1">
            {paths.slice(0, 12).map((path) => (
              <button
                key={path}
                type="button"
                className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-[0.6875rem] text-ink-soft hover:border-route hover:text-route"
                onClick={() => setConfig('message', `${message}{{${path}}}`)}
              >
                {path}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
