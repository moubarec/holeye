/**
 * After a new deployment, the old script files (chunks) no longer exist on the server. A browser tab that
 * still runs the old version fails to load them: "error loading dynamically imported module". The fix is
 * a reload, which fetches the new index.html and the new chunk names.
 */
const CHUNK_ERROR = /dynamically imported module|importing a module script failed|ChunkLoadError|loading chunk [\w-]+ failed|Loading module .* failed/i;
const RELOAD_KEY = 'holeye.chunk-reload-at';
const RELOAD_WINDOW_MS = 60_000;

export function isChunkLoadError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : typeof error === 'string' ? error : '';
  return CHUNK_ERROR.test(text);
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * True once per minute: the caller may reload the page. A second chunk error within the minute means the
 * reload did not help (for example the server is down), so the caller must not loop.
 */
export function claimChunkReload(storage: StorageLike | null, now = Date.now()): boolean {
  if (!storage) return false;
  try {
    const last = Number(storage.getItem(RELOAD_KEY) ?? 0);
    if (last && now - last < RELOAD_WINDOW_MS) return false;
    storage.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
