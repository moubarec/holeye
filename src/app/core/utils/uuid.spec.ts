import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUuid } from './uuid';

describe('randomUuid', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses crypto.randomUUID when available', () => {
    vi.stubGlobal('crypto', { randomUUID: () => '00000000-0000-4000-8000-000000000001' });
    expect(randomUuid()).toBe('00000000-0000-4000-8000-000000000001');
  });

  it('falls back to getRandomValues on insecure origins without randomUUID', () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      bytes.fill(0xab);
      return bytes;
    });
    vi.stubGlobal('crypto', { getRandomValues });
    const id = randomUuid();
    expect(getRandomValues).toHaveBeenCalledOnce();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(id).toBe('abababab-abab-4bab-abab-abababababab');
  });

  it('falls back safely when crypto is unavailable', () => {
    vi.stubGlobal('crypto', undefined);
    const id = randomUuid();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
