import { AppEnvironment } from './app-environment';

export const environment: AppEnvironment = {
  production: true,
  // Le backend de production n'est pas accessible depuis l'environnement de
  // livraison. Le build reste donc démontrable avec le backend en mémoire.
  // Passer demoMode à false (et renseigner apiUrl) pour brancher l'API réelle.
  apiUrl: 'https://tooraan.ddns.net:8888',
  defaultCurrency: 'EUR',
  siteName: 'Holyeye Pro',
  demoMode: true,
  demoEmail: 'contact@atelier-lumiere.fr',
  demoPassword: 'Demo1234!',
  demoAdminEmail: 'admin@holyeye.fr',
  demoAdminPassword: 'Admin1234!'
};
