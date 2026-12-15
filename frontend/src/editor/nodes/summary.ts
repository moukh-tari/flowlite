import type { NodeType } from '../../api/types';
import { describeCondition } from '../../workflow/operators';
import type { StepData } from '../../workflow/graph';

/** The second line of a step on the canvas: what it is set up to do, or what it still needs. */
export function stepSummary(type: NodeType, data: StepData): { text: string; missing: boolean } {
  const config = data.config;
  switch (type) {
    case 'START': {
      const input = config.input;
      const count = input && typeof input === 'object' && !Array.isArray(input) ? Object.keys(input).length : 0;
      return { text: count === 0 ? 'No test input' : `Test input: ${count} field${count === 1 ? '' : 's'}`, missing: false };
    }
    case 'CONDITION': {
      const sentence = describeCondition(config);
      return sentence ? { text: sentence, missing: false } : { text: 'Choose a field to check', missing: true };
    }
    case 'LOG': {
      const message = typeof config.message === 'string' ? config.message.trim() : '';
      return message ? { text: message, missing: false } : { text: 'Write a message', missing: true };
    }
    case 'END': {
      const outcome = typeof config.outcome === 'string' ? config.outcome.trim() : '';
      return { text: outcome ? `Outcome: ${outcome}` : 'Outcome: step name', missing: false };
    }
  }
}
