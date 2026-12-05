export interface AppEnvironment {
  production: boolean;
  apiUrl: string;
  defaultCurrency: string;
  siteName: string;
  /** Active le back-end de démonstration en mémoire (aucun serveur requis). */
  demoMode: boolean;
  demoEmail: string;
  demoPassword: string;
  demoAdminEmail: string;
  demoAdminPassword: string;
}
