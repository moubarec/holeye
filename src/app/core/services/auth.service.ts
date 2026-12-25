import { fullName } from '../utils/full-name';
import { tr } from '../i18n/translation.service';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, finalize, map, shareReplay, tap, throwError } from "rxjs";
import { Api } from '../../api/api';
import {
  AuthRequest,
  AccountErasureRequest,
  ChangePasswordRequest,
  UserDataExport,
  EmailChangeRequest,
  MfaResetRequest,
  MfaSetupResponse,
  NotificationPreferenceDto,
  NotificationPreferenceUpdateRequest,
  PasswordResetRequest,
  ProfileUpdateRequest,
  RegisterRequest,
  TokenRefreshRequest,
  UserDto,
  VerifyEmailRequest
} from '../../api/models';
import { authControllerLogin as login } from '../../api/fn/auth-controller/auth-controller-login';
import { authControllerVerifyMfa as verifyMfa } from '../../api/fn/auth-controller/auth-controller-verify-mfa';
import { authControllerRefreshToken as refreshToken } from '../../api/fn/auth-controller/auth-controller-refresh-token';
import { authControllerLogout as logout } from '../../api/fn/auth-controller/auth-controller-logout';
import { authControllerRegister as register } from '../../api/fn/auth-controller/auth-controller-register';
import { authControllerRequestEmailVerification as requestEmailVerification } from '../../api/fn/auth-controller/auth-controller-request-email-verification';
import { authControllerRequestPasswordReset as requestPasswordReset } from '../../api/fn/auth-controller/auth-controller-request-password-reset';
import { authControllerResetPassword as resetPassword } from '../../api/fn/auth-controller/auth-controller-reset-password';
import { authControllerConfirmEmail as confirmEmail } from '../../api/fn/auth-controller/auth-controller-confirm-email';
import { authControllerRequestMfaReset as requestMfaReset } from '../../api/fn/auth-controller/auth-controller-request-mfa-reset';
import { authControllerConfirmMfaReset as confirmMfaReset } from '../../api/fn/auth-controller/auth-controller-confirm-mfa-reset';
import { profileControllerGetProfile as getProfile } from '../../api/fn/user-profile/profile-controller-get-profile';
import { profileControllerPatchProfile as patchProfile } from '../../api/fn/user-profile/profile-controller-patch-profile';
import { profileControllerUpdatePassword as updatePassword } from '../../api/fn/user-profile/profile-controller-update-password';
import { profileControllerExportMyData as exportMyData } from '../../api/fn/user-profile/profile-controller-export-my-data';
import { profileControllerEraseMyAccount as eraseMyAccount } from '../../api/fn/user-profile/profile-controller-erase-my-account';
import { profileControllerChangeEmail as changeEmail } from '../../api/fn/user-profile/profile-controller-change-email';
import { profileControllerSetupMfa as setupMfa } from '../../api/fn/user-profile/profile-controller-setup-mfa';
import { profileControllerEnableMfa as enableMfa } from '../../api/fn/user-profile/profile-controller-enable-mfa';
import { profileControllerResetMfa as resetMfa } from '../../api/fn/user-profile/profile-controller-reset-mfa';
import { notificationPreferenceControllerGetPreferences as getNotificationPreferences } from '../../api/fn/user-profile/notification-preference-controller-get-preferences';
import { notificationPreferenceControllerSetPreference as setNotificationPreference } from '../../api/fn/user-profile/notification-preference-controller-set-preference';
import { contextWithoutAuth } from '../auth/auth-context';

const ACCESS_KEY = "holyeye.access-token";
const REFRESH_KEY = "holyeye.refresh-token";
const USER_KEY = "holyeye.user";

type AppRole =
  | 'ROLE_SUPER_ADMIN'
  | 'ROLE_ADMIN'
  | 'ROLE_MODERATOR'
  | 'ROLE_SUPPORT'
  | 'ROLE_BUSINESS';

interface SessionPayload {
  accessToken?: string;
  refreshToken?: string;
  access_token?: string;
  refresh_token?: string;
  token?: string;
  tokenType?: string;
  expiresIn?: number;
  role?: string;
  roleDisplay?: string;
  userId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  language?: string;
  currency?: string;
  authProvider?: string;
  mfaRequired?: boolean;
  mfaToken?: string;
  data?: SessionPayload;
}

export interface LoginOutcome {
  mfaRequired: boolean;
  mfaToken?: string;
}

const ADMIN_ROLES: AppRole[] = ['ROLE_SUPER_ADMIN', 'ROLE_ADMIN'];

@Injectable({ providedIn: "root" })
export class AuthService {
  private readonly api = inject(Api);

  readonly accessToken = signal<string | null>(readStorage(ACCESS_KEY));
  readonly refreshTokenValue = signal<string | null>(readStorage(REFRESH_KEY));
  readonly user = signal<UserDto | null>(readUser());
  readonly loadingProfile = signal(false);

  readonly isAuthenticated = computed(() => Boolean(this.accessToken()));
  readonly role = computed(() => this.user()?.role ?? null);
  readonly isAdmin = computed(() => {
    const role = this.role();
    return role === 'ROLE_ADMIN' || role === 'ROLE_SUPER_ADMIN';
  });
  readonly isBusiness = computed(() => this.role() === 'ROLE_BUSINESS' || this.role() === null);
  readonly displayName = computed(() => {
    const user = this.user();
    if (!user) return tr("Compte pro");
    // Always rebuilt from the two parts: a copy stored in the browser can never override it.
    return fullName(user.firstName, user.lastName) ?? user.name ?? user.email;
  });
  readonly customerGroup = computed(() => this.user()?.customerGroup ?? 'B2B');

  private refreshRequest$?: Observable<string>;

  login(email: string, password: string): Observable<LoginOutcome> {
    const body: AuthRequest = { email, password };
    return this.api
      .invoke(login, { body }, contextWithoutAuth())
      .pipe(map((response) => this.interpretLogin(response)));
  }

  verifyMfaLogin(mfaToken: string, code: string): Observable<LoginOutcome> {
    return this.api
      .invoke(verifyMfa, { body: { mfaToken, code } }, contextWithoutAuth())
      .pipe(map((response) => this.interpretLogin(response)));
  }

  refreshOnce(): Observable<string> {
    const token = this.refreshTokenValue();
    if (!token) return throwError(() => new Error(tr("Aucun jeton de rafraîchissement disponible.")));

    if (!this.refreshRequest$) {
      const body: TokenRefreshRequest = { refreshToken: token };
      this.refreshRequest$ = this.api.invoke(refreshToken, { body }, contextWithoutAuth()).pipe(
        map((response) => {
          const payload = unwrap(response);
          this.applySession(payload);
          const access = this.accessToken();
          if (!access) throw new Error(tr("Réponse de rafraîchissement invalide."));
          return access;
        }),
        finalize(() => {
          this.refreshRequest$ = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }

    return this.refreshRequest$;
  }

  loadProfile(): Observable<UserDto> {
    this.loadingProfile.set(true);
    return this.api.invoke(getProfile, {}).pipe(
      tap({
        next: (profile) => {
          this.setUser(profile);
        },
        finalize: () => this.loadingProfile.set(false)
      })
    );
  }

  register(body: RegisterRequest): Observable<unknown> {
    return this.api.invoke(register, { body }, contextWithoutAuth());
  }

  requestEmailVerification(email: string): Observable<unknown> {
    return this.api.invoke(requestEmailVerification, { email }, contextWithoutAuth());
  }

  confirmEmail(token: string): Observable<unknown> {
    const body: VerifyEmailRequest = { token };
    return this.api.invoke(confirmEmail, { body }, contextWithoutAuth());
  }

  requestPasswordReset(email: string): Observable<unknown> {
    return this.api.invoke(requestPasswordReset, { email }, contextWithoutAuth());
  }

  resetPassword(body: PasswordResetRequest): Observable<unknown> {
    return this.api.invoke(resetPassword, { body }, contextWithoutAuth());
  }

  requestMfaReset(email: string, password: string): Observable<unknown> {
    const body: AuthRequest = { email, password };
    return this.api.invoke(requestMfaReset, { body }, contextWithoutAuth());
  }

  confirmMfaReset(token: string): Observable<unknown> {
    return this.api.invoke(confirmMfaReset, { token }, contextWithoutAuth());
  }

  updateProfile(body: ProfileUpdateRequest): Observable<UserDto> {
    return this.api.invoke(patchProfile, { body }).pipe(tap((user) => this.setUser(user)));
  }

  changePassword(body: ChangePasswordRequest): Observable<unknown> {
    // The back bumps the account's auth version (all other sessions are logged out) and
    // returns a fresh token pair for this session in the response.
    return this.api.invoke(updatePassword, { body }).pipe(tap((response) => this.applySession(unwrap(response))));
  }

  /** GDPR export: every personal data item the back holds about the signed-in customer. */
  exportPersonalData(): Observable<UserDataExport> {
    return this.api.invoke(exportMyData, {});
  }

  /**
   * GDPR erasure. The back anonymizes the account and invalidates every session, so the local
   * session is dropped as soon as the call succeeds (no logout call: the token is already dead).
   */
  eraseAccount(body: AccountErasureRequest): Observable<void> {
    return this.api.invoke(eraseMyAccount, { body }).pipe(
      tap(() => this.clearSession())
    );
  }

  changeEmail(body: EmailChangeRequest): Observable<unknown> {
    return this.api.invoke(changeEmail, { body });
  }

  setupMfa(): Observable<MfaSetupResponse> {
    return this.api.invoke(setupMfa, {});
  }

  enableMfa(code: string): Observable<unknown> {
    return this.api.invoke(enableMfa, { body: { code } });
  }

  resetMfa(currentPassword: string): Observable<unknown> {
    const body: MfaResetRequest = { currentPassword };
    return this.api.invoke(resetMfa, { body });
  }

  getNotificationPreferences(): Observable<NotificationPreferenceDto[]> {
    return this.api.invoke(getNotificationPreferences, {});
  }

  setNotificationPreference(body: NotificationPreferenceUpdateRequest): Observable<NotificationPreferenceDto> {
    return this.api.invoke(setNotificationPreference, { body });
  }

  logout(): Observable<void> {
    const token = this.refreshTokenValue();
    const access = this.accessToken();
    const request$: Observable<unknown> = token
      ? this.api.invoke(logout, {
          Authorization: access ? `${"Bearer"} ${access}` : undefined,
          body: { refreshToken: token }
        })
      : new Observable<void>((subscriber) => {
          subscriber.next();
          subscriber.complete();
        });

    return request$.pipe(
      map(() => undefined),
      finalize(() => this.clearSession())
    );
  }

  clearSession(): void {
    this.accessToken.set(null);
    this.refreshTokenValue.set(null);
    this.user.set(null);
    removeStorage(ACCESS_KEY);
    removeStorage(REFRESH_KEY);
    removeStorage(USER_KEY);
  }

  hasAnyRole(roles: string[] | undefined): boolean {
    if (!roles || roles.length === 0) return true;
    const role = this.role();
    return Boolean(role && roles.includes(role));
  }

  isAdminRole(role: string | undefined): boolean {
    return role === 'ROLE_ADMIN' || role === 'ROLE_SUPER_ADMIN';
  }

  patchUser(partial: Partial<UserDto>): void {
    const current = this.user();
    if (!current) return;
    this.setUser({ ...current, ...partial });
  }

  setUser(user: UserDto): void {
    this.user.set(user);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      /* stockage indisponible */
    }
  }

  private interpretLogin(response: unknown): LoginOutcome {
    const payload = unwrap(response);
    const mfaToken = payload.mfaToken;
    if ((payload.mfaRequired || mfaToken) && !payload.accessToken && !payload.access_token) {
      return { mfaRequired: true, mfaToken };
    }

    this.applySession(payload);
    if (!this.accessToken()) {
      throw new Error(tr("La réponse de connexion ne contient pas de jeton d’accès."));
    }
    return { mfaRequired: false };
  }

  private applySession(payload: SessionPayload): void {
    const access = payload.accessToken ?? payload.access_token ?? payload.token ?? null;
    const refresh = payload.refreshToken ?? payload.refresh_token ?? null;

    if (access) {
      this.accessToken.set(access);
      setStorage(ACCESS_KEY, access);
    }
    if (refresh) {
      this.refreshTokenValue.set(refresh);
      setStorage(REFRESH_KEY, refresh);
    }
    if (payload.email || payload.userId) {
      const user: UserDto = {
        id: payload.userId ?? this.user()?.id ?? '',
        createdAt: this.user()?.createdAt ?? new Date().toISOString(),
        email: payload.email ?? this.user()?.email ?? '',
        firstName: payload.firstName ?? this.user()?.firstName ?? '',
        lastName: payload.lastName ?? this.user()?.lastName ?? '',
        name:
          fullName(payload.firstName ?? this.user()?.firstName, payload.lastName ?? this.user()?.lastName) ??
          payload.name ??
          payload.email ??
          '',
        role: (payload.role as UserDto["role"] | undefined) ?? this.user()?.role ?? 'ROLE_BUSINESS',
        enabled: this.user()?.enabled ?? true,
        language: payload.language ?? this.user()?.language,
        currency: payload.currency ?? this.user()?.currency,
        authProvider: (payload.authProvider as UserDto["authProvider"] | undefined) ?? this.user()?.authProvider
      };
      this.setUser(user);
    }
  }
}

function unwrap(response: unknown): SessionPayload {
  const raw = response as SessionPayload | null;
  if (!raw || typeof raw !== "object") return {};
  return raw.data && typeof raw.data === "object" ? raw.data : raw;
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible */
  }
}

function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* stockage indisponible */
  }
}

function readUser(): UserDto | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserDto;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
