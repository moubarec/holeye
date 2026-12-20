import { tr } from '../i18n/translation.service';
import { signal } from '@angular/core';

export const DEFAULT_AUTO_REFRESH_MS = 30_000;

export interface AutoRefreshController {
  readonly enabled: ReturnType<typeof signal<boolean>>;
  start(): void;
  stop(): void;
  toggle(): void;
  refreshNow(): void;
}

/**
 * Optional polling helper. Polling is always off until "start()"/"toggle()" is
 * called, and the owning component must call "stop()" in "ngOnDestroy".
 */
export function createAutoRefresh(
  onRefresh: () => void,
  intervalMs = DEFAULT_AUTO_REFRESH_MS
): AutoRefreshController {
  let timer: ReturnType<typeof setInterval> | null = null;
  const enabled = signal(false);

  const refreshNow = () => onRefresh();
  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    enabled.set(false);
  };
  const start = () => {
    if (timer !== null) return;
    enabled.set(true);
    timer = setInterval(refreshNow, intervalMs);
  };

  return {
    enabled,
    start,
    stop,
    toggle: () => (enabled() ? stop() : start()),
    refreshNow
  };
}
