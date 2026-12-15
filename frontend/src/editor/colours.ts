import type { NodeType } from '../api/types';

/** Raw hex values of the step colours, for places that can't use Tailwind classes (the minimap). */
export const STEP_COLOURS: Record<NodeType, string> = {
  START: '#1e7f55',
  CONDITION: '#b7791f',
  LOG: '#2f5fa7',
  END: '#b4303a',
};
