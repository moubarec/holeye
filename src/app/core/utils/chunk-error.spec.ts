import { describe, expect, it } from 'vitest';
import { claimChunkReload, isChunkLoadError } from './chunk-error';

describe('chunk load errors', () => {
  it('recognises the browser messages after a deployment', () => {
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module: https://x/chunk-a.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/chunk-a.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError('Loading chunk 12 failed.')).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('allows one automatic reload per minute only', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(claimChunkReload(storage, 1_000_000)).toBe(true);
    expect(claimChunkReload(storage, 1_030_000)).toBe(false);
    expect(claimChunkReload(storage, 1_061_000)).toBe(true);
    expect(claimChunkReload(null)).toBe(false);
  });
});
