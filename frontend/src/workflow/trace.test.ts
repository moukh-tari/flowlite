import { describe, expect, it } from 'vitest';
import { failedResult, succeededResult } from '../test/fixtures';
import { traceAt } from './trace';

describe('traceAt', () => {
  it('shows nothing before the first step is revealed', () => {
    expect(traceAt(succeededResult, 0)).toEqual({ nodes: {}, edges: new Set(), complete: false });
  });

  it('reveals steps in order and lights the edges between them', () => {
    const view = traceAt(succeededResult, 2);

    expect(view.nodes).toEqual({
      start: { status: 'SUCCEEDED', order: 1 },
      check: { status: 'SUCCEEDED', order: 2 },
    });
    expect([...view.edges]).toEqual(['e1']);
    expect(view.complete).toBe(false);
  });

  it('marks steps off the route as skipped once complete', () => {
    const view = traceAt(succeededResult, 4);

    expect(view.complete).toBe(true);
    expect(view.nodes.approved).toEqual({ status: 'SKIPPED' });
    expect(view.nodes.review).toEqual({ status: 'SUCCEEDED', order: 4 });
    expect([...view.edges]).toEqual(['e1', 'e2', 'e3']);
  });

  it('shows where a failed run stopped', () => {
    const view = traceAt(failedResult, 99);

    expect(view.nodes.check).toEqual({ status: 'FAILED', order: 2 });
    expect(view.nodes.warn).toEqual({ status: 'SKIPPED' });
    expect([...view.edges]).toEqual(['e1']);
  });
});
