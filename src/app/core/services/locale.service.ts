import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { of } from "rxjs";
import { catchError, tap } from "rxjs/operators";
import { Api } from '../../api/api';
import { AuthService } from './auth.service';
import { CurrencyInfo, LocaleInfo } from '../../api/models';
import {
  localeControllerGetSupportedLocales as getLocalesFn
} from '../../api/fn/locale-controller/locale-controller-get-supported-locales';
import {
  localeControllerGetTopCurrencies as getCurrenciesFn
} from '../../api/fn/locale-controller/locale-controller-get-top-currencies';
import { apiErrorMessage } from '../utils/api-error';
import { setLocale } from '../utils/format';
import { browserCurrency, browserLanguage } from '../utils/browser-locale';
import { TranslationService, tr } from '../i18n/translation.service';
import { ToastService } from './toast.service';

const LANGUAGE_KEY = 'holyeye.language';
const CURRENCY_KEY = 'holyeye.currency';

function stored(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Stockage indisponible (navigation privée) : la préférence vaut pour la session seulement.
  }
}

@Injectable({ providedIn: "root" })
export class LocaleService {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly translation = inject(TranslationService);
  private readonly toast = inject(ToastService);

  readonly locales = signal<LocaleInfo[]>([]);
  readonly currencies = signal<CurrencyInfo[]>([]);
  readonly loading = signal(false);

  // Priorité : compte connecté > choix mémorisé dans ce navigateur > langue / région du navigateur.
  readonly language = signal<string>(stored(LANGUAGE_KEY) ?? browserLanguage());
  readonly currency = signal<string>(stored(CURRENCY_KEY) ?? browserCurrency());

  private readonly localesLoaded = signal(false);
  private readonly currenciesLoaded = signal(false);

  readonly currencySymbol = computed(() => {
    const found = this.currencies().find((c) => c.code === this.currency());
    return found?.symbol ?? this.currency();
  });

  constructor() {
    this.initializeFromAuth();
    setLocale(this.language());
    this.translation.setLanguage(this.language());
    effect(() => {
      const user = this.auth.user();
      if (user?.language && user.language !== this.language()) {
        this.language.set(user.language);
        remember(LANGUAGE_KEY, user.language);
        setLocale(user.language);
        this.translation.setLanguage(user.language);
      }
      if (user?.currency && user.currency !== this.currency()) {
        this.currency.set(user.currency);
        remember(CURRENCY_KEY, user.currency);
      }
    });
  }

  private initializeFromAuth(): void {
    const user = this.auth.user();
    if (user?.language) this.language.set(user.language);
    if (user?.currency) this.currency.set(user.currency);
  }

  loadLocales(): void {
    if (this.localesLoaded()) return;
    this.loading.set(true);
    this.api.invoke(getLocalesFn, {}).pipe(
      tap((locales) => {
        this.locales.set(locales ?? []);
        this.localesLoaded.set(true);
        this.loading.set(false);
      }),
      catchError((err) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, tr("Impossible de charger les langues.")));
        return of([]);
      })
    ).subscribe();
  }

  loadCurrencies(): void {
    if (this.currenciesLoaded()) return;
    this.loading.set(true);
    this.api.invoke(getCurrenciesFn, {}).pipe(
      tap((currencies) => {
        this.currencies.set(currencies ?? []);
        // Devise déduite du navigateur mais non proposée par la boutique : retour à l’euro.
        if (currencies?.length && !currencies.some((c) => c.code === this.currency())) {
          this.currency.set(currencies.some((c) => c.code === 'EUR') ? 'EUR' : currencies[0].code ?? 'EUR');
        }
        this.currenciesLoaded.set(true);
        this.loading.set(false);
      }),
      catchError((err) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, tr("Impossible de charger les devises.")));
        return of([]);
      })
    ).subscribe();
  }

  load(): void {
    this.loadLocales();
    this.loadCurrencies();
  }

  setLanguage(language: string): void {
    this.language.set(language);
    remember(LANGUAGE_KEY, language);
    setLocale(language);
    this.translation.setLanguage(language);
    this.persist({ language });
  }

  setCurrency(currency: string): void {
    this.currency.set(currency);
    remember(CURRENCY_KEY, currency);
    this.persist({ currency });
  }

  private persist(patch: { language?: string; currency?: string }): void {
    // Visiteur non connecté : la préférence reste dans ce navigateur, rien à envoyer au serveur.
    if (!this.auth.isAuthenticated()) return;
    this.auth.updateProfile(patch).subscribe({
      next: () => {},
      error: (err: unknown) => {
        this.toast.error(apiErrorMessage(err, tr("Préférence non enregistrée.")));
      }
    });
  }
}
