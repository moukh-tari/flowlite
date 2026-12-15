import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import { memo } from 'react';
import type { TrackEdge } from '../../workflow/graph';
import { useCanvasOverlay } from '../overlay';

/** A connection drawn as track. Lit while a run passes along it, faded when the run went elsewhere. */
function TrackEdgeViewInner(props: EdgeProps<TrackEdge>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, selected, markerEnd } = props;
  const { trace, issuesByEdge, removeEdge } = useCanvasOverlay();
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 14,
    offset: 22,
  });

  const lit = trace?.edges.has(id) ?? false;
  const passedBy = trace?.complete === true && !lit;
  const broken = (issuesByEdge.get(id)?.length ?? 0) > 0;

  const stroke = lit
    ? 'var(--color-go)'
    : selected
      ? 'var(--color-route)'
      : broken
        ? 'var(--color-halt)'
        : 'var(--color-slate)';

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        className={`track-path ${lit ? 'track-lit' : ''}`}
        style={{
          stroke,
          strokeWidth: lit ? 3 : selected ? 2.5 : 1.75,
          strokeDasharray: broken && !lit ? '5 4' : undefined,
          opacity: passedBy ? 0.3 : 1,
        }}
        interactionWidth={18}
      />
      {selected && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className="nodrag nopan pointer-events-auto absolute flex size-6 items-center justify-center rounded-full border border-rule bg-paper text-slate shadow-sm hover:border-halt hover:text-halt"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            onClick={() => removeEdge(id)}
            aria-label="Remove connection"
            title="Remove connection"
          >
            <X className="size-3.5" />
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const TrackEdgeView = memo(TrackEdgeViewInner);

export const edgeTypes = { track: TrackEdgeView };
