import { ErrorHandler, Injectable } from '@angular/core';

import { claimChunkReload, isChunkLoadError } from '../utils/chunk-error';

const BANNER_ID = 'app-runtime-error';
const MAX_MESSAGE_LENGTH = 600;

/**
 * Surfaces uncaught application errors in the page instead of leaving a silent
 * blank/blocked view. The banner is plain DOM so it still works if Angular change
 * detection or a lazy chunk is failing.
 */
export function reportRuntimeError(error: unknown, context = 'runtime'): void {
  let message = formatError(error);
  if (isChunkLoadError(error)) {
    // A new version was deployed: reload once to fetch the new files instead of showing a technical error.
    let storage: Storage | null = null;
    try { storage = typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { storage = null; }
    if (claimChunkReload(storage)) {
      location.reload();
      return;
    }
    message = 'Une nouvelle version du site est disponible. Rechargez la page pour continuer.';
  }
  console.error(`[${context}] Unhandled application error:`, error);
  if (typeof document === 'undefined' || !document.body) return;

  let banner = document.getElementById(BANNER_ID);
  if (!banner) {
    banner = document.createElement('aside');
    banner.id = BANNER_ID;
    banner.setAttribute('role', 'alert');
    banner.setAttribute('aria-live', 'assertive');
    banner.style.cssText = [
      'position:fixed',
      'right:16px',
      'bottom:16px',
      'z-index:2147483647',
      'max-width:min(460px, calc(100vw - 32px))',
      'padding:14px 16px',
      'border:1px solid #fecaca',
      'border-radius:12px',
      'background:#fff',
      'box-shadow:0 16px 40px rgba(15,23,42,.22)',
      'color:#16202a',
      'font:13px/1.45 Inter, system-ui, sans-serif'
    ].join(';');

    const title = document.createElement('p');
    title.textContent = "Une erreur inattendue s'est produite.";
    title.style.cssText = 'margin:0 0 6px;font-weight:700;color:#991b1b;font-size:13px';

    const detail = document.createElement('pre');
    detail.setAttribute('data-app-error-message', '');
    detail.style.cssText = [
      'margin:0 0 10px',
      'max-height:120px',
      'overflow:auto',
      'white-space:pre-wrap',
      'word-break:break-word',
      'font:11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace',
      'color:#7f1d1d',
      'background:#fef2f2',
      'border-radius:8px',
      'padding:8px'
    ].join(';');

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;justify-content:flex-end';

    const reload = document.createElement('button');
    reload.type = 'button';
    reload.textContent = 'Recharger';
    reload.style.cssText =
      'border:0;border-radius:8px;background:#16202a;color:#fff;padding:6px 12px;font-weight:600;cursor:pointer;font-size:12px';
    reload.addEventListener('click', () => location.reload());

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = 'Fermer';
    dismiss.style.cssText =
      'border:1px solid #e2e6ec;border-radius:8px;background:#fff;color:#16202a;padding:6px 12px;font-weight:600;cursor:pointer;font-size:12px';
    dismiss.addEventListener('click', () => banner?.remove());

    actions.append(dismiss, reload);
    banner.append(title, detail, actions);
    document.body.appendChild(banner);
  }

  const detail = banner.querySelector('[data-app-error-message]');
  if (detail) detail.textContent = message;
}

function formatError(error: unknown): string {
  let text: string;
  if (error instanceof Error) {
    text = error.message || error.name;
  } else if (typeof error === 'string') {
    text = error;
  } else {
    try {
      text = JSON.stringify(error);
    } catch {
      text = String(error);
    }
  }
  if (!text) text = 'Erreur inconnue';
  return text.length > MAX_MESSAGE_LENGTH ? `${text.slice(0, MAX_MESSAGE_LENGTH)}…` : text;
}

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    reportRuntimeError(error, 'angular');
  }
}
