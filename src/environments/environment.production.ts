import { AppEnvironment } from './app-environment';

export const environment: AppEnvironment = {
  production: true,
  // Production backend base URL. Change this for deployment (or replace via fileReplacements).
  apiUrl: 'https://tooraan.ddns.net:8888',
  defaultCurrency: 'EUR',
  siteName: 'Holyeye Pro',
  demoMode: false,
  demoEmail: 'contact@atelier-lumiere.fr',
  demoPassword: 'Demo1234!',
  demoAdminEmail: 'admin@holyeye.fr',
  demoAdminPassword: 'Admin1234!'
};
