/** Condition operators. Mirrors ConditionOperator on the backend. */
export interface OperatorInfo {
  id: string;
  label: string;
  needsValue: boolean;
  numeric: boolean;
}

export const OPERATORS: OperatorInfo[] = [
  { id: 'EQUALS', label: 'equals', needsValue: true, numeric: false },
  { id: 'NOT_EQUALS', label: 'does not equal', needsValue: true, numeric: false },
  { id: 'GREATER_THAN', label: 'is greater than', needsValue: true, numeric: true },
  { id: 'GREATER_OR_EQUAL', label: 'is at least', needsValue: true, numeric: true },
  { id: 'LESS_THAN', label: 'is less than', needsValue: true, numeric: true },
  { id: 'LESS_OR_EQUAL', label: 'is at most', needsValue: true, numeric: true },
  { id: 'CONTAINS', label: 'contains', needsValue: true, numeric: false },
  { id: 'IS_EMPTY', label: 'is empty', needsValue: false, numeric: false },
  { id: 'IS_NOT_EMPTY', label: 'is not empty', needsValue: false, numeric: false },
];

export function operatorInfo(id: unknown): OperatorInfo | undefined {
  return OPERATORS.find((operator) => operator.id === id);
}

/** Reads a condition config as a sentence, e.g. "order.total is greater than 1000". */
export function describeCondition(config: Record<string, unknown>): string | null {
  const field = typeof config.field === 'string' ? config.field.trim() : '';
  const operator = operatorInfo(config.operator);
  if (!field || !operator) {
    return null;
  }
  if (!operator.needsValue) {
    return `${field} ${operator.label}`;
  }
  const value = config.value == null ? '' : String(config.value).trim();
  return value ? `${field} ${operator.label} ${value}` : null;
}
