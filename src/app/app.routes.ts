import { Routes } from '@angular/router';
import { adminGuard } from './core/auth/role.guard';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { B2bShellComponent } from './layout/b2b-shell.component';
import { AdminShellComponent } from './layout/admin-shell.component';

export const routes: Routes = [
  {
    path: 'verify-email',
    loadComponent: () =>
      import('./features/auth/verify-email.component').then((module) => module.VerifyEmailComponent)
  },
  {
    path: 'unsubscribe',
    loadComponent: () =>
      import('./features/auth/unsubscribe.component').then((module) => module.UnsubscribeComponent)
  },
  {
    path: 'auth',
    pathMatch: 'full',
    redirectTo: 'auth/login'
  },
  {
    path: 'auth/login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login.component').then((module) => module.LoginComponent)
  },
  {
    path: 'admin',
    component: AdminShellComponent,
    canActivate: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'pricing' },
      {
        path: 'pricing',
        loadComponent: () =>
          import('./features/admin/b2b-pricing/b2b-pricing.component').then(
            (module) => module.B2bPricingComponent
          )
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./features/admin/b2b-customers/b2b-customers.component').then(
            (module) => module.B2bCustomersComponent
          )
      },
      {
        path: 'quotes',
        loadComponent: () =>
          import('./features/admin/b2b-quotes/b2b-quotes.component').then(
            (module) => module.B2bQuotesComponent
          )
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/admin/b2b-orders/b2b-orders.component').then(
            (module) => module.B2bOrdersComponent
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
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/storefront/catalog/catalog.component').then(
            (module) => module.CatalogComponent
          )
      },
      {
        path: 'catalog',
        loadComponent: () =>
          import('./features/storefront/catalog/catalog.component').then(
            (module) => module.CatalogComponent
          )
      },
      {
        path: 'product/:id',
        loadComponent: () =>
          import('./features/storefront/product-detail/product-detail.component').then(
            (module) => module.ProductDetailComponent
          )
      },
      {
        path: 'quick-order',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/quick-order/quick-order.component').then(
            (module) => module.QuickOrderComponent
          )
      },
      {
        path: 'cart',
        loadComponent: () =>
          import('./features/storefront/cart/cart.component').then(
            (module) => module.CartComponent
          )
      },
      {
        path: 'checkout',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/storefront/checkout/checkout.component').then(
            (module) => module.CheckoutComponent
          )
      },
      {
        path: 'account/company',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/company-profile/company-profile.component').then(
            (module) => module.CompanyProfileComponent
          )
      },
      {
        path: 'account/quotes',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/quotes/quotes.component').then(
            (module) => module.QuotesComponent
          )
      },
      {
        path: 'account/orders',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/account/orders/orders.component').then(
            (module) => module.OrdersComponent
          )
      },
      { path: '**', redirectTo: '' }
    ]
  }
];
