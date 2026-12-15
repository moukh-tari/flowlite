import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { NodeType } from '../../api/types';
import { NODE_KINDS, exitLabel } from '../../workflow/catalog';
import type { StepNode } from '../../workflow/graph';
import { useCanvasOverlay } from '../overlay';
import { STEP_TONES, StepIcon } from './StepIcon';
import { stepSummary } from './summary';

/**
 * One step on the canvas. Shape follows role: Start is a pill where the line
 * begins, End a pill with a double rule like a buffer stop, Condition a square
 * switch with two exits, and Log a plain card.
 */
function StepNodeViewInner({ id, type, data, selected }: NodeProps<StepNode>) {
  const nodeType = type as NodeType;
  const kind = NODE_KINDS[nodeType];
  const tone = STEP_TONES[nodeType];
  const { issuesByNode, trace } = useCanvasOverlay();
  const issues = issuesByNode.get(id) ?? [];
  const errors = issues.filter((issue) => issue.severity === 'ERROR');
  const mark = trace?.nodes[id];
  const summary = stepSummary(nodeType, data);

  const shape =
    nodeType === 'START' || nodeType === 'END'
      ? 'rounded-full px-5'
      : nodeType === 'CONDITION'
        ? 'rounded-[3px] px-3.5'
        : 'rounded-lg px-3.5';

  const ring = selected
    ? 'border-route ring-3 ring-route/20'
    : mark?.status === 'FAILED'
      ? 'border-halt ring-3 ring-halt/15'
      : mark?.status === 'SUCCEEDED'
        ? 'border-go'
        : errors.length > 0
          ? 'border-halt/60 border-dashed'
          : 'border-ink/15';

  const dim = mark?.status === 'SKIPPED' ? 'opacity-45 saturate-50' : '';
  const statusText = mark ? `, ${mark.status.toLowerCase()}${mark.order ? `, step ${mark.order} of the run` : ''}` : '';
  const issueText = errors.length > 0 ? `, ${errors.length} problem${errors.length === 1 ? '' : 's'}` : '';

  return (
    <div
      className={`group relative w-56 border-2 bg-paper py-2.5 shadow-[0_1px_0_rgb(24_36_47/0.06),0_6px_16px_-10px_rgb(24_36_47/0.35)] transition-[opacity,border-color,box-shadow] duration-200 ${shape} ${ring} ${dim}`}
      aria-label={`${kind.name} step: ${data.label || kind.name}${statusText}${issueText}`}
      data-testid={`step-${id}`}
      data-status={mark?.status}
    >
      {nodeType === 'END' && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-[3px] rounded-full border border-halt/35" />
      )}

      {mark?.order != null && (
        <span
          className={`absolute -top-3 -left-2 flex size-6 animate-fade-in items-center justify-center rounded-full text-2xs font-bold text-white tabular-nums ring-2 ring-board ${
            mark.status === 'FAILED' ? 'bg-halt' : 'bg-go'
          }`}
          aria-hidden="true"
        >
          {mark.order}
        </span>
      )}

      {errors.length > 0 && !mark && (
        <span
          className="absolute -top-2.5 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-halt px-1 text-2xs font-bold text-white ring-2 ring-board"
          title={errors.map((issue) => issue.message).join('\n')}
          aria-hidden="true"
        >
          {errors.length}
        </span>
      )}

      <div className={`flex items-center gap-2 ${kind.exits.length === 2 ? 'pr-7' : ''}`}>
        <span className={`flex size-5 shrink-0 items-center justify-center rounded ${tone.tint} ${tone.text}`}>
          <StepIcon type={nodeType} className="size-3" />
        </span>
        <span className="truncate text-sm font-bold text-ink">{data.label || kind.name}</span>
      </div>
      <p
        className={`mt-1 truncate pl-7 text-xs ${kind.exits.length === 2 ? 'pr-7' : ''} ${summary.missing ? 'text-halt' : 'text-slate'} ${
          nodeType === 'CONDITION' && !summary.missing ? 'font-mono text-[0.75rem]' : ''
        }`}
        title={summary.text}
      >
        {summary.text}
      </p>

      {kind.hasEntry && <Handle type="target" position={Position.Left} className="!-left-[7px]" />}

      {kind.exits.length === 1 && <Handle type="source" position={Position.Right} id={undefined} className="!-right-[7px]" />}

      {kind.exits.length === 2 &&
        kind.exits.map((exit, index) => (
          <div key={exit} className="absolute right-0" style={{ top: index === 0 ? '30%' : '70%' }}>
            <span
              className={`pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[0.625rem] font-bold ${
                exit === 'true' ? 'text-go' : 'text-halt'
              }`}
            >
              {exitLabel(exit)}
            </span>
            <Handle
              type="source"
              position={Position.Right}
              id={exit}
              className={`!-right-[7px] ${exit === 'true' ? '!border-go' : '!border-halt'}`}
              aria-label={`${exitLabel(exit)} exit`}
            />
          </div>
        ))}
    </div>
  );
}

export const StepNodeView = memo(StepNodeViewInner);

export const nodeTypes = {
  START: StepNodeView,
  CONDITION: StepNodeView,
  LOG: StepNodeView,
  END: StepNodeView,
};
