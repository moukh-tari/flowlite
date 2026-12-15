import { describe, expect, it } from 'vitest';
import { stepSummary } from '../editor/nodes/summary';
import { parseHash, routeHash } from '../hooks/useHashRoute';
import { formatDuration, formatRelative } from './format';
import { inputPaths } from './inputPaths';
import { describeCondition } from './operators';

describe('describeCondition', () => {
  it('reads a condition as a sentence', () => {
    expect(describeCondition({ field: 'order.total', operator: 'GREATER_THAN', value: '1000' })).toBe(
      'order.total is greater than 1000',
    );
    expect(describeCondition({ field: 'note', operator: 'IS_EMPTY' })).toBe('note is empty');
  });

  it('returns null while the condition is incomplete', () => {
    expect(describeCondition({ field: '', operator: 'EQUALS', value: 'x' })).toBeNull();
    expect(describeCondition({ field: 'a', operator: 'EQUALS', value: ' ' })).toBeNull();
    expect(describeCondition({ field: 'a', operator: 'NOPE', value: 'x' })).toBeNull();
  });
});

describe('stepSummary', () => {
  it('describes each step type', () => {
    expect(stepSummary('START', { label: '', config: { input: { a: 1, b: 2 } } })).toEqual({ text: 'Test input: 2 fields', missing: false });
    expect(stepSummary('LOG', { label: '', config: { message: 'Hi' } })).toEqual({ text: 'Hi', missing: false });
    expect(stepSummary('END', { label: '', config: { outcome: 'Approved' } })).toEqual({ text: 'Outcome: Approved', missing: false });
  });

  it('flags missing settings', () => {
    expect(stepSummary('CONDITION', { label: '', config: { operator: 'EQUALS' } }).missing).toBe(true);
    expect(stepSummary('LOG', { label: '', config: { message: '  ' } })).toEqual({ text: 'Write a message', missing: true });
  });
});

describe('inputPaths', () => {
  it('lists leaf paths of nested objects', () => {
    expect(inputPaths({ order: { id: 'A', customer: { tier: 'gold' } }, tags: ['x'] })).toEqual([
      'order.id',
      'order.customer.tier',
      'tags',
    ]);
  });

  it('handles anything that is not an object', () => {
    expect(inputPaths(undefined)).toEqual([]);
    expect(inputPaths([1, 2])).toEqual([]);
  });
});

describe('routes', () => {
  it('parses and builds hashes', () => {
    expect(parseHash('#/workflows/12')).toEqual({ kind: 'workflow', id: 12 });
    expect(parseHash('#/new')).toEqual({ kind: 'new' });
    expect(parseHash('#/workflows/abc')).toEqual({ kind: 'none' });
    expect(routeHash({ kind: 'workflow', id: 3 })).toBe('#/workflows/3');
  });
});

describe('formatting', () => {
  it('formats durations', () => {
    expect(formatDuration(0.4)).toBe('<1 ms');
    expect(formatDuration(12.6)).toBe('13 ms');
    expect(formatDuration(2400)).toBe('2.4 s');
  });

  it('formats recent times relatively', () => {
    const now = new Date('2026-03-02T10:00:00Z');
    expect(formatRelative('2026-03-02T09:59:40Z', now)).toBe('just now');
    expect(formatRelative('2026-03-02T09:55:00Z', now)).toBe('5 min ago');
    expect(formatRelative('2026-03-02T07:00:00Z', now)).toBe('3 h ago');
  });
});
