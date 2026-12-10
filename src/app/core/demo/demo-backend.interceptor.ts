import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import {
  AdminQuoteCreateRequest,
  AdminQuoteUpdateItemsRequest,
  B2BCompanyProfileDto,
  BrandDto,
  CartDto,
  CartItemDto,
  CategoryDto,
  CheckoutPricingPreviewDto,
  CheckoutSessionView,
  CreateCheckoutSessionRequest,
  CustomerGroupPriceDto,
  NegotiatedPriceDto,
  OrderDto,
  PagedModelOrderDto,
  PagedModelQuoteDto,
  PagedModelUserDto,
  PickupRelayDto,
  ProductDocumentDto,
  ProductDto,
  ProductSearchFacets,
  QuoteDto,
  QuoteItemDto,
  ReorderResult,
  ShipmentTrackingDto,
  SiteSettingsDto,
  UserAddressDto,
  UserDto
} from '../../api/models';
import {
  demoEffectivePrice,
  demoState,
  findProduct,
  findVariant,
  productLabel,
  recalculateCart
} from './demo-data';

type DemoCheckoutSession = CheckoutSessionView & { customerPoNumber?: string };

/** Demo payloads intentionally omit fields that the real backend always fills. */
function demoResponse<T>(value: unknown): T {
  return value as unknown as T;
}

let checkoutSession: DemoCheckoutSession | null = null;

/** Per-user company/KYB state so admin actions survive list reloads in demo mode. */
const demoCompanyProfiles = new Map<string, B2BCompanyProfileDto>();

function companyFor(userId: string): B2BCompanyProfileDto {
  const existing = demoCompanyProfiles.get(userId);
  if (existing) return existing;
  const user = demoState.users.find((item) => item.id === userId);
  const profile: B2BCompanyProfileDto = {
    ...demoState.company,
    id: `company-${userId}`,
    userId,
    companyName: userId === demoState.company.userId ? demoState.company.companyName : user?.companyName ?? user?.name ?? demoState.company.companyName
  };
  demoCompanyProfiles.set(userId, profile);
  return profile;
}

const SITE_SETTINGS: SiteSettingsDto = {
  id: 'settings-1',
  siteName: 'Holyeye Pro',
  legalName: 'Holyeye SAS',
  tagline: 'Apprêts 316L & fournitures professionnelles',
  logoUrl: '',
  faviconUrl: '/favicon.svg',
  updatedAt: '2026-01-01T00:00:00Z'
};

function currentUser(request: { headers: { get(name: string): string | null } }): UserDto {
  const auth = request.headers.get('Authorization') ?? '';
  const admin = auth.toLowerCase().includes('admin');
  return (
    demoState.users.find((user) => user.id === (admin ? 'u-admin-001' : 'u-b2b-001')) ??
    demoState.users[0]
  );
}

function ok<T>(body: T): HttpResponse<T> {
  return new HttpResponse({ status: 200, body });
}

function noContent(): HttpResponse<null> {
  return new HttpResponse({ status: 204, body: null });
}

function fail(status: number, message: string): never {
  throw new HttpErrorResponse({ status, error: { message, status } });
}

function bodyOf<T>(request: { body: unknown }): T {
  return (request.body ?? {}) as T;
}

function page<T>(items: T[], pageIndex: number, size: number): { content: T[]; page: { number: number; size: number; totalElements: number; totalPages: number } } {
  const safeSize = Math.max(1, size);
  const start = pageIndex * safeSize;
  return {
    content: items.slice(start, start + safeSize),
    page: {
      number: pageIndex,
      size: safeSize,
      totalElements: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / safeSize))
    }
  };
}

function facets(): ProductSearchFacets {
  const brandMap = new Map<string, { id: string; name: string; count: number }>();
  const categoryMap = new Map<string, { id: string; name: string; count: number }>();
  for (const product of demoState.products) {
    if (product.brandId) {
      const brand = demoState.brands.find((item) => item.id === product.brandId);
      const entry = brandMap.get(product.brandId) ?? { id: product.brandId, name: brand?.name ?? product.brandName ?? product.brandId, count: 0 };
      entry.count += 1;
      brandMap.set(product.brandId, entry);
    }
    for (const categoryId of product.categoryIds ?? []) {
      const category = demoState.categories.find((item) => item.id === categoryId);
      const entry = categoryMap.get(categoryId) ?? { id: categoryId, name: category?.name ?? categoryId, count: 0 };
      entry.count += 1;
      categoryMap.set(categoryId, entry);
    }
  }
  const prices = demoState.products.map((item) => (item.priceMinor ?? 0) / 100);
  return {
    brands: [...brandMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    categories: [...categoryMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    priceRange: { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) }
  };
}

function searchProducts(params: URLSearchParams): ProductDto[] {
  const query = (params.get('query') ?? '').toLowerCase().trim();
  const categoryIds = params.getAll('categoryId');
  const brandId = params.get('brandId') ?? '';
  const minPrice = Number(params.get('minPrice') ?? '0');
  const maxPrice = Number(params.get('maxPrice') ?? '999999');
  const featured = params.get('featured');
  let items = demoState.products.filter((product) => {
    const haystack = `${product.name} ${product.sku ?? ''} ${product.description ?? ''} ${(product.tags ?? []).join(' ')} ${product.brandName ?? ''}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (categoryIds.length > 0 && !(product.categoryIds ?? []).some((id) => categoryIds.includes(id))) return false;
    if (brandId && product.brandId !== brandId) return false;
    if ((product.priceMinor ?? 0) / 100 < minPrice || (product.priceMinor ?? 0) / 100 > maxPrice) return false;
    if (featured === 'true' && !product.featured) return false;
    return true;
  });
  const sort = params.get('sort') ?? '';
  if (sort.startsWith('price')) {
    items = [...items].sort((a, b) => (sort.includes('desc') ? (b.priceMinor ?? 0) - (a.priceMinor ?? 0) : (a.priceMinor ?? 0) - (b.priceMinor ?? 0)));
  } else if (sort.startsWith('name')) {
    items = [...items].sort((a, b) => (sort.includes('desc') ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name)));
  } else {
    items = [...items].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }
  return items;
}

function cartItemFor(product: ProductDto, variantId: string | undefined, quantity: number): CartItemDto {
  const variant = findVariant(product.id, variantId);
  const effective = demoEffectivePrice(product.id ?? '', variant?.id, quantity);
  const taxRate = product.taxRate ?? 20;
  const priceMinor = effective.priceMinor;
  const subtotalMinor = priceMinor * quantity;
  const priceIncludingTaxMinor = Math.round(priceMinor * (1 + taxRate / 100));
  const subtotalIncludingTaxMinor = Math.round(subtotalMinor * (1 + taxRate / 100));
  return {
    id: `ci-${product.id}-${variant?.id ?? 'base'}`,
    name: product.name,
    product,
    productVariantId: variant?.id ?? '',
    quantity,
    priceMinor,
    priceIncludingTaxMinor,
    taxRate,
    subtotalMinor,
    subtotalIncludingTaxMinor,
    currency: product.currency ?? 'EUR',
    minOrderQuantity: variant?.minOrderQuantity ?? product.minOrderQuantity ?? 1,
    quantityStep: variant?.quantityStep ?? product.quantityStep ?? 1,
    unitsPerPackaging: product.unitsPerPackaging ?? 1
  };
}

function addToCart(productId: string, variantId: string | undefined, quantity: number): CartDto {
  const product = findProduct(productId) ?? fail(404, 'Produit introuvable.');
  const variant = findVariant(productId, variantId);
  const minimum = variant?.minOrderQuantity ?? product.minOrderQuantity ?? 1;
  const step = variant?.quantityStep ?? product.quantityStep ?? 1;
  const applied = Math.max(minimum, Math.ceil(quantity / step) * step);
  const existing = (demoState.cart.items ?? []).find(
    (item) => item.product?.id === productId && item.productVariantId === variant?.id
  );
  if (existing) {
    existing.quantity = (existing.quantity ?? 0) + applied;
    existing.priceMinor = demoEffectivePrice(productId, variant?.id, existing.quantity).priceMinor;
  } else {
    demoState.cart.items = [...(demoState.cart.items ?? []), cartItemFor(product, variant?.id, applied)];
  }
  return recalculateCart();
}

function createOrderFromCart(input: {
  customerPoNumber?: string;
  paymentMethod?: OrderDto['paymentMethod'];
  manualPaymentMethod?: OrderDto['manualPaymentMethod'];
  shippingCarrier?: string;
  shippingMethod?: string;
  shippingServiceCode?: string;
  reverseChargeApplied?: boolean;
}): OrderDto {
  const cart = demoState.cart;
  if (!cart.items || cart.items.length === 0) fail(422, 'Le panier est vide.');
  const subtotalMinor = cart.totalMinor ?? 0;
  const taxMinor = cart.totalTaxMinor ?? 0;
  const shippingCostMinor = 1250;
  const order: OrderDto = demoResponse<OrderDto>({
    id: `o-${new Date().getFullYear()}-${1200 + demoState.orders.length + 1}`,
    status: 'PENDING_PAYMENT',
    paymentStatus: input.paymentMethod === 'CREDIT_CARD' ? 'SUCCEEDED' : 'PENDING',
    paymentMethod: input.paymentMethod ?? 'MANUAL',
    manualPaymentMethod: input.manualPaymentMethod ?? 'WIRE_TRANSFER',
    currency: 'EUR',
    createdAt: new Date().toISOString(),
    subtotalMinor,
    taxAmountMinor: taxMinor,
    shippingCostMinor,
    totalMinor: subtotalMinor + taxMinor + shippingCostMinor,
    customerPoNumber: input.customerPoNumber ?? '',
    buyerCompanyName: demoState.company.companyName,
    buyerSiret: demoState.company.siret ?? '',
    buyerVatNumber: demoState.company.vatNumber ?? '',
    shippingCarrier: input.shippingCarrier ?? 'COLISSIMO',
    shippingMethod: input.shippingMethod ?? 'Domicile 48 h',
    shippingServiceCode: input.shippingServiceCode ?? 'DOM-48',
    deliveryMode: 'HOME_DELIVERY',
    reverseChargeApplied: input.reverseChargeApplied ?? false,
    reverseChargeNotice: input.reverseChargeApplied
      ? 'Autoliquidation de la TVA par le preneur — article 283-2 du CGI.'
      : '',
    items: (cart.items ?? []).map((item, index) => ({
      id: `oi-new-${index}`,
      productId: item.product?.id ?? '',
      variantId: item.productVariantId ?? '',
      productName: item.name,
      quantity: item.quantity ?? 0,
      priceMinor: item.priceMinor ?? 0,
      totalMinor: (item.priceMinor ?? 0) * (item.quantity ?? 0),
      currency: item.currency ?? 'EUR'
    }))
  });
  demoState.orders = [order, ...demoState.orders];
  demoState.cart.items = [];
  recalculateCart();
  return order;
}

function pdfText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\\()]/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function invoicePdf(order: OrderDto): Blob {
  const lines: Array<{ text: string; size: number; bold?: boolean; gap?: number }> = [
    { text: 'HOLYEYE SAS — FACTURE', size: 18, bold: true, gap: 28 },
    { text: `Facture n° FA-${order.id}`, size: 11, bold: true, gap: 16 },
    { text: `Date : ${new Date(order.createdAt ?? Date.now()).toLocaleDateString('fr-FR')}`, size: 9, gap: 12 },
    { text: `Commande : ${order.id}   Po : ${order.customerPoNumber ?? '-'}`, size: 9, gap: 12 },
    { text: `Client : ${order.buyerCompanyName ?? 'Atelier Lumiere'}`, size: 9, gap: 12 },
    { text: `SIRET : ${order.buyerSiret ?? '-'}   TVA : ${order.buyerVatNumber ?? '-'}`, size: 9, gap: 24 },
    { text: 'Designation', size: 9, bold: true },
    { text: 'Qte       PU HT        Total HT', size: 9, bold: true, gap: 18 }
  ];
  for (const item of order.items ?? []) {
    lines.push({
      text: `${item.productName.slice(0, 48).padEnd(50)} ${String(item.quantity).padStart(4)}  ${((item.priceMinor ?? 0) / 100).toFixed(2).padStart(10)}  ${((item.totalMinor ?? 0) / 100).toFixed(2).padStart(10)}`,
      size: 8,
      gap: 12
    });
  }
  lines.push({ text: '', size: 8, gap: 10 });
  lines.push({ text: `Total HT : ${((order.subtotalMinor ?? 0) / 100).toFixed(2)} EUR`, size: 10, bold: true, gap: 14 });
  lines.push({ text: `TVA : ${((order.taxAmountMinor ?? 0) / 100).toFixed(2)} EUR`, size: 10, gap: 14 });
  lines.push({ text: `Frais de port : ${((order.shippingCostMinor ?? 0) / 100).toFixed(2)} EUR`, size: 10, gap: 14 });
  lines.push({ text: `Total TTC : ${((order.totalMinor ?? 0) / 100).toFixed(2)} EUR`, size: 12, bold: true, gap: 24 });
  if (order.reverseChargeApplied && order.reverseChargeNotice) {
    lines.push({ text: order.reverseChargeNotice, size: 8, gap: 12 });
  }
  lines.push({ text: 'Paiement : virement bancaire — IBAN FR76 3000 4000 0300 0000 0000 123', size: 8, gap: 12 });
  lines.push({ text: 'Holyeye SAS — 12 rue de la Fabrique, 75011 Paris — TVA FR 12 345678901', size: 8 });

  let y = 800;
  let content = '';
  for (const line of lines) {
    if (line.text) {
      content += `BT /${line.bold ? 'F2' : 'F1'} ${line.size} Tf 50 ${y} Td (${pdfText(line.text)}) Tj ET\n`;
    }
    y -= line.gap ?? 14;
  }
  const stream = content;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

function trackingFor(order: OrderDto): ShipmentTrackingDto {
  return demoResponse<ShipmentTrackingDto>({
    id: `shp-${order.id}`,
    carrier: order.shippingCarrier,
    serviceCode: order.shippingServiceCode,
    shippingMethodLabel: order.shippingMethod,
    trackingNumber: order.trackingNumber,
    status: order.status === 'DELIVERED' ? 'DELIVERED' : order.status === 'SHIPPED' ? 'IN_TRANSIT' : 'ALLOCATED',
    shippedAt: order.createdAt,
    estimatedDeliveryStart: order.estimatedDeliveryStart,
    estimatedDeliveryEnd: order.estimatedDeliveryEnd,
    trackingEvents: [
      {
        id: 'evt-1',
        occurredAt: order.createdAt,
        status: 'ALLOCATED' as const,
        description: 'Colis préparé dans notre entrepôt de Lyon.',
        location: 'Lyon'
      },
      ...(order.status === 'SHIPPED' || order.status === 'DELIVERED'
        ? [
            {
              id: 'evt-2',
              occurredAt: order.createdAt,
              status: 'SHIPPED' as const,
              description: 'Colis remis au transporteur.',
              location: 'Lyon'
            }
          ]
        : []),
      ...(order.status === 'DELIVERED'
        ? [
            {
              id: 'evt-3',
              occurredAt: order.estimatedDeliveryEnd ?? order.createdAt,
              status: 'DELIVERED' as const,
              description: 'Colis livré au destinataire.',
              location: 'Lyon'
            }
          ]
        : [])
    ]
  });
}

export const demoBackendInterceptor: HttpInterceptorFn = (request, next) => {
  let path = request.url.split('?')[0];
  path = path.replace(/^https?:\/\/[^/]+/i, '');
  if (!path.startsWith('/api/')) {
    return next(request);
  }

  const method = request.method.toUpperCase();
  const params = new URLSearchParams();
  for (const key of request.params.keys()) {
    for (const value of request.params.getAll(key) ?? []) {
      params.append(key, value);
    }
  }

  try {
    // ---------- Auth ----------
    if (path === '/api/v1/auth/login' && method === 'POST') {
      const credentials = bodyOf<{ email?: string; password?: string }>(request);
      if (!credentials.email || !credentials.password) fail(400, 'Email et mot de passe requis.');
      const admin = (credentials.email ?? '').toLowerCase().startsWith('admin');
      return of(
        ok({
          accessToken: `demo-access-${admin ? 'admin' : 'business'}-${Date.now()}`,
          refreshToken: `demo-refresh-${admin ? 'admin' : 'business'}`,
          tokenType: 'Bearer',
          expiresIn: 3600,
          role: admin ? 'ROLE_ADMIN' : 'ROLE_BUSINESS'
        })
      );
    }
    if (path === '/api/v1/auth/login/mfa' && method === 'POST') {
      return of(ok({ accessToken: `demo-access-business-${Date.now()}`, refreshToken: 'demo-refresh-business' }));
    }
    if (path === '/api/v1/auth/refresh' && method === 'POST') {
      return of(ok({ accessToken: `demo-access-business-${Date.now()}`, refreshToken: 'demo-refresh-business' }));
    }
    if (path === '/api/v1/auth/logout' && method === 'POST') {
      return of(ok(undefined));
    }

    // ---------- Site settings ----------
    if (path === '/api/v1/site-settings' && method === 'GET') return of(ok(SITE_SETTINGS));
    if (path === '/api/v1/admin/site-settings' && method === 'GET') return of(ok(SITE_SETTINGS));

    // ---------- Profil / société ----------
    if (path === '/api/v1/profile' && method === 'GET') return of(ok(currentUser(request)));
    if (path === '/api/v1/profile/company' && method === 'GET') return of(ok(demoState.company));
    if (path === '/api/v1/profile/company/vat/validate' && method === 'POST') {
      demoState.company.vatValidated = true;
      demoState.company.vatValidatedAt = new Date().toISOString();
      demoState.company.vatValidationConsultationNumber = 'WAPI-DEMO-2026';
      return of(ok(demoState.company));
    }
    if (path === '/api/v1/profile/company' && (method === 'PUT' || method === 'POST')) {
      const incoming = bodyOf<B2BCompanyProfileDto>(request);
      demoState.company = { ...demoState.company, ...incoming, userId: demoState.company.userId };
      return of(ok(demoState.company));
    }
    const kybMatch = path.match(/^\/api\/v1\/(?:profile\/company\/)?admin\/users\/([^/]+)\/kyb-status$/);
    if (kybMatch && method === 'PATCH') {
      const body = bodyOf<{ kybStatus?: string; reason?: string; notes?: string }>(request);
      const profile = companyFor(kybMatch[1]);
      profile.kybStatus = body.kybStatus ?? 'VERIFIED';
      profile.kybReason = body.reason;
      profile.kybNotes = body.notes;
      return of(ok(profile));
    }
    const adminCompanyMatch = path.match(/^\/api\/v1\/(?:profile\/company\/)?admin\/users\/([^/]+)\/company$/);
    if (adminCompanyMatch && method === 'GET') {
      return of(ok(companyFor(adminCompanyMatch[1])));
    }
    const customerGroupMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)\/customer-group$/);
    if (customerGroupMatch && method === 'PATCH') {
      const user = demoState.users.find((item) => item.id === customerGroupMatch[1]) ?? fail(404, 'Utilisateur introuvable.');
      const group = bodyOf<{ customerGroup?: 'WHOLESALE' | 'B2B' }>(request).customerGroup ?? 'B2B';
      user.customerGroup = group;
      return of(ok(user));
    }
    if (path === '/api/v1/profile/addresses' && method === 'GET') return of(ok(demoState.addresses));
    if (path === '/api/v1/profile/addresses' && method === 'POST') {
      const address = bodyOf<UserAddressDto>(request);
      const created = { ...address, id: `addr-${Date.now()}` };
      demoState.addresses = [...demoState.addresses, created];
      return of(ok(created));
    }
    const addressMatch = path.match(/^\/api\/v1\/profile\/addresses\/([^/]+)$/);
    if (addressMatch && method === 'PUT') {
      const address = bodyOf<UserAddressDto>(request);
      const updated = { ...address, id: addressMatch[1] };
      demoState.addresses = demoState.addresses.map((item) => (item.id === addressMatch[1] ? updated : item));
      return of(ok(updated));
    }
    if (addressMatch && method === 'DELETE') {
      demoState.addresses = demoState.addresses.filter((item) => item.id !== addressMatch[1]);
      return of(ok(undefined));
    }

    // ---------- Taxonomie ----------
    if (path === '/api/v1/categories' && method === 'GET') return of(ok(demoState.categories));
    if (path === '/api/v1/brands' && method === 'GET') return of(ok(demoState.brands));

    // ---------- Catalogue ----------
    if (path === '/api/v1/products/search/facets' && method === 'GET') return of(ok(facets()));
    if (path === '/api/v1/products/search' && method === 'GET') {
      const all = searchProducts(params);
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '12');
      return of(ok(page(all, pageIndex, size)));
    }
    if (path === '/api/v1/products/search-published' && method === 'GET') {
      const all = searchProducts(params);
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '12');
      const paged = page(all, pageIndex, size);
      return of(
        ok({
          content: paged.content,
          number: paged.page.number,
          size: paged.page.size,
          totalElements: paged.page.totalElements,
          totalPages: paged.page.totalPages,
          first: pageIndex === 0,
          last: pageIndex >= paged.page.totalPages - 1,
          empty: paged.content.length === 0,
          numberOfElements: paged.content.length
        })
      );
    }
    const effectiveMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/effective-price$/);
    if (effectiveMatch && method === 'GET') {
      const quantity = Number(params.get('quantity') ?? '1');
      const variantId = params.get('variantId') ?? undefined;
      const result = demoEffectivePrice(effectiveMatch[1], variantId, quantity);
      return of(ok({ priceMinor: result.priceMinor, currency: result.currency, priceSource: result.source }));
    }
    const variantsMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/variants\/(?:active)?$/);
    if (variantsMatch && method === 'GET') {
      const product = findProduct(variantsMatch[1]) ?? fail(404, 'Produit introuvable.');
      return of(ok(product.variants ?? []));
    }
    const documentsMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/documents$/);
    if (documentsMatch && method === 'GET') {
      const product = findProduct(documentsMatch[1]);
      return of(ok(product ? demoState.documents.slice(0, 4) : []));
    }
    const variantDocumentsMatch = path.match(/^\/api\/v1\/product-variants\/([^/]+)\/documents$/);
    if (variantDocumentsMatch && method === 'GET') return of(ok(demoState.documents.slice(0, 3)));
    const variantMatch = path.match(/^\/api\/v1\/variants\/([^/]+)$/);
    if (variantMatch && method === 'GET') {
      const variant = demoState.products
        .flatMap((product) => product.variants ?? [])
        .find((entry) => entry.id === variantMatch[1]);
      return variant ? of(ok(variant)) : throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Variante introuvable.' } }));
    }
    const productMatch = path.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (productMatch && method === 'GET') {
      const product = findProduct(productMatch[1]) ?? fail(404, 'Produit introuvable.');
      return of(ok(product));
    }

    // ---------- Panier ----------
    if (path === '/api/v1/cart' && method === 'GET') return of(ok(recalculateCart()));
    if (path === '/api/v1/cart/items' && method === 'POST') {
      const input = bodyOf<{ productId: string; quantity: number; productVariantId?: string }>(request);
      const cart = addToCart(input.productId, input.productVariantId, input.quantity);
      return of(ok(cart));
    }
    if (path === '/api/v1/cart/items' && method === 'DELETE') {
      demoState.cart.items = [];
      return of(ok(recalculateCart()));
    }
    const cartItemMatch = path.match(/^\/api\/v1\/cart\/items\/([^/]+)$/);
    if (cartItemMatch && method === 'DELETE') {
      const productId = decodeURIComponent(cartItemMatch[1]);
      const variantId = params.get('productVariantId') ?? undefined;
      const quantity = Math.abs(Number(params.get('quantity') ?? '0'));
      const item = (demoState.cart.items ?? []).find(
        (entry) => entry.product?.id === productId && entry.productVariantId === variantId
      );
      if (item) {
        item.quantity = (item.quantity ?? 0) - quantity;
        if (item.quantity <= 0) {
          demoState.cart.items = (demoState.cart.items ?? []).filter((entry) => entry !== item);
        }
      }
      return of(ok(recalculateCart()));
    }
    if (path === '/api/v1/cart/quick-order' && method === 'POST') {
      const lines = bodyOf<Array<{ sku: string; quantity: number }>>(request);
      const results = lines.map((line) => {
        const sku = (line.sku ?? '').trim().toUpperCase();
        const product = demoState.products.find(
          (item) =>
            item.sku?.toUpperCase() === sku ||
            (item.variants ?? []).some((variantItem) => variantItem.sku.toUpperCase() === sku)
        );
        if (!product) {
          return {
            sku: line.sku,
            requestedQuantity: line.quantity,
            appliedQuantity: 0,
            status: 'NOT_FOUND',
            message: 'SKU inconnu — vérifiez la référence.'
          };
        }
        const variant = (product.variants ?? []).find((variantItem) => variantItem.sku.toUpperCase() === sku);
        const minimum = variant?.minOrderQuantity ?? product.minOrderQuantity ?? 1;
        const step = variant?.quantityStep ?? product.quantityStep ?? 1;
        const applied = Math.max(minimum, Math.ceil((line.quantity || minimum) / step) * step);
        addToCart(product.id ?? '', variant?.id, applied);
        return {
          sku: line.sku,
          productId: product.id,
          productVariantId: variant?.id,
          requestedQuantity: line.quantity,
          appliedQuantity: applied,
          status: applied === line.quantity ? 'SUCCESS' : 'ADJUSTED',
          message:
            applied === line.quantity
              ? 'Ligne ajoutée au panier.'
              : `Quantité ajustée à ${applied} (minimum ${minimum}, pas de ${step}).`
        };
      });
      return of(ok({ cart: recalculateCart(), results }));
    }
    if (path === '/api/v1/cart/pricing-preview' && method === 'POST') {
      const cart = recalculateCart();
      const shippingCostMinor = 1250;
      const reverseCharge = cart.reverseChargeApplied ?? false;
      const taxMinor = reverseCharge ? 0 : cart.totalTaxMinor ?? 0;
      const subtotalMinor = cart.totalMinor ?? 0;
      const preview: CheckoutPricingPreviewDto = {
        currency: 'EUR',
        pricingMode: 'TAX_EXCLUSIVE',
        subtotalMinor,
        shippingCostMinor,
        shippingTaxMinor: 0,
        taxBreakdownMinor: reverseCharge ? {} : { '20': taxMinor },
        totalTaxMinor: taxMinor,
        totalMinor: subtotalMinor + taxMinor + shippingCostMinor,
        reverseChargeApplied: reverseCharge,
        reverseChargeNotice: cart.reverseChargeNotice ?? '',
        promotionCode: '',
        promotionDiscountAmountMinor: 0
      };
      return of(ok(preview));
    }
    if (path === '/api/v1/cart/validate' && method === 'POST') {
      const cart = recalculateCart();
      const itemCount = (cart.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0);
      return of(
        ok({
          valid: (cart.items ?? []).length > 0,
          itemCount,
          currentTotalMinor: cart.totalMinor ?? 0,
          currency: cart.currency ?? 'EUR',
          errors: (cart.items ?? []).length === 0 ? ['Le panier est vide.'] : [],
          warnings: []
        })
      );
    }
    if (path === '/api/v1/cart/empty-cart' && method === 'POST') {
      demoState.cart.items = [];
      return of(ok(recalculateCart()));
    }
    // ---------- Devis ----------
    if (path === '/api/v1/quotes' && method === 'GET') {
      return of(ok(demoState.quotes.filter((quote) => quote.userId === 'u-b2b-001')));
    }
    if (path === '/api/v1/quotes' && method === 'POST') {
      const input = bodyOf<{ items: Array<{ productId: string; variantId?: string; quantity: number; proposedPriceMinor?: number }>; notes?: string; validUntil?: string }>(request);
      const items: QuoteItemDto[] = input.items.map((item, index) => {
        const effective = demoEffectivePrice(item.productId, item.variantId ?? undefined, item.quantity);
        const unitPriceMinor = item.proposedPriceMinor ?? effective.priceMinor;
        return {
          id: `qi-${Date.now()}-${index}`,
          productId: item.productId,
          variantId: item.variantId ?? '',
          quantity: item.quantity,
          unitPriceMinor,
          catalogUnitPriceMinor: effective.priceMinor,
          proposedPriceMinor: item.proposedPriceMinor ?? unitPriceMinor,
          lineTotalMinor: unitPriceMinor * item.quantity,
          currency: 'EUR'
        };
      });
      const quote: QuoteDto = {
        id: `q-${new Date().getFullYear()}-${String(demoState.quotes.length + 1).padStart(3, '0')}`,
        status: 'REQUESTED',
        currency: 'EUR',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        validUntil: input.validUntil ?? new Date(Date.now() + 30 * 86400000).toISOString(),
        userId: 'u-b2b-001',
        notes: input.notes ?? '',
        customerEmail: '',
        customerCompanyName: '',
        sentAt: '',
        sentBy: '',
        subtotalMinor: 0,
        taxAmountMinor: 0,
        totalMinor: 0,
        items
      };
      demoState.quotes = [quote, ...demoState.quotes];
      return of(ok(quote));
    }
    const addQuoteMatch = path.match(/^\/api\/v1\/quotes\/([^/]+)\/add-to-cart$/);
    if (addQuoteMatch && method === 'POST') {
      const quote = demoState.quotes.find((item) => item.id === addQuoteMatch[1]) ?? fail(404, 'Devis introuvable.');
      for (const item of quote.items ?? []) {
        addToCart(item.productId ?? '', item.variantId ?? undefined, item.quantity ?? 1);
      }
      return of(ok(recalculateCart()));
    }
    const convertQuoteMatch = path.match(/^\/api\/v1\/quotes\/([^/]+)\/convert-to-order$/);
    if (convertQuoteMatch && method === 'POST') {
      const quote = demoState.quotes.find((item) => item.id === convertQuoteMatch[1]) ?? fail(404, 'Devis introuvable.');
      demoState.cart.items = (quote.items ?? []).map((item) => {
        const product = findProduct(item.productId ?? undefined);
        const priceMinor = item.unitPriceMinor ?? product?.priceMinor ?? 0;
        const quantity = item.quantity ?? 1;
        const taxRate = product?.taxRate ?? 20;
        return demoResponse<CartItemDto>({
          id: `ci-${item.id}`,
          name: productLabel(item.productId ?? '', item.variantId ?? undefined),
          product,
          productVariantId: item.variantId ?? '',
          quantity,
          priceMinor,
          priceIncludingTaxMinor: Math.round(priceMinor * (1 + taxRate / 100)),
          taxRate,
          subtotalMinor: priceMinor * quantity,
          subtotalIncludingTaxMinor: Math.round(priceMinor * quantity * (1 + taxRate / 100)),
          currency: item.currency ?? 'EUR'
        });
      });
      recalculateCart();
      const input = bodyOf<{ customerPoNumber?: string; paymentMethod?: OrderDto['paymentMethod']; manualPaymentMethod?: OrderDto['manualPaymentMethod']; shippingCarrier?: string; shippingMethod?: string; shippingServiceCode?: string }>(request);
      const order = createOrderFromCart(input);
      quote.status = 'CONVERTED';
      return of(ok(order));
    }
    const quoteMatch = path.match(/^\/api\/v1\/quotes\/([^/]+)$/);
    if (quoteMatch && method === 'GET') {
      const quote = demoState.quotes.find((item) => item.id === quoteMatch[1]) ?? fail(404, 'Devis introuvable.');
      return of(ok(quote));
    }

    // ---------- Commandes ----------
    if (path === '/api/v1/orders/my/page' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      return of(ok(page(demoState.orders, pageIndex, size)));
    }
    const reorderMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/reorder$/);
    if (reorderMatch && method === 'POST') {
      const order = demoState.orders.find((item) => item.id === reorderMatch[1]) ?? fail(404, 'Commande introuvable.');
      const warnings: string[] = [];
      for (const item of order.items ?? []) {
        const product = findProduct(item.productId ?? undefined);
        if (!product) {
          warnings.push(`${item.productName} n’est plus disponible.`);
          continue;
        }
        const variant = findVariant(item.productId, item.variantId ?? undefined);
        if (!variant?.isActive) {
          warnings.push(`${product.name} : la variante n’est plus active.`);
          continue;
        }
        addToCart(item.productId, item.variantId ?? undefined, item.quantity);
        const effective = demoEffectivePrice(item.productId, item.variantId ?? undefined, item.quantity);
        if (Math.abs(effective.priceMinor - (item.priceMinor ?? 0)) > 0) {
          warnings.push(`${product.name} : prix actualisé de ${((item.priceMinor ?? 0) / 100).toFixed(2)} à ${(effective.priceMinor / 100).toFixed(2)} €.`);
        }
      }
      const result: ReorderResult = { cart: recalculateCart(), warnings };
      return of(ok(result));
    }
    const cancelOrderMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/cancel$/);
    if (cancelOrderMatch && method === 'POST') {
      const order = demoState.orders.find((item) => item.id === cancelOrderMatch[1]) ?? fail(404, 'Commande introuvable.');
      if (!['CREATED', 'PENDING_PAYMENT', 'ON_HOLD', 'PAID', 'VALIDATED'].includes(order.status ?? '')) {
        fail(409, 'Cette commande ne peut plus être annulée à ce stade.');
      }
      order.status = 'CANCELLED';
      return of(ok(order));
    }
    const invoiceMatch = path.match(/^\/api\/v1\/invoices\/order\/([^/]+)\/pdf$/);
    if (invoiceMatch && method === 'GET') {
      const order = demoState.orders.find((item) => item.id === invoiceMatch[1]) ?? fail(404, 'Commande introuvable.');
      return of(ok(invoicePdf(order)));
    }
    const complianceMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/compliance-documents$/);
    if (complianceMatch && method === 'GET') {
      return of(ok(demoState.documents.slice(0, 5)));
    }
    const trackingMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/tracking$/);
    if (trackingMatch && method === 'GET') {
      const order = demoState.orders.find((item) => item.id === trackingMatch[1]) ?? fail(404, 'Commande introuvable.');
      return of(ok(trackingFor(order)));
    }
    const orderMatch = path.match(/^\/api\/v1\/orders\/([^/]+)$/);
    if (orderMatch && method === 'GET') {
      const order = demoState.orders.find((item) => item.id === orderMatch[1]) ?? fail(404, 'Commande introuvable.');
      return of(ok(order));
    }

    // ---------- Checkout ----------
    if (path === '/api/v1/shipping/relays' && method === 'GET') {
      const postalCode = params.get('postalCode') ?? '75011';
      return of(
        ok(
          demoResponse<PickupRelayDto[]>([
            {
              id: 'relay-demo-1',
              code: 'RELAY-75011-01',
              name: 'Point relais Holyeye — Paris 11',
              addressLine1: '24 rue de la Roquette',
              addressLine2: '',
              postalCode,
              city: 'Paris',
              countryCode: params.get('countryCode') ?? 'FR',
              latitude: 48.8566,
              longitude: 2.3522,
              phone: '01 23 45 67 89',
              provider: 'DEMO',
              pickupFeeMinor: 0,
              currency: 'EUR',
              isActive: true,
              createdAt: '2026-01-01T00:00:00Z',
              updatedAt: '2026-01-01T00:00:00Z'
            }
          ])
        )
      );
    }
    if (path === '/api/v1/checkout/session' && method === 'POST') {
      const input = bodyOf<CreateCheckoutSessionRequest>(request);
      checkoutSession = {
        id: `cs-${Date.now()}`,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        step: 'SHIPPING',
        email: input.email ?? currentUser(request).email,
        currency: 'EUR',
        shippingAddress: input.shippingAddress ?? demoState.addresses[0],
        billingAddress: input.billingAddress ?? demoState.addresses[0],
        shippingCarrier: input.shippingCarrier ?? '',
        shippingMethod: input.shippingMethod ?? '',
        shippingServiceCode: input.shippingServiceCode ?? '',
        paymentMethod: input.paymentMethod ?? '',
        manualPaymentMethod: input.manualPaymentMethod ?? '',
        couponCode: input.couponCode ?? '',
        notes: input.notes ?? '',
        deliveryMode: input.deliveryMode ?? 'HOME_DELIVERY',
        pickupRelayCode: input.pickupRelayCode ?? '',
        pickupRelayId: input.pickupRelayId ?? '',
        quoteId: input.quoteId ?? '',
        customerPoNumber: input.customerPoNumber ?? ''
      };
      return of(ok(checkoutSession));
    }
    const checkoutSessionMatch = path.match(/^\/api\/v1\/checkout\/session\/([^/]+)$/);
    if (checkoutSessionMatch && method === 'GET') {
      return of(ok(checkoutSession ?? demoResponse<DemoCheckoutSession>({ id: checkoutSessionMatch[1], step: 'SHIPPING' })));
    }
    const shippingSessionMatch = path.match(/^\/api\/v1\/checkout\/session\/([^/]+)\/shipping$/);
    if (shippingSessionMatch && method === 'PUT') {
      const input = bodyOf<Record<string, unknown>>(request);
      checkoutSession = demoResponse<DemoCheckoutSession>({ ...(checkoutSession ?? { id: shippingSessionMatch[1] }), ...input, step: 'PAYMENT' });
      return of(ok(checkoutSession));
    }
    const paymentSessionMatch = path.match(/^\/api\/v1\/checkout\/session\/([^/]+)\/payment$/);
    if (paymentSessionMatch && method === 'PUT') {
      const input = bodyOf<Record<string, unknown>>(request);
      checkoutSession = demoResponse<DemoCheckoutSession>({ ...(checkoutSession ?? { id: paymentSessionMatch[1] }), ...input, step: 'REVIEW' });
      return of(ok(checkoutSession));
    }
    const reviewSessionMatch = path.match(/^\/api\/v1\/checkout\/session\/([^/]+)\/review$/);
    if (reviewSessionMatch && method === 'GET') {
      return of(ok(checkoutSession ?? demoResponse<DemoCheckoutSession>({ id: reviewSessionMatch[1], step: 'REVIEW' })));
    }
    const confirmSessionMatch = path.match(/^\/api\/v1\/checkout\/session\/([^/]+)\/confirm$/);
    if (confirmSessionMatch && method === 'POST') {
      const order = createOrderFromCart({
        customerPoNumber: checkoutSession?.customerPoNumber,
        paymentMethod: (checkoutSession?.paymentMethod as OrderDto['paymentMethod']) ?? 'MANUAL',
        manualPaymentMethod: (checkoutSession?.manualPaymentMethod as OrderDto['manualPaymentMethod']) ?? 'WIRE_TRANSFER',
        shippingCarrier: checkoutSession?.shippingCarrier ?? undefined,
        shippingMethod: checkoutSession?.shippingMethod ?? undefined,
        shippingServiceCode: checkoutSession?.shippingServiceCode ?? undefined
      });
      return of(ok(order));
    }

    // ---------- Administration B2B ----------
    if (path === '/api/v1/admin/pricing/negotiated-prices/page' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      return of(ok(page(demoState.negotiatedPrices, pageIndex, size)));
    }
    if (path === '/api/v1/admin/pricing/negotiated-prices' && method === 'GET') {
      return of(ok(demoState.negotiatedPrices));
    }
    if (path === '/api/v1/admin/pricing/negotiated-prices' && method === 'POST') {
      const input = bodyOf<Omit<NegotiatedPriceDto, 'id'>>(request);
      const created: NegotiatedPriceDto = { ...input, id: `np-${Date.now()}` };
      demoState.negotiatedPrices = [created, ...demoState.negotiatedPrices];
      return of(ok(created));
    }
    const negotiatedPriceMatch = path.match(/^\/api\/v1\/admin\/pricing\/negotiated-prices\/([^/]+)$/);
    if (negotiatedPriceMatch && (method === 'PUT' || method === 'DELETE')) {
      const id = negotiatedPriceMatch[1];
      const index = demoState.negotiatedPrices.findIndex((item) => item.id === id);
      if (index < 0) fail(404, 'Tarif négocié introuvable.');
      if (method === 'DELETE') {
        demoState.negotiatedPrices = demoState.negotiatedPrices.filter((item) => item.id !== id);
        return of(noContent());
      }
      const updated: NegotiatedPriceDto = {
        ...demoState.negotiatedPrices[index],
        ...bodyOf<Partial<NegotiatedPriceDto>>(request),
        id
      };
      demoState.negotiatedPrices[index] = updated;
      return of(ok(updated));
    }
    if (path === '/api/v1/admin/pricing/customer-group-prices/page' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      return of(ok(page(demoState.groupPrices, pageIndex, size)));
    }
    if (path === '/api/v1/admin/pricing/customer-group-prices' && method === 'GET') {
      return of(ok(demoState.groupPrices));
    }
    if (path === '/api/v1/admin/pricing/customer-group-prices' && method === 'POST') {
      const input = bodyOf<Omit<CustomerGroupPriceDto, 'id'>>(request);
      const created: CustomerGroupPriceDto = { ...input, id: `gp-${Date.now()}` };
      demoState.groupPrices = [created, ...demoState.groupPrices];
      return of(ok(created));
    }
    const groupPriceMatch = path.match(/^\/api\/v1\/admin\/pricing\/customer-group-prices\/([^/]+)$/);
    if (groupPriceMatch && (method === 'PUT' || method === 'DELETE')) {
      const id = groupPriceMatch[1];
      const index = demoState.groupPrices.findIndex((item) => item.id === id);
      if (index < 0) fail(404, 'Tarif de groupe introuvable.');
      if (method === 'DELETE') {
        demoState.groupPrices = demoState.groupPrices.filter((item) => item.id !== id);
        return of(noContent());
      }
      const updated: CustomerGroupPriceDto = {
        ...demoState.groupPrices[index],
        ...bodyOf<Partial<CustomerGroupPriceDto>>(request),
        id
      };
      demoState.groupPrices[index] = updated;
      return of(ok(updated));
    }
    const enabledUserMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)\/enabled$/);
    if (enabledUserMatch && method === 'PATCH') {
      const user = demoState.users.find((item) => item.id === enabledUserMatch[1]) ?? fail(404, 'Utilisateur introuvable.');
      user.enabled = !user.enabled;
      return of(ok(user));
    }
    if (path === '/api/v1/admin/users' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const paged = page(demoState.users, pageIndex, size);
      const result: PagedModelUserDto = { content: paged.content, page: paged.page };
      return of(ok(result));
    }
    if (path === '/api/v1/admin/users/roles' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const paged = page(demoState.users, pageIndex, size);
      const result: PagedModelUserDto = { content: paged.content, page: paged.page };
      return of(ok(result));
    }
    if (path === '/api/v1/admin/quotes' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const paged = page(demoState.quotes, pageIndex, size);
      const result: PagedModelQuoteDto = { content: paged.content, page: paged.page };
      return of(ok(result));
    }
    if (path === '/api/v1/admin/quotes' && method === 'POST') {
      const input = bodyOf<AdminQuoteCreateRequest>(request);
      const items: QuoteItemDto[] = input.items.map((item) => {
        const product = findProduct(item.productId ?? undefined);
        const unitPriceMinor = item.unitPriceMinor ?? product?.priceMinor ?? 0;
        return {
          id: `qi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: item.productId,
          variantId: item.variantId ?? '',
          quantity: item.quantity,
          unitPriceMinor,
          catalogUnitPriceMinor: product?.priceMinor ?? unitPriceMinor,
          proposedPriceMinor: unitPriceMinor,
          currency: input.currency ?? 'EUR',
          lineTotalMinor: unitPriceMinor * item.quantity
        };
      });
      const subtotalMinor = items.reduce((sum, item) => sum + (item.lineTotalMinor ?? 0), 0);
      const taxAmountMinor = Math.round(subtotalMinor * 0.2);
      const user = demoState.users.find((entry) => entry.id === input.userId);
      const quote: QuoteDto = {
        id: `q-${new Date().getFullYear()}-${String(demoState.quotes.length + 1).padStart(3, '0')}`,
        userId: input.userId,
        customerEmail: user?.email ?? '',
        customerCompanyName: user?.companyName ?? user?.name ?? '',
        status: 'REQUESTED',
        currency: input.currency ?? 'EUR',
        items,
        notes: input.notes ?? '',
        validUntil: input.validUntil ?? new Date(Date.now() + 30 * 86400000).toISOString(),
        sentAt: '',
        sentBy: '',
        subtotalMinor,
        taxAmountMinor,
        totalMinor: subtotalMinor + taxAmountMinor,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      demoState.quotes = [quote, ...demoState.quotes];
      return of(ok(quote));
    }
    const adminQuoteMatch = path.match(/^\/api\/v1\/admin\/quotes\/([^/]+)$/);
    if (adminQuoteMatch && method === 'GET') {
      const quote = demoState.quotes.find((item) => item.id === adminQuoteMatch[1]) ?? fail(404, 'Devis introuvable.');
      return of(ok(quote));
    }
    const quoteItemsMatch = path.match(/^\/api\/v1\/admin\/quotes\/([^/]+)\/items$/);
    if (quoteItemsMatch && method === 'PUT') {
      const quote = demoState.quotes.find((item) => item.id === quoteItemsMatch[1]) ?? fail(404, 'Devis introuvable.');
      const input = bodyOf<AdminQuoteUpdateItemsRequest>(request);
      const items: QuoteItemDto[] = input.items.map((line) => {
        const existing = quote.items?.find((item) => item.id === line.id);
        const product = findProduct(line.productId ?? existing?.productId ?? undefined);
        const unitPriceMinor = line.unitPriceMinor ?? existing?.unitPriceMinor ?? product?.priceMinor ?? 0;
        return {
          ...existing,
          id: line.id ?? existing?.id ?? `qi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: line.productId ?? existing?.productId ?? '',
          variantId: line.variantId ?? existing?.variantId ?? '',
          quantity: line.quantity,
          unitPriceMinor,
          catalogUnitPriceMinor: existing?.catalogUnitPriceMinor ?? product?.priceMinor ?? unitPriceMinor,
          proposedPriceMinor: existing?.proposedPriceMinor ?? unitPriceMinor,
          currency: existing?.currency ?? quote.currency ?? 'EUR',
          lineTotalMinor: unitPriceMinor * line.quantity
        };
      });
      const subtotalMinor = items.reduce((sum, item) => sum + (item.lineTotalMinor ?? 0), 0);
      const taxAmountMinor = Math.round(subtotalMinor * 0.2);
      quote.items = items;
      quote.notes = input.notes ?? quote.notes;
      quote.validUntil = input.validUntil ?? quote.validUntil;
      quote.subtotalMinor = subtotalMinor;
      quote.taxAmountMinor = taxAmountMinor;
      quote.totalMinor = subtotalMinor + taxAmountMinor;
      quote.updatedAt = new Date().toISOString();
      return of(ok(quote));
    }
    const quoteSendMatch = path.match(/^\/api\/v1\/admin\/quotes\/([^/]+)\/send$/);
    if (quoteSendMatch && method === 'POST') {
      const quote = demoState.quotes.find((item) => item.id === quoteSendMatch[1]) ?? fail(404, 'Devis introuvable.');
      quote.status = 'SENT';
      quote.sentAt = new Date().toISOString();
      quote.sentBy = currentUser(request).email;
      quote.updatedAt = quote.sentAt;
      return of(ok(quote));
    }
    const quotePdfMatch = path.match(/^\/api\/v1\/admin\/quotes\/([^/]+)\/pdf$/);
    if (quotePdfMatch && method === 'GET') {
      const quote = demoState.quotes.find((item) => item.id === quotePdfMatch[1]) ?? fail(404, 'Devis introuvable.');
      const body = `%PDF-1.4\n% Devis ${quote.id} — démonstration Holyeye\n%%EOF\n`;
      return of(
        new HttpResponse({
          status: 200,
          body: new Blob([body], { type: 'application/pdf' }),
          headers: request.headers
        })
      );
    }
    const quoteStatusMatch = path.match(/^\/api\/v1\/admin\/quotes\/([^/]+)\/status$/);
    if (quoteStatusMatch && method === 'PUT') {
      const status = params.get('status') ?? 'SENT';
      const quote = demoState.quotes.find((item) => item.id === quoteStatusMatch[1]) ?? fail(404, 'Devis introuvable.');
      quote.status = status as QuoteDto['status'];
      quote.updatedAt = new Date().toISOString();
      return of(ok(quote));
    }
    if (path === '/api/v1/admin/orders/search' && method === 'POST') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const paged = page(demoState.orders, pageIndex, size);
      const result: PagedModelOrderDto = { content: paged.content, page: paged.page };
      return of(ok(result));
    }

    return throwError(() => new HttpErrorResponse({ status: 404, error: { message: `Démo : endpoint non implémenté (${method} ${path}).` } }));
  } catch (error) {
    return throwError(() => error);
  }
};

// Conserve une référence pour éviter l'élagage du module lors du tree-shaking des types.
export type DemoCategory = CategoryDto;
export type DemoBrand = BrandDto;
export type DemoDocument = ProductDocumentDto;
export type DemoAddress = UserAddressDto;
