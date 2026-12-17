export interface AppEnvironment {
  production: boolean;
  apiUrl: string;
  defaultCurrency: string;
  siteName: string;
  /**
   * Backend base URL.
   * - '' (empty, default for dev): same-origin requests; with `ng serve` the dev proxy
   *   (proxy.conf.js) forwards /api to the local backend. Change proxy target via BACKEND_URL.
   * - 'https://api.example.com': call a deployed backend directly (typical for production).
   */
  // (see apiUrl above)

  /**
   * Stripe publishable key (`pk_test_…` / `pk_live_…`). Leave empty to hide the
   * browser-side card/IBAN form; the backend still creates PaymentIntents.
   */
  stripePublishableKey: string;

  /** Active le back-end de démonstration en mémoire (aucun serveur requis). */
  demoMode: boolean;
  demoEmail: string;
  demoPassword: string;
  demoAdminEmail: string;
  demoAdminPassword: string;
}
