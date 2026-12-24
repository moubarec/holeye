import { afterEach, describe, expect, it, vi } from 'vitest';
import { GlobalErrorHandler, reportRuntimeError } from './global-error-handler';

describe('GlobalErrorHandler', () => {
  afterEach(() => {
    document.getElementById('app-runtime-error')?.remove();
    vi.restoreAllMocks();
  });

  it('shows a dismissible banner with the error message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    new GlobalErrorHandler().handleError(new Error('chunk load failed'));

    const banner = document.getElementById('app-runtime-error');
    expect(banner).toBeTruthy();
    expect(banner?.textContent).toContain('chunk load failed');
  });

  it('reuses a single banner and renders hostile messages as text', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    reportRuntimeError('<img src=x onerror=alert(1)>', 'test');
    reportRuntimeError('second failure', 'test');

    expect(document.querySelectorAll('#app-runtime-error')).toHaveLength(1);
    const detail = document.querySelector('#app-runtime-error [data-app-error-message]');
    expect(detail?.textContent).toBe('second failure');
    expect(document.querySelector('#app-runtime-error img')).toBeNull();
  });

  it('removes the banner when dismissing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    reportRuntimeError(new Error('temporary'), 'test');
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('#app-runtime-error button'));
    const dismiss = buttons.find((button) => button.textContent === 'Fermer');
    dismiss?.click();
    expect(document.getElementById('app-runtime-error')).toBeNull();
  });
});
