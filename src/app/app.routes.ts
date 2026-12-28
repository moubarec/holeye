import { tr } from './core/i18n/translation.service';
import { Routes } from '@angular/router';
import { adminGuard, backOfficeGuard, moderationGuard, supportGuard } from './core/auth/role.guard';
import { AdminHomeComponent } from './features/admin/admin-home.component';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { B2bShellComponent } from './layout/b2b-shell.component';
import { AdminShellComponent } from './layout/admin-shell.component';

export const routes: Routes = [
  {
    path: "verify-email",
    loadComponent: () =>
      import('./features/auth/verify-email.component').then((module) => module.VerifyEmailComponent)
  },
  {
    path: "auth/verify-email/request",
    loadComponent: () =>
      import('./features/auth/verify-email.component').then((module) => module.VerifyEmailComponent)
  },
  {
    path: "unsubscribe",
    loadComponent: () =>
      import('./features/auth/unsubscribe.component').then((module) => module.UnsubscribeComponent)
  },
  {
    path: "auth",
    pathMatch: "full",
    redirectTo: "auth/login"
  },
  {
    path: "auth/login",
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login.component').then((module) => module.LoginComponent)
  },
  {
    path: "auth/register",
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register.component').then((module) => module.RegisterComponent)
  },
  {
    path: "auth/forgot-password",
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/forgot-password.component').then((module) => module.ForgotPasswordComponent)
  },
  {
    path: "auth/reset-password",
    loadComponent: () =>
      import('./features/auth/reset-password.component').then((module) => module.ResetPasswordComponent)
  },
  {
    path: "auth/mfa-reset",
    loadComponent: () =>
      import('./features/auth/mfa-reset.component').then((module) => module.MfaResetComponent)
  },
  {
    path: "admin",
    component: AdminShellComponent,
    canActivate: [backOfficeGuard],
    children: [
      { path: '', pathMatch: "full", component: AdminHomeComponent },
      {
        path: "pricing",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-pricing/b2b-pricing.component').then(
            (module) => module.B2bPricingComponent
          )
      },
      {
        path: "customers",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-customers/b2b-customers.component').then(
            (module) => module.B2bCustomersComponent
          )
      },
      {
        path: "quotes",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-quotes/b2b-quotes.component').then(
            (module) => module.B2bQuotesComponent
          )
      },
      {
        path: "orders",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-orders/b2b-orders.component').then(
            (module) => module.B2bOrdersComponent
          )
      },
      {
        path: "support",
        canActivate: [supportGuard],
        loadComponent: () =>
          import('./features/admin/b2b-support/b2b-support.component').then(
            (module) => module.B2bSupportComponent
          )
      },
      {
        path: "support-orders",
        canActivate: [supportGuard],
        loadComponent: () =>
          import('./features/admin/b2b-support-orders/b2b-support-orders.component').then(
            (module) => module.B2bSupportOrdersComponent
          )
      },
      {
        path: "users",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-users/b2b-users.component').then(
            (module) => module.B2bUsersComponent
          )
      },
      {
        path: "settings",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-settings/b2b-settings.component').then(
            (module) => module.B2bSettingsComponent
          )
      },
      {
        path: "shipments",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-shipments/b2b-shipments.component').then(
            (module) => module.B2bShipmentsComponent
          )
      },
      {
        path: "finance",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-finance/b2b-finance.component').then(
            (module) => module.B2bFinanceComponent
          )
      },
      {
        path: "inventory",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-inventory/b2b-inventory.component').then(
            (module) => module.B2bInventoryComponent
          )
      },
      {
        path: "taxes",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-taxes/b2b-taxes.component').then(
            (module) => module.B2bTaxesComponent
          )
      },
      {
        path: "catalog",
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/b2b-catalog/b2b-catalog.component').then(
            (module) => module.B2bCatalogComponent
          )
      },
      {
        path: "system",
        canActivate: [moderationGuard],
        loadComponent: () =>
          import('./features/admin/b2b-system/b2b-system.component').then(
            (module) => module.B2bSystemComponent
          )
      }
    ]
  },
  {
    path: '',
    component: B2bShellComponent,
    children: [
      {
        path: '',
        pathMatch: "full",
        loadComponent: () =>
          import('./features/storefront/catalog/catalog.component').then(
            (module) => module.CatalogComponent
          )
      },
      {
        path: "catalog",
        loadComponent: () =>
          import('./features/storefront/catalog/catalog.component').then(
            (module) => module.CatalogComponent
          )
      },
      {
        path: "product/:id",
        loadComponent: () =>
          import('./features/storefront/product-detail/product-detail.component').then(
            (module) => module.ProductDetailComponent
          )
      },
      {
        path: "brand/:slug",
        loadComponent: () =>
          import('./features/storefront/brand-detail/brand-detail.component').then(
            (module) => module.BrandDetailComponent
          )
      },
      {
        path: "p/:slug",
        loadComponent: () =>
          import('./features/storefront/seo-redirect/seo-redirect.component').then(
            (module) => module.SeoRedirectComponent
          )
      },
      {
        path: "quick-order",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/quick-order/quick-order.component').then(
            (module) => module.QuickOrderComponent
          )
      },
      {
        path: "cart",
        loadComponent: () =>
          import('./features/storefront/cart/cart.component').then(
            (module) => module.CartComponent
          )
      },
      {
        path: "checkout",
        pathMatch: "full",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/checkout/checkout.component').then(
            (module) => module.CheckoutComponent
          )
      },
      {
        path: "checkout/session/:sessionId",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/checkout/checkout.component').then(
            (module) => module.CheckoutComponent
          )
      },
      {
        path: "checkout/return",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/checkout/checkout.component').then(
            (module) => module.CheckoutComponent
          )
      },
      {
        path: "checkout/payment-return",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/checkout/checkout.component').then(
            (module) => module.CheckoutComponent
          )
      },
      {
        path: "account/company",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/company-profile/company-profile.component').then(
            (module) => module.CompanyProfileComponent
          )
      },
      {
        path: "account/profile",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/profile-settings/profile-settings.component').then(
            (module) => module.ProfileSettingsComponent
          )
      },
      {
        path: "account/quotes",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/quotes/quotes.component').then(
            (module) => module.QuotesComponent
          )
      },
      {
        path: "account/quotes/:id",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/quotes/quote-detail.component').then(
            (module) => module.QuoteDetailComponent
          )
      },
      {
        path: "account/orders",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/orders/orders.component').then(
            (module) => module.OrdersComponent
          )
      },
      {
        path: "account/orders/:id",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/orders/order-detail.component').then(
            (module) => module.OrderDetailComponent
          )
      },
      {
        path: "legal/:page",
        loadComponent: () =>
          import('./features/legal/legal-page.component').then((module) => module.LegalPageComponent)
      },
      {
        path: "contact",
        loadComponent: () =>
          import('./features/support/contact.component').then((module) => module.ContactComponent)
      },
      {
        path: "account/support",
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/support/support-tickets.component').then((module) => module.SupportTicketsComponent)
      },
      { path: '**', redirectTo: '' }
    ]
  }
];
