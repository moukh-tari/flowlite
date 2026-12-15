import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, errorMessage, request } from './client';

function respond(status: number, body?: unknown) {
  return vi.fn().mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));
}

describe('request', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns parsed JSON and sends JSON bodies', async () => {
    const fetchMock = respond(200, { ok: 1 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(request('/api/x', { method: 'POST', body: '{}' })).resolves.toEqual({ ok: 1 });
    expect(fetchMock.mock.calls[0]![1].headers['Content-Type']).toBe('application/json');
  });

  it('returns undefined for 204', async () => {
    vi.stubGlobal('fetch', respond(204));
    await expect(request('/api/x')).resolves.toBeUndefined();
  });

  it('turns problem responses into ApiError with the detail as message', async () => {
    vi.stubGlobal('fetch', respond(422, { title: 'Workflow is incomplete', detail: 'Fix 2 problems', validation: { valid: false } }));

    const error = await request('/api/x').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).message).toBe('Fix 2 problems');
    expect((error as ApiError).problem.validation).toEqual({ valid: false });
  });

  it('explains network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = await request('/api/x').catch((caught: unknown) => caught);

    expect(errorMessage(error)).toMatch(/Can't reach the FlowLite server/);
  });

  it('falls back to a generic message', () => {
    expect(errorMessage('weird')).toBe('Something went wrong. Try again.');
  });
});
