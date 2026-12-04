import { afterEach, describe, expect, it, vi } from 'vitest';
import { setup } from './harness';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('responds to /api/health without a session', async () => {
    const res = await setup().call('GET', '/api/health');
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ ok: true });
  });

  it('requires a session before revealing whether a route exists', async () => {
    const res = await setup().call('GET', '/api/nope');
    expect(res.status).toBe(401);
    expect(res.json).toEqual({ error: 'unauthorized' });
  });
});
