import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import { setPhraseTranslations } from './app/core/i18n/translation.service';
import { reportRuntimeError } from './app/core/error/global-error-handler';

// Never let a runtime error or rejected promise die silently in the console.
window.addEventListener('error', (event) => {
  if (event.error) reportRuntimeError(event.error, 'window.error');
});
window.addEventListener('unhandledrejection', (event) => {
  reportRuntimeError(event.reason, 'unhandledrejection');
});

// Load the UI phrase catalog in a separate chunk alongside bootstrap. If the
// chunk fails (network loss, dev server restart), French source phrases remain
// available and the app still renders instead of failing silently.
import('./app/core/i18n/phrase-translations')
  .then(({ PHRASE_TRANSLATIONS }) => setPhraseTranslations(PHRASE_TRANSLATIONS))
  .catch((error) => console.warn('Phrase translations unavailable:', error));

bootstrapApplication(AppComponent, appConfig).catch((error) => {
  console.error('Application bootstrap failed:', error);
  const root = document.querySelector('app-root');
  if (!root) return;
  root.innerHTML = `
    <main style="min-height:100vh;display:grid;place-items:center;padding:24px;font-family:Inter,system-ui,sans-serif;background:#f6f7f9;color:#16202a">
      <div style="max-width:520px;width:100%;background:#fff;border:1px solid #e2e6ec;border-radius:16px;padding:28px;box-shadow:0 12px 32px rgba(15,23,42,.06)">
        <h1 style="margin:0 0 8px;font-size:20px">L'application n'a pas pu démarrer</h1>
        <p style="margin:0 0 16px;color:#5b6675;font-size:14px">Rechargez la page. Si le problème persiste, vérifiez que le serveur backend est accessible.</p>
        <pre data-bootstrap-error style="margin:0 0 18px;padding:12px;border-radius:8px;background:#fef2f2;color:#991b1b;font-size:12px;white-space:pre-wrap;word-break:break-word"></pre>
        <button type="button" onclick="location.reload()" style="border:0;border-radius:8px;background:#16202a;color:#fff;padding:10px 18px;font-weight:600;cursor:pointer">Recharger la page</button>
      </div>
    </main>`;
  const details = root.querySelector('[data-bootstrap-error]');
  if (details) details.textContent = error instanceof Error ? error.message : String(error);
});
