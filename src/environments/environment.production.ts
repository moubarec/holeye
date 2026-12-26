import { AppEnvironment } from './app-environment';

export const environment: AppEnvironment = {
  production: true,
  // Production backend base URL. Change this for deployment (or replace via fileReplacements).
  apiUrl: 'https://tooraan.ddns.net',
  defaultCurrency: 'EUR',
  siteName: 'Holyeye Pro',
  // Must belong to the same Stripe account as the backend secret key.
  // Test key matching the default backend test secret; replace with a pk_live_… key
  // when the backend is configured with a live Stripe secret key.
  stripePublishableKey: 'pk_test_PKlAw0MJmeF0w1CCi7dMCep400W3grdByk',
  demoMode: false,
  demoEmail: 'contact@atelier-lumiere.fr',
  demoPassword: 'Demo1234!',
  demoAdminEmail: 'admin@holyeye.fr',
  demoAdminPassword: 'Admin1234!'
};
