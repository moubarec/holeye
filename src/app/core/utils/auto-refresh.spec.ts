import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAutoRefresh, DEFAULT_AUTO_REFRESH_MS } from './auto-refresh';

describe('createAutoRefresh', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is disabled until explicitly started', () => {
    const onRefresh = vi.fn();
    const controller = createAutoRefresh(onRefresh);

    expect(controller.enabled()).toBe(false);
    vi.advanceTimersByTime(DEFAULT_AUTO_REFRESH_MS * 2);

    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('polls while enabled and stops without firing again', () => {
    const onRefresh = vi.fn();
    const controller = createAutoRefresh(onRefresh, 1_000);

    controller.toggle();
    expect(controller.enabled()).toBe(true);
    vi.advanceTimersByTime(2_000);
    expect(onRefresh).toHaveBeenCalledTimes(2);

    controller.toggle();
    expect(controller.enabled()).toBe(false);
    vi.advanceTimersByTime(2_000);
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  it('supports immediate refresh and cleanup', () => {
    const onRefresh = vi.fn();
    const controller = createAutoRefresh(onRefresh, 1_000);

    controller.start();
    controller.refreshNow();
    expect(onRefresh).toHaveBeenCalledTimes(1);

    controller.stop();
    controller.stop();
    vi.advanceTimersByTime(1_000);

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
