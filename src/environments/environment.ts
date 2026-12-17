import { AppEnvironment } from './app-environment';

export type { AppEnvironment };

export const environment: AppEnvironment = {
  production: false,
  // Base URL for the backend API.
  // - '' (empty) uses same-origin + Angular dev proxy (proxy.conf.js) -> local backend by default.
  // - Set to e.g. 'https://api.example.com' to target a deployed backend directly.
  // You can also override at dev time with BACKEND_URL env var in proxy.conf.js.
  apiUrl: '',
  defaultCurrency: 'EUR',
  siteName: 'Holyeye Pro',
  // Set to a pk_test_… key to enable the browser-side Stripe card/IBAN confirmation.
  stripePublishableKey: 'pk_test_PKlAw0MJmeF0w1CCi7dMCep400W3grdByk',
  // Set false to use the real (local) backend; true uses the in-memory demo backend.
  demoMode: false,
  demoEmail: 'contact@atelier-lumiere.fr',
  demoPassword: 'Demo1234!',
  demoAdminEmail: 'admin@holyeye.fr',
  demoAdminPassword: 'Admin1234!'
};
