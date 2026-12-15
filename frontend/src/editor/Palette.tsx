import type { DragEvent } from 'react';
import type { NodeType } from '../api/types';
import { NODE_KINDS, PALETTE_ORDER } from '../workflow/catalog';
import { STEP_TONES, StepIcon } from './nodes/StepIcon';

export const DND_TYPE = 'application/x-flowlite-step';

/** Steps to drag onto the canvas, or click to drop in the middle of the view. */
export function Palette({ onAdd }: { onAdd: (type: NodeType) => void }) {
  const onDragStart = (event: DragEvent, type: NodeType) => {
    event.dataTransfer.setData(DND_TYPE, type);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <section aria-labelledby="palette-title" className="border-t border-rule px-3 pt-3 pb-4">
      <h2 id="palette-title" className="px-1 text-xs font-bold text-ink">
        Add a step
      </h2>
      <p className="mt-0.5 mb-2.5 px-1 text-2xs text-slate">Drag onto the canvas, or click to add.</p>
      <ul className="space-y-1.5">
        {PALETTE_ORDER.map((type) => {
          const kind = NODE_KINDS[type];
          const tone = STEP_TONES[type];
          return (
            <li key={type}>
              <button
                type="button"
                draggable
                onDragStart={(event) => onDragStart(event, type)}
                onClick={() => onAdd(type)}
                className="group flex w-full cursor-grab items-start gap-2.5 rounded-lg border border-rule bg-paper p-2 text-left transition-colors hover:border-mist active:cursor-grabbing"
                aria-label={`Add ${kind.name} step`}
              >
                <span className={`mt-px flex size-6 shrink-0 items-center justify-center rounded-md ${tone.tint} ${tone.text}`}>
                  <StepIcon type={type} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-ink">{kind.name}</span>
                  <span className="block text-2xs text-slate">{kind.description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
