import type { NodeConfig, NodeType } from '../api/types';

export interface NodeKind {
  type: NodeType;
  name: string;
  /** One line shown in the palette. */
  description: string;
  defaultLabel: string;
  defaultConfig: () => NodeConfig;
  /** Exit handle ids. Mirrors the backend handlers. */
  exits: readonly string[];
  /** Whether other steps can connect into this one. */
  hasEntry: boolean;
}

export const NODE_KINDS: Record<NodeType, NodeKind> = {
  START: {
    type: 'START',
    name: 'Start',
    description: 'Where every run begins, with the data it runs on.',
    defaultLabel: 'Start',
    defaultConfig: () => ({ input: {} }),
    exits: [''],
    hasEntry: false,
  },
  CONDITION: {
    type: 'CONDITION',
    name: 'Condition',
    description: 'Checks a field and goes one way for Yes, another for No.',
    defaultLabel: 'Check a field',
    defaultConfig: () => ({ field: '', operator: 'EQUALS', value: '' }),
    exits: ['true', 'false'],
    hasEntry: true,
  },
  LOG: {
    type: 'LOG',
    name: 'Log message',
    description: 'Writes a message to the run log. Use {{field}} for values.',
    defaultLabel: 'Log a message',
    defaultConfig: () => ({ level: 'INFO', message: '' }),
    exits: [''],
    hasEntry: true,
  },
  END: {
    type: 'END',
    name: 'End',
    description: 'Finishes the run and records its outcome.',
    defaultLabel: 'End',
    defaultConfig: () => ({ outcome: '' }),
    exits: [],
    hasEntry: true,
  },
};

export const PALETTE_ORDER: NodeType[] = ['START', 'CONDITION', 'LOG', 'END'];

export function exitLabel(exit: string): string {
  if (exit === 'true') return 'Yes';
  if (exit === 'false') return 'No';
  return 'Next';
}
