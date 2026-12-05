import { AppEnvironment } from './app-environment';

export type { AppEnvironment };

export const environment: AppEnvironment = {
  production: false,
  apiUrl: '',
  defaultCurrency: 'EUR',
  siteName: 'Holyeye Pro',
  demoMode: true,
  demoEmail: 'contact@atelier-lumiere.fr',
  demoPassword: 'Demo1234!',
  demoAdminEmail: 'admin@holyeye.fr',
  demoAdminPassword: 'Admin1234!'
};
