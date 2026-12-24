import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { from, map, of, throwError } from 'rxjs';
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

const DEMO_PAYMENTS = [
  { id: 'pay-001', orderId: demoState.orders[0]?.id ?? 'o-001', amountMinor: 48900, currency: 'EUR', status: 'SUCCEEDED', paymentMethodType: 'CARD', provider: 'STRIPE', cardBrand: 'visa', cardLast4: '4242', createdAt: '2026-01-05T10:00:00Z' },
  { id: 'pay-002', orderId: demoState.orders[1]?.id ?? 'o-002', amountMinor: 12500, currency: 'EUR', status: 'PENDING', paymentMethodType: 'WIRE_TRANSFER', provider: 'MANUAL', createdAt: '2026-01-06T10:00:00Z' },
  { id: 'pay-003', orderId: demoState.orders[2]?.id ?? 'o-003', amountMinor: 7400, currency: 'EUR', status: 'FAILED', paymentMethodType: 'CARD', provider: 'STRIPE', failureMessage: 'Authentification refusée', createdAt: '2026-01-07T10:00:00Z' }
];

const DEMO_DISPUTES = [
  { id: 'disp-001', orderId: demoState.orders[0]?.id ?? 'o-001', paymentId: 'pay-001', chargeId: 'ch_demo_001', amountMinor: 48900, currency: 'EUR', status: 'NEEDS_RESPONSE', reason: 'Produit non reçu', createdAt: '2026-01-10T10:00:00Z', dueBy: '2026-01-24T10:00:00Z', evidenceStatus: 'NONE' }
];

const DEMO_WAREHOUSES = [
  { id: 'wh-paris-001', name: 'Entrepôt Paris Nord', location: 'Zone logistique, Gonesse', countryCode: 'FR', stateCode: null, warehouseType: 'PRIMARY', status: 'ACTIVE', supportsExpress: true, slaPriority: 1, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'wh-lyon-001', name: 'Entrepôt Lyon Sud', location: 'Saint-Priest', countryCode: 'FR', stateCode: null, warehouseType: 'DISTRIBUTION', status: 'ACTIVE', supportsExpress: false, slaPriority: 2, createdAt: '2026-01-01T00:00:00Z' }
];

const demoStockCache = new Map<string, any[]>();

const demoTaxesState: any[] = [
  { id: 'tax-fr-std', name: 'TVA France standard', countryCode: 'FR', stateCode: null, city: null, rate: 20, taxCode: 'FR-STANDARD', applicableToShipping: true, active: true },
  { id: 'tax-fr-reduced', name: 'TVA France réduite', countryCode: 'FR', stateCode: null, city: null, rate: 10, taxCode: 'FR-REDUCED', applicableToShipping: false, active: true },
  { id: 'tax-be-std', name: 'TVA Belgique standard', countryCode: 'BE', stateCode: null, city: null, rate: 21, taxCode: 'BE-STANDARD', applicableToShipping: true, active: false }
];

const demoPurchaseOrders: any[] = [
  {
    id: 'po-001', supplierName: 'Acier Diffusion', supplierReference: 'AD-2026-014', warehouseId: 'wh-paris-001',
    status: 'ORDERED', expectedAt: '2026-01-20T00:00:00Z', createdAt: '2026-01-05T00:00:00Z', receivedAt: null,
    lines: [
      { productId: demoState.products[0]?.id ?? 'p-001', orderedQuantity: 200, receivedQuantity: 0, unitCostMinor: 420, currency: 'EUR' },
      { productId: demoState.products[1]?.id ?? 'p-002', orderedQuantity: 50, receivedQuantity: 20, unitCostMinor: 980, currency: 'EUR' }
    ]
  },
  {
    id: 'po-002', supplierName: 'Outillage Pro', supplierReference: null, warehouseId: 'wh-lyon-001',
    status: 'RECEIVED', expectedAt: '2025-12-28T00:00:00Z', createdAt: '2025-12-20T00:00:00Z', receivedAt: '2025-12-29T00:00:00Z',
    lines: [{ productId: demoState.products[2]?.id ?? 'p-003', orderedQuantity: 30, receivedQuantity: 30, unitCostMinor: 1500, currency: 'EUR' }]
  }
];

const demoCycleCounts: any[] = [
  {
    id: 'cc-001', warehouseId: 'wh-paris-001', reference: 'CC-2026-01', notes: 'Comptage mensuel', status: 'OPEN',
    createdAt: '2026-01-06T00:00:00Z', completedAt: null,
    lines: demoState.products.slice(0, 3).map((product) => ({
      stockId: `stock-wh-paris-001-${product.id}`,
      expectedQuantity: Math.max(0, (product.stock ?? 0)),
      countedQuantity: null, variance: null, notes: null
    }))
  },
  {
    id: 'cc-000', warehouseId: 'wh-lyon-001', reference: 'CC-2025-12', notes: null, status: 'COMPLETED',
    createdAt: '2025-12-15T00:00:00Z', completedAt: '2025-12-16T00:00:00Z', lines: []
  }
];

function demoCategoryNode(category: { id: string; name?: string | null; description?: string | null; displayOrder?: number | null }, parentId: string | null, children: any[] = []): any {
  return {
    id: category.id,
    name: category.name ?? category.id,
    description: category.description ?? null,
    displayOrder: category.displayOrder ?? null,
    parentId,
    translations: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    children
  };
}

const demoCategoryTree: any[] = (() => {
  const fermoirs = demoState.categories.find((c) => c.id === 'c-fermoirs');
  const bijoux = demoState.categories.find((c) => c.id === 'c-bijoux');
  const roots = demoState.categories
    .filter((c) => c.id !== 'c-bijoux')
    .map((c) => (c.id === 'c-fermoirs' && bijoux ? demoCategoryNode(c, null, [demoCategoryNode(bijoux, 'c-fermoirs')]) : demoCategoryNode(c, null)));
  void fermoirs;
  return roots;
})();

function findCategoryLocation(nodes: any[], id: string): { node: any; list: any[]; index: number } | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) return { node: nodes[i], list: nodes, index: i };
    const found = findCategoryLocation(nodes[i].children ?? [], id);
    if (found) return found;
  }
  return null;
}

function flattenDemoCategories(nodes: any[], out: any[] = []): any[] {
  for (const node of nodes) {
    out.push(node);
    flattenDemoCategories(node.children ?? [], out);
  }
  return out;
}

function categorySubtreeContains(node: any, id: string): boolean {
  if (node.id === id) return true;
  return (node.children ?? []).some((child: any) => categorySubtreeContains(child, id));
}

const demoTagGroupsState: any[] = (() => {
  const names = [...new Set(demoState.products.flatMap((product) => product.tags ?? []))].sort((a, b) => a.localeCompare(b));
  const preferredA = new Set(['acier 316l', 'or', 'chaîne', 'forçat', 'vénitienne', 'câble', 'apprêt']);
  const makeTag = (name: string, groupId: string, groupName: string, index: number) => ({ id: `tag-${groupId}-${index}`, groupId, groupName, name, slug: name, displayOrder: index, createdAt: '2026-01-01T00:00:00Z' });
  const groupA = names.filter((name) => preferredA.has(name));
  const groupB = names.filter((name) => !preferredA.has(name));
  return [
    { id: 'tag-group-matieres', name: 'Matières & finitions', slug: 'matieres-finitions', displayOrder: 0, createdAt: '2026-01-01T00:00:00Z', tags: groupA.map((name, i) => makeTag(name, 'tag-group-matieres', 'Matières & finitions', i)) },
    { id: 'tag-group-usages', name: 'Usages', slug: 'usages', displayOrder: 1, createdAt: '2026-01-01T00:00:00Z', tags: groupB.map((name, i) => makeTag(name, 'tag-group-usages', 'Usages', i)) }
  ];
})();

function findDemoTag(id: string): { tag: any; group: any } | null {
  for (const group of demoTagGroupsState) {
    const tag = (group.tags ?? []).find((item: any) => item.id === id);
    if (tag) return { tag, group };
  }
  return null;
}

const demoAttributesState: any[] = [
  {
    id: 'attr-finition', name: 'Finition', type: 'DROPDOWN', displayOrder: 0, createdAt: '2026-01-01T00:00:00Z',
    options: [
      { id: 'opt-finition-dore', attributeId: 'attr-finition', value: 'dore', label: 'Doré', displayOrder: 0, active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'opt-finition-argente', attributeId: 'attr-finition', value: 'argente', label: 'Argenté', displayOrder: 1, active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'opt-finition-rose', attributeId: 'attr-finition', value: 'rose', label: 'Or rose', displayOrder: 2, active: true, createdAt: '2026-01-01T00:00:00Z' }
    ]
  },
  {
    id: 'attr-couleur', name: 'Couleur', type: 'COLOR', displayOrder: 1, createdAt: '2026-01-01T00:00:00Z',
    options: [
      { id: 'opt-couleur-or', attributeId: 'attr-couleur', value: 'or', label: 'Or', colorHex: '#D4AF37', displayOrder: 0, active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'opt-couleur-argent', attributeId: 'attr-couleur', value: 'argent', label: 'Argent', colorHex: '#C0C0C0', displayOrder: 1, active: true, createdAt: '2026-01-01T00:00:00Z' }
    ]
  },
  {
    id: 'attr-taille', name: 'Taille', type: 'SIZE', displayOrder: 2, createdAt: '2026-01-01T00:00:00Z',
    options: [
      { id: 'opt-taille-s', attributeId: 'attr-taille', value: 'S', label: 'S', displayOrder: 0, active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'opt-taille-m', attributeId: 'attr-taille', value: 'M', label: 'M', displayOrder: 1, active: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'opt-taille-l', attributeId: 'attr-taille', value: 'L', label: 'L', displayOrder: 2, active: true, createdAt: '2026-01-01T00:00:00Z' }
    ]
  }
];

const demoAttributeSetsState: any[] = [
  {
    id: 'aset-bijoux', name: 'Bijoux finition', description: 'Attributs des bijoux et apprêts dorés.', createdAt: '2026-01-01T00:00:00Z',
    attributes: [demoAttributesState[0], demoAttributesState[1]]
  },
  {
    id: 'aset-aprets', name: 'Apprêts & tailles', description: null, createdAt: '2026-01-01T00:00:00Z',
    attributes: [demoAttributesState[0], demoAttributesState[2]]
  }
];

const demoProductMediaState = new Map<string, any[]>();
const demoVariantDocumentsState = new Map<string, any[]>();
const demoProductDocumentsState = new Map<string, any[]>();
const demoMediaAssetsState = new Map<string, any>();

const demoSlaConfigs: any[] = [
  { id: 'sla-cfg-1', name: 'Validation sous 4 h', orderStatus: 'PAID', thresholdMinutes: 240, escalationThresholdMinutes: 480, priority: 'HIGH', active: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: null },
  { id: 'sla-cfg-2', name: 'Expédition sous 24 h', orderStatus: 'VALIDATED', thresholdMinutes: 1440, escalationThresholdMinutes: 2880, priority: 'CRITICAL', active: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: null }
];
const demoSlaBreaches: any[] = [
  { id: 'sla-br-1', slaConfigId: 'sla-cfg-1', slaConfigName: 'Validation sous 4 h', orderId: demoState.orders[0]?.id ?? 'o-001', orderStatus: 'PAID', breachedAt: '2026-01-06T10:00:00Z', escalatedAt: null, resolvedAt: null, resolvedBy: null, notes: null, createdAt: '2026-01-06T10:00:00Z' },
  { id: 'sla-br-2', slaConfigId: 'sla-cfg-2', slaConfigName: 'Expédition sous 24 h', orderId: demoState.orders[1]?.id ?? 'o-002', orderStatus: 'VALIDATED', breachedAt: '2026-01-05T08:00:00Z', escalatedAt: '2026-01-06T08:00:00Z', resolvedAt: null, resolvedBy: null, notes: null, createdAt: '2026-01-05T08:00:00Z' },
  { id: 'sla-br-3', slaConfigId: 'sla-cfg-1', slaConfigName: 'Validation sous 4 h', orderId: demoState.orders[2]?.id ?? 'o-003', orderStatus: 'PAID', breachedAt: '2026-01-02T09:00:00Z', escalatedAt: null, resolvedAt: '2026-01-02T15:00:00Z', resolvedBy: 'admin@holyeye.example', notes: 'Validée après contrôle', createdAt: '2026-01-02T09:00:00Z' }
];

function demoSlugify(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const demoSeoEntriesState: any[] = [
  ...demoState.categories.filter((c) => c.seoMetadata?.urlSlug).map((c) => ({
    id: c.seoMetadata!.id, entityId: c.id, entityType: 'CATEGORY', urlSlug: c.seoMetadata!.urlSlug,
    metaTitle: c.name, metaDescription: c.description ?? null, keywords: null, canonicalUrl: null,
    noindex: false, structuredData: null, createdAt: '2026-01-01T00:00:00Z'
  })),
  ...demoState.products.slice(0, 2).map((p) => ({
    id: `seo-${p.id}`, entityId: p.id, entityType: 'PRODUCT', urlSlug: demoSlugify(p.name),
    metaTitle: p.name, metaDescription: p.description ?? null, keywords: null, canonicalUrl: null,
    noindex: false, structuredData: null, createdAt: '2026-01-01T00:00:00Z'
  }))
];

const demoPromotionsState: any[] = [
  { id: 'promo-1', name: 'Bienvenue −10 %', code: 'BIENVENUE10', type: 'PERCENTAGE', value: 10, currency: 'EUR', active: true, autoApply: false, startsAt: '2026-01-01T00:00:00Z', endsAt: null, maxUses: 100, usedCount: 12, allowStacking: false, priority: 1, excludeDiscountedItems: false, minOrderAmountMinor: null, valueMinor: null },
  { id: 'promo-2', name: 'Livraison offerte dès 80 €', code: null, type: 'FREE_SHIPPING', value: null, currency: null, active: true, autoApply: true, startsAt: null, endsAt: null, maxUses: null, usedCount: 34, allowStacking: true, priority: 2, excludeDiscountedItems: false, minOrderAmountMinor: 8000, valueMinor: null }
];
const demoCurrencyRatesState: any[] = [
  { id: 'fx-1', baseCurrency: 'EUR', targetCurrency: 'USD', rate: 1.08, active: true, updatedAt: '2026-01-05T00:00:00Z' },
  { id: 'fx-2', baseCurrency: 'EUR', targetCurrency: 'GBP', rate: 0.85, active: true, updatedAt: '2026-01-05T00:00:00Z' },
  { id: 'fx-3', baseCurrency: 'EUR', targetCurrency: 'CHF', rate: 0.94, active: false, updatedAt: '2025-12-20T00:00:00Z' }
];
const demoMultiPricesState: any[] = demoState.products.slice(0, 4).map((product, index) => ({
  id: `mp-${product.id}`, productId: product.id, currency: index % 2 === 0 ? 'USD' : 'GBP', priceMinor: Math.round((product.priceMinor ?? 0) * (index % 2 === 0 ? 1.08 : 0.85))
}));

const demoPickupRelaysState: any[] = [
  { id: 'relay-1', code: 'RELAY-PARIS-01', name: 'Tabac du Centre', provider: 'Boxtal', countryCode: 'FR', postalCode: '75011', city: 'Paris', addressLine1: '12 rue des Lilas', addressLine2: null, phone: '0102030405', latitude: 48.8566, longitude: 2.3522, pickupFeeMinor: 350, currency: 'EUR', isActive: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: null },
  { id: 'relay-2', code: 'RELAY-LYON-01', name: 'Librairie Sud', provider: 'Mondial Relay', countryCode: 'FR', postalCode: '69002', city: 'Lyon', addressLine1: '4 place Bellecour', addressLine2: null, phone: null, latitude: 45.7579, longitude: 4.832, pickupFeeMinor: 290, currency: 'EUR', isActive: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: null }
];

function demoWaveItemsFromValidatedOrders(): any[] {
  return demoState.orders
    .filter((order) => order.status === 'VALIDATED')
    .flatMap((order) =>
      (order.items ?? []).map((item: any, index: number) => ({
        id: `pwi-${order.id}-${index}`,
        orderId: order.id,
        orderItemId: item.id ?? null,
        productName: item.product?.name ?? productLabel(item.product?.id ?? ''),
        productSku: item.product?.sku ?? null,
        allocatedQuantity: item.quantity ?? 0,
        pickedQuantity: 0,
        status: 'PENDING'
      }))
    );
}

const demoWavesState: any[] = [
  {
    id: 'wave-demo-1', warehouseId: 'wh-paris-001', warehouseName: 'Entrepôt Paris Nord', status: 'PENDING',
    pickerId: null, pickerName: null, notes: 'Vague du matin (démo)', totalItems: 0, pickedItems: 0,
    createdAt: '2026-01-06T08:00:00Z', updatedAt: null, completedAt: null,
    items: demoWaveItemsFromValidatedOrders()
  }
];
demoWavesState[0].totalItems = demoWavesState[0].items.length;

const demoCategoryMediaState = new Map<string, any[]>();

const demoReportSchedules = [
  { id: 'sched-001', reportType: 'dashboard', frequency: 'weekly', recipientEmail: 'admin@holyeye.example', format: 'csv', active: true, lastSentAt: '2026-01-05T06:00:00Z', createdAt: '2026-01-01T06:00:00Z' },
  { id: 'sched-002', reportType: 'products', frequency: 'monthly', recipientEmail: 'admin@holyeye.example', format: 'xlsx', active: false, lastSentAt: null, createdAt: '2026-01-02T06:00:00Z' }
];

function reportPeriod(params: URLSearchParams): { periodStart: string; periodEnd: string; generatedAt: string } {
  return {
    periodStart: params.get('periodStart') ?? '2026-01-01',
    periodEnd: params.get('periodEnd') ?? '2026-01-31',
    generatedAt: new Date().toISOString()
  };
}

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

function recordDemoRefund(orderId: string, body: any): any {
  const refund = {
    id: `ref-${Date.now()}`,
    orderId,
    amountMinor: body?.amountMinor ?? null,
    currency: body?.currency ?? 'EUR',
    reason: body?.reason ?? null,
    reference: body?.reference ?? null,
    status: 'SUCCEEDED',
    refundedAt: new Date().toISOString()
  };
  (demoState as any).refunds = (demoState as any).refunds ?? {};
  (demoState as any).refunds[orderId] = [refund, ...((demoState as any).refunds[orderId] ?? [])];
  return refund;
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
  const tag = params.get('tag') ?? '';
  const minPrice = Number(params.get('minPrice') ?? '0');
  const maxPrice = Number(params.get('maxPrice') ?? '999999');
  const featured = params.get('featured');
  let items = demoState.products.filter((product) => {
    const haystack = `${product.name} ${product.sku ?? ''} ${product.description ?? ''} ${(product.tags ?? []).join(' ')} ${product.brandName ?? ''}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (categoryIds.length > 0 && !(product.categoryIds ?? []).some((id) => categoryIds.includes(id))) return false;
    if (brandId && product.brandId !== brandId) return false;
    if (tag && !(product.tags ?? []).includes(tag)) return false;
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

const demoGuestCart: CartDto = { id: 'guest-cart-demo', items: [], currency: 'EUR', totalMinor: 0, totalTaxMinor: 0, totalIncludingTaxMinor: 0 };

function recalcGuestCart(): CartDto {
  let totalMinor = 0;
  let totalTaxMinor = 0;
  let totalIncludingTaxMinor = 0;
  for (const item of demoGuestCart.items ?? []) {
    const product = findProduct(item.product?.id);
    const lineHtMinor = (item.priceMinor ?? 0) * (item.quantity ?? 0);
    const rate = product?.taxRate ?? item.taxRate ?? 20;
    const lineTaxMinor = Math.round(lineHtMinor * (rate / 100));
    item.subtotalMinor = lineHtMinor;
    item.taxRate = rate;
    item.priceIncludingTaxMinor = Math.round((item.priceMinor ?? 0) * (1 + rate / 100));
    item.subtotalIncludingTaxMinor = lineHtMinor + lineTaxMinor;
    totalMinor += lineHtMinor;
    totalTaxMinor += lineTaxMinor;
    totalIncludingTaxMinor += lineHtMinor + lineTaxMinor;
  }
  demoGuestCart.totalMinor = totalMinor;
  demoGuestCart.totalTaxMinor = totalTaxMinor;
  demoGuestCart.totalIncludingTaxMinor = totalIncludingTaxMinor;
  return demoGuestCart;
}

function addToGuestCart(productId: string, variantId: string | undefined, quantity: number): CartDto {
  const product = findProduct(productId) ?? fail(404, 'Produit introuvable.');
  const variant = findVariant(productId, variantId);
  const minimum = variant?.minOrderQuantity ?? product.minOrderQuantity ?? 1;
  const step = variant?.quantityStep ?? product.quantityStep ?? 1;
  const applied = Math.max(minimum, Math.ceil(quantity / step) * step);
  const existing = (demoGuestCart.items ?? []).find(
    (item) => item.product?.id === productId && item.productVariantId === variant?.id
  );
  if (existing) {
    existing.quantity = (existing.quantity ?? 0) + applied;
    existing.priceMinor = demoEffectivePrice(productId, variant?.id, existing.quantity).priceMinor;
  } else {
    demoGuestCart.items = [...(demoGuestCart.items ?? []), cartItemFor(product, variant?.id, applied)];
  }
  return recalcGuestCart();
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
      const emailLower = (credentials.email ?? '').toLowerCase();
      const superAdmin = emailLower.startsWith('superadmin');
      const admin = superAdmin || emailLower.startsWith('admin');
      return of(
        ok({
          accessToken: `demo-access-${admin ? 'admin' : 'business'}-${Date.now()}`,
          refreshToken: `demo-refresh-${admin ? 'admin' : 'business'}`,
          tokenType: 'Bearer',
          expiresIn: 3600,
          role: superAdmin ? 'ROLE_SUPER_ADMIN' : admin ? 'ROLE_ADMIN' : 'ROLE_BUSINESS'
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
    if (path === '/api/v1/auth/register' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/auth/verify-email/request' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/auth/verify-email' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/auth/password-reset/request' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/auth/password-reset' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/auth/mfa/reset/request' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/auth/mfa/reset/confirm' && method === 'POST') return of(ok({ message: 'ok' }));

    // ---------- Site settings ----------
    if (path === '/api/v1/site-settings' && method === 'GET') return of(ok(SITE_SETTINGS));
    if (path === '/api/v1/admin/site-settings' && method === 'GET') return of(ok(SITE_SETTINGS));

    // ---------- Profil / société ----------
    if (path === '/api/v1/profile' && method === 'GET') return of(ok(currentUser(request)));
    if (path === '/api/v1/profile' && (method === 'PATCH' || method === 'PUT')) {
      const body = bodyOf<any>(request);
      const u = { ...currentUser(request), ...body };
      const idx = demoState.users.findIndex(x => x.id === u.id);
      if (idx >= 0) demoState.users[idx] = { ...demoState.users[idx], ...u };
      return of(ok(u));
    }
    if (path === '/api/v1/profile/password' && method === 'PUT') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/profile/email-change' && method === 'POST') return of(ok({ message: 'ok' }));
    if (path === '/api/v1/profile/mfa/setup' && method === 'POST') return of(ok({ secret: 'DEMOSECRETBASE32', otpauth_uri: 'otpauth://totp/Holyeye:demo?secret=DEMOSECRETBASE32&issuer=Holyeye' }));
    if (path === '/api/v1/profile/mfa/enable' && method === 'POST') { const u=currentUser(request); u.isMfaEnabled = true as any; return of(ok({ message: 'ok' })); }
    if (path === '/api/v1/profile/mfa/reset' && method === 'POST') { const u=currentUser(request); u.isMfaEnabled = false as any; return of(ok({ message: 'ok' })); }
    if (path === '/api/v1/profile/notification-preferences' && method === 'GET') {
      return of(ok([
        { id: 'np1', createdAt: '2026-01-01T00:00:00Z', enabled: true, type: 'ORDER_CONFIRMATION' },
        { id: 'np2', createdAt: '2026-01-01T00:00:00Z', enabled: true, type: 'SHIPPING_CONFIRMATION' },
        { id: 'np3', createdAt: '2026-01-01T00:00:00Z', enabled: false, type: 'CART_ABANDONMENT' }
      ]));
    }
    if (path === '/api/v1/profile/notification-preferences' && method === 'PUT') {
      const body = bodyOf<any>(request);
      return of(ok({ id: 'np-' + (body.type ?? 'x'), createdAt: '2026-01-01T00:00:00Z', enabled: !!body.enabled, type: body.type }));
    }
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
      profile.kybStatus = (body.kybStatus ?? 'VERIFIED') as typeof profile.kybStatus;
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
    if (path === '/api/v1/profile/addresses/bulk' && method === 'POST') {
      const body = bodyOf<any>(request);
      const ops = body.operations ?? [];
      const createdIds: string[] = []; const updatedIds: string[] = []; const deletedIds: string[] = []; const errors: string[] = [];
      for (const op of ops) {
        try {
          if (op.type === 'CREATE') { const id = `addr-${Date.now()}-${createdIds.length}`; demoState.addresses = [...demoState.addresses, { ...op.address, id }]; createdIds.push(id); }
          else if (op.type === 'UPDATE' && op.id) { demoState.addresses = demoState.addresses.map((i) => i.id === op.id ? { ...i, ...op.address, id: op.id } : i); updatedIds.push(op.id); }
          else if (op.type === 'DELETE' && op.id) { demoState.addresses = demoState.addresses.filter((i) => i.id !== op.id); deletedIds.push(op.id); }
        } catch (e: any) { errors.push(String(e?.message ?? e)); }
      }
      return of(ok({ createdIds, updatedIds, deletedIds, errors }));
    }
    const addressMatch = path.match(/^\/api\/v1\/profile\/addresses\/([^/]+)$/);
    if (addressMatch && method === 'PUT') {
      const address = bodyOf<UserAddressDto>(request);
      const updated = { ...address, id: addressMatch[1] };
      demoState.addresses = demoState.addresses.map((item) => (item.id === addressMatch[1] ? updated : item));
      return of(ok(updated));
    }
    if (addressMatch && method === 'PATCH') {
      const address = bodyOf<UserAddressDto>(request);
      const updated = { ...(demoState.addresses.find((i) => i.id === addressMatch[1]) ?? {}), ...address, id: addressMatch[1] };
      demoState.addresses = demoState.addresses.map((item) => (item.id === addressMatch[1] ? updated : item));
      return of(ok(updated));
    }
    if (addressMatch && method === 'DELETE') {
      demoState.addresses = demoState.addresses.filter((item) => item.id !== addressMatch[1]);
      return of(ok(undefined));
    }

    // ---------- Taxonomie ----------
    if (path === '/api/v1/tag-groups' && method === 'GET') return of(ok(demoResponse(demoTagGroupsState)));
    if (path === '/api/v1/tag-groups/reorder' && method === 'POST') {
      const ids = bodyOf<string[]>(request);
      ids.forEach((id, index) => {
        const group = demoTagGroupsState.find((item) => item.id === id);
        if (group) group.displayOrder = index;
      });
      demoTagGroupsState.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    if (path === '/api/v1/tag-groups' && method === 'POST') {
      const group = { id: `tag-group-${Date.now()}`, createdAt: new Date().toISOString(), tags: [], ...bodyOf<any>(request) };
      demoTagGroupsState.push(group);
      return of(ok(demoResponse(group)));
    }
    const tagGroupMatch = path.match(/^\/api\/v1\/tag-groups\/([^/]+)$/);
    if (tagGroupMatch && method === 'PUT') {
      const group = demoTagGroupsState.find((item) => item.id === tagGroupMatch[1]) ?? fail(404, 'Groupe introuvable.');
      Object.assign(group, bodyOf<any>(request));
      return of(ok(demoResponse(group)));
    }
    if (tagGroupMatch && method === 'DELETE') {
      const index = demoTagGroupsState.findIndex((item) => item.id === tagGroupMatch[1]);
      if (index < 0) fail(404, 'Groupe introuvable.');
      demoTagGroupsState.splice(index, 1);
      return of(noContent());
    }
    if (path === '/api/v1/tags' && method === 'GET') {
      return of(ok(demoTagGroupsState.flatMap((group) => group.tags ?? [])));
    }
    if (path === '/api/v1/tags' && method === 'POST') {
      const body = bodyOf<any>(request);
      const group = demoTagGroupsState.find((item) => item.id === body.groupId) ?? fail(404, 'Groupe introuvable.');
      const tag = { id: `tag-${Date.now()}`, createdAt: new Date().toISOString(), ...body, groupName: group.name };
      group.tags = [...(group.tags ?? []), tag];
      return of(ok(demoResponse(tag)));
    }
    const tagGroupTagsMatch = path.match(/^\/api\/v1\/tags\/group\/([^/]+)\/reorder$/);
    if (tagGroupTagsMatch && method === 'POST') {
      const group = demoTagGroupsState.find((item) => item.id === tagGroupTagsMatch[1]) ?? fail(404, 'Groupe introuvable.');
      const ids = bodyOf<string[]>(request);
      ids.forEach((id, index) => {
        const tag = (group.tags ?? []).find((item: any) => item.id === id);
        if (tag) tag.displayOrder = index;
      });
      group.tags.sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    const tagGroupListMatch = path.match(/^\/api\/v1\/tags\/group\/([^/]+)$/);
    if (tagGroupListMatch && method === 'GET') {
      const group = demoTagGroupsState.find((item) => item.id === tagGroupListMatch[1]);
      return of(ok(group?.tags ?? []));
    }
    const tagItemMatch = path.match(/^\/api\/v1\/tags\/([^/]+)$/);
    if (tagItemMatch && method === 'PUT') {
      const found = findDemoTag(tagItemMatch[1]) ?? fail(404, 'Tag introuvable.');
      const body = bodyOf<any>(request);
      const targetGroup = demoTagGroupsState.find((item) => item.id === (body.groupId ?? found.group.id)) ?? found.group;
      Object.assign(found.tag, body, { groupName: targetGroup.name });
      if (targetGroup.id !== found.group.id) {
        found.group.tags = (found.group.tags ?? []).filter((item: any) => item.id !== found.tag.id);
        targetGroup.tags = [...(targetGroup.tags ?? []), found.tag];
      }
      return of(ok(demoResponse(found.tag)));
    }
    if (tagItemMatch && method === 'DELETE') {
      const found = findDemoTag(tagItemMatch[1]) ?? fail(404, 'Tag introuvable.');
      found.group.tags = (found.group.tags ?? []).filter((item: any) => item.id !== found.tag.id);
      return of(noContent());
    }

    // ---------- Attributs & sets (admin) ----------
    const buildAttributeOptions = (attributeId: string, options: any[] = []) =>
      options.map((option: any, index: number) => ({ id: `opt-${Date.now()}-${index}`, attributeId, createdAt: new Date().toISOString(), ...option }));
    const resolveSetAttributes = (refs: any[] = []) =>
      refs.map((ref: any) => {
        const attribute = demoAttributesState.find((item) => item.id === ref.id) ?? fail(404, `Attribut introuvable : ${ref.id ?? '?'}`);
        return attribute;
      });
    if (path === '/api/v1/attribute-sets' && method === 'GET') return of(ok(demoResponse(demoAttributeSetsState)));
    if (path === '/api/v1/attribute-sets' && method === 'POST') {
      const body = bodyOf<any>(request);
      const set = {
        id: `aset-${Date.now()}`, createdAt: new Date().toISOString(), updatedAt: null,
        name: body.name, description: body.description ?? null,
        attributes: resolveSetAttributes(body.attributes ?? [])
      };
      demoAttributeSetsState.push(set);
      return of(ok(demoResponse(set)));
    }
    const attributeSetMatch = path.match(/^\/api\/v1\/attribute-sets\/([^/]+)$/);
    if (attributeSetMatch && method === 'PUT') {
      const set = demoAttributeSetsState.find((item) => item.id === attributeSetMatch[1]) ?? fail(404, 'Set introuvable.');
      const body = bodyOf<any>(request);
      set.name = body.name ?? set.name;
      set.description = body.description ?? null;
      set.attributes = resolveSetAttributes(body.attributes ?? []);
      set.updatedAt = new Date().toISOString();
      return of(ok(demoResponse(set)));
    }
    if (attributeSetMatch && method === 'DELETE') {
      const index = demoAttributeSetsState.findIndex((item) => item.id === attributeSetMatch[1]);
      if (index < 0) fail(404, 'Set introuvable.');
      demoAttributeSetsState.splice(index, 1);
      return of(noContent());
    }
    if (path === '/api/v1/attributes' && method === 'GET') return of(ok(demoResponse(demoAttributesState)));
    if (path === '/api/v1/attributes' && method === 'POST') {
      const body = bodyOf<any>(request);
      const attribute: any = {
        id: `attr-${Date.now()}`, createdAt: new Date().toISOString(), updatedAt: null,
        name: body.name, type: body.type, displayOrder: body.displayOrder ?? 0, options: []
      };
      attribute.options = buildAttributeOptions(attribute.id, body.options ?? []);
      demoAttributesState.push(attribute);
      return of(ok(demoResponse(attribute)));
    }
    const attributeItemMatch = path.match(/^\/api\/v1\/attributes\/([^/]+)$/);
    if (attributeItemMatch && method === 'PUT') {
      const attribute = demoAttributesState.find((item) => item.id === attributeItemMatch[1]) ?? fail(404, 'Attribut introuvable.');
      const body = bodyOf<any>(request);
      attribute.name = body.name ?? attribute.name;
      attribute.type = body.type ?? attribute.type;
      attribute.displayOrder = body.displayOrder ?? attribute.displayOrder;
      attribute.options = buildAttributeOptions(attribute.id, body.options ?? []);
      attribute.updatedAt = new Date().toISOString();
      return of(ok(demoResponse(attribute)));
    }
    if (attributeItemMatch && method === 'DELETE') {
      const index = demoAttributesState.findIndex((item) => item.id === attributeItemMatch[1]);
      if (index < 0) fail(404, 'Attribut introuvable.');
      demoAttributesState.splice(index, 1);
      for (const set of demoAttributeSetsState) {
        set.attributes = (set.attributes ?? []).filter((item: any) => item.id !== attributeItemMatch[1]);
      }
      return of(noContent());
    }
    if (path === '/api/v1/categories/tree' && method === 'GET') return of(ok(demoResponse(demoCategoryTree)));
    if (path === '/api/v1/categories' && method === 'GET') {
      return of(ok(flattenDemoCategories(demoCategoryTree).map((node) => ({
        id: node.id, name: node.name, description: node.description, displayOrder: node.displayOrder, translations: []
      }))));
    }
    if (path === '/api/v1/categories' && method === 'POST') {
      const body = bodyOf<any>(request);
      const node = demoCategoryNode({ id: `c-${Date.now()}`, name: body.name, description: body.description, displayOrder: body.displayOrder }, null);
      demoCategoryTree.push(node);
      return of(ok(demoResponse(node)));
    }
    const categoryChildMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/children$/);
    if (categoryChildMatch && method === 'POST') {
      const parent = findCategoryLocation(demoCategoryTree, categoryChildMatch[1]) ?? fail(404, 'Catégorie parente introuvable.');
      const body = bodyOf<any>(request);
      const node = demoCategoryNode({ id: `c-${Date.now()}`, name: body.name, description: body.description, displayOrder: body.displayOrder }, parent.node.id);
      parent.node.children = [...(parent.node.children ?? []), node];
      return of(ok(demoResponse(node)));
    }
    const categoryMoveRootMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/move-to-root$/);
    if (categoryMoveRootMatch && method === 'PUT') {
      const located = findCategoryLocation(demoCategoryTree, categoryMoveRootMatch[1]) ?? fail(404, 'Catégorie introuvable.');
      located.list.splice(located.index, 1);
      located.node.parentId = null;
      demoCategoryTree.push(located.node);
      return of(ok(demoResponse(located.node)));
    }
    const categoryMoveParentMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/move-to-parent\/([^/]+)$/);
    if (categoryMoveParentMatch && method === 'PUT') {
      const located = findCategoryLocation(demoCategoryTree, categoryMoveParentMatch[1]) ?? fail(404, 'Catégorie introuvable.');
      const target = findCategoryLocation(demoCategoryTree, categoryMoveParentMatch[2]) ?? fail(404, 'Catégorie parente introuvable.');
      if (categorySubtreeContains(located.node, target.node.id)) fail(422, 'Déplacement impossible dans sa propre descendance.');
      located.list.splice(located.index, 1);
      located.node.parentId = target.node.id;
      target.node.children = [...(target.node.children ?? []), located.node];
      return of(ok(demoResponse(located.node)));
    }
    const categoryItemMatch = path.match(/^\/api\/v1\/categories\/([^/]+)$/);
    if (categoryItemMatch && method === 'PUT') {
      const located = findCategoryLocation(demoCategoryTree, categoryItemMatch[1]) ?? fail(404, 'Catégorie introuvable.');
      const body = bodyOf<any>(request);
      located.node.name = body.name ?? located.node.name;
      located.node.description = body.description ?? located.node.description;
      located.node.displayOrder = body.displayOrder ?? located.node.displayOrder;
      located.node.updatedAt = new Date().toISOString();
      return of(ok(demoResponse(located.node)));
    }
    if (categoryItemMatch && method === 'DELETE') {
      const located = findCategoryLocation(demoCategoryTree, categoryItemMatch[1]) ?? fail(404, 'Catégorie introuvable.');
      if ((located.node.children?.length ?? 0) > 0 && params.get('deleteChildren') !== 'true') {
        fail(422, 'Cette catégorie a des sous-catégories : supprime-les aussi ou déplace-les.');
      }
      located.list.splice(located.index, 1);
      return of(noContent());
    }
    if (path === '/api/v1/brands' && method === 'POST') {
      const brand = { id: `b-${Date.now()}`, createdAt: new Date().toISOString(), ...bodyOf<any>(request) };
      demoState.brands.push(brand as any);
      return of(ok(demoResponse(brand)));
    }
    const brandItemMatch = path.match(/^\/api\/v1\/brands\/([^/]+)$/);
    if (brandItemMatch && method === 'PUT') {
      const index = demoState.brands.findIndex((item) => item.id === brandItemMatch[1]);
      if (index < 0) fail(404, 'Marque introuvable.');
      demoState.brands[index] = { ...demoState.brands[index], ...bodyOf<any>(request) } as any;
      return of(ok(demoResponse(demoState.brands[index])));
    }
    if (brandItemMatch && method === 'DELETE') {
      const index = demoState.brands.findIndex((item) => item.id === brandItemMatch[1]);
      if (index < 0) fail(404, 'Marque introuvable.');
      demoState.brands.splice(index, 1);
      return of(noContent());
    }
    if (path === '/api/v1/brands' && method === 'GET') return of(ok(demoState.brands));
    const brandSlugMatch = path.match(/^\/api\/v1\/brands\/slug\/([^/]+)$/);
    if (brandSlugMatch && method === 'GET') {
      const brand = demoState.brands.find((item) => item.slug === decodeURIComponent(brandSlugMatch[1]));
      return brand ? of(ok(brand)) : fail(404, 'Marque introuvable.');
    }

    // ---------- Inventaire (admin) ----------
    const demoWarehouses = DEMO_WAREHOUSES;
    const demoStockFor = (warehouseId: string) => {
      const cached = demoStockCache.get(warehouseId);
      if (cached) return cached;
      const rows = demoState.products.slice(0, 8).map((product, index) => {
        const quantity = Math.max(0, (product.stock ?? 0) - index * 3);
        const reserved = index % 3;
        return {
          id: `stock-${warehouseId}-${product.id}`,
          product: { id: product.id, name: product.name, sku: product.sku },
          warehouse: demoWarehouses.find((item) => item.id === warehouseId) ?? null,
          sku: product.sku,
          quantity,
          reservedQuantity: reserved,
          availableQuantity: Math.max(0, quantity - reserved),
          safetyStock: 10,
          reorderLevel: 15,
          reorderQuantity: 100,
          targetStock: 500,
          lastCountedAt: '2026-01-03T00:00:00Z',
          lastReconciledAt: '2026-01-04T00:00:00Z'
        };
      });
      demoStockCache.set(warehouseId, rows);
      return rows;
    };
    // ---------- Taxes (admin) ----------
    const demoTaxes = demoTaxesState;
    if (path === '/api/v1/admin/taxes/page' && method === 'GET') {
      const paged = page(demoTaxes, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    if (path === '/api/v1/admin/taxes' && method === 'POST') {
      const tax = { id: `tax-${Date.now()}`, ...bodyOf<any>(request) };
      demoTaxes.unshift(tax);
      return of(ok(demoResponse(tax)));
    }
    const taxMatch = path.match(/^\/api\/v1\/admin\/taxes\/([^/]+)$/);
    if (taxMatch && method === 'PUT') {
      const index = demoTaxes.findIndex((item) => item.id === taxMatch[1]);
      if (index < 0) fail(404, 'Barème introuvable.');
      demoTaxes[index] = { ...demoTaxes[index], ...bodyOf<any>(request) };
      return of(ok(demoResponse(demoTaxes[index])));
    }
    if (taxMatch && method === 'DELETE') {
      const index = demoTaxes.findIndex((item) => item.id === taxMatch[1]);
      if (index < 0) fail(404, 'Barème introuvable.');
      demoTaxes.splice(index, 1);
      return of(noContent());
    }

    if (path === '/api/v1/inventory/warehouses' && method === 'GET') return of(ok(demoResponse(demoWarehouses)));
    const warehouseStockMatch = path.match(/^\/api\/v1\/inventory\/warehouses\/([^/]+)\/stock$/);
    if (warehouseStockMatch && method === 'GET') return of(ok(demoResponse(demoStockFor(warehouseStockMatch[1]))));
    const productStockMatch = path.match(/^\/api\/v1\/inventory\/stock\/([^/]+)$/);
    if (productStockMatch && method === 'GET') {
      const rows = demoWarehouses.map((warehouse) => demoStockFor(warehouse.id).find((row) => row.product.id === productStockMatch[1])).filter(Boolean);
      return of(ok(demoResponse(rows)));
    }
    if (path === '/api/v1/inventory/stock/adjust' && method === 'POST') {
      const body = bodyOf<any>(request);
      for (const warehouse of demoWarehouses) {
        const row = demoStockFor(warehouse.id).find((item) => item.id === body.stockId);
        if (row) {
          row.quantity = body.newQuantity ?? row.quantity;
          row.availableQuantity = Math.max(0, row.quantity - (row.reservedQuantity ?? 0));
          row.lastCountedAt = new Date().toISOString();
          return of(ok(demoResponse(row)));
        }
      }
      return fail(404, 'Ligne de stock introuvable.');
    }
    if (path === '/api/v1/inventory/product-stock' && method === 'PATCH') {
      const body = bodyOf<any>(request);
      const product = findProduct(body.productId) ?? fail(404, 'Produit introuvable.');
      const rows = demoStockFor(body.warehouseId);
      let row = rows.find((item) => item.product.id === body.productId);
      if (!row) {
        row = {
          id: `stock-${body.warehouseId}-${body.productId}`,
          product: { id: product.id, name: product.name, sku: product.sku },
          warehouse: demoWarehouses.find((item) => item.id === body.warehouseId) ?? null,
          sku: product.sku, quantity: 0, reservedQuantity: 0, availableQuantity: 0,
          safetyStock: 10, reorderLevel: 15, reorderQuantity: 100, targetStock: 500,
          lastCountedAt: new Date().toISOString(), lastReconciledAt: null
        };
        rows.push(row);
      }
      row.quantity = body.quantity ?? row.quantity;
      row.availableQuantity = Math.max(0, row.quantity - (row.reservedQuantity ?? 0));
      return of(ok(demoResponse(row)));
    }
    if (path === '/api/v1/inventory/stock/transfer' && method === 'POST') {
      const body = bodyOf<any>(request);
      const fromRow = demoStockFor(body.fromWarehouseId).find((item) => item.product.id === body.productId);
      const toRows = demoStockFor(body.toWarehouseId);
      let toRow = toRows.find((item) => item.product.id === body.productId);
      if (!fromRow) return fail(404, 'Stock source introuvable.');
      const quantity = Math.min(body.quantity ?? 0, fromRow.quantity ?? 0);
      fromRow.quantity -= quantity;
      fromRow.availableQuantity = Math.max(0, fromRow.quantity - (fromRow.reservedQuantity ?? 0));
      if (!toRow) {
        toRow = { ...fromRow, id: `stock-${body.toWarehouseId}-${body.productId}`, warehouse: demoWarehouses.find((item) => item.id === body.toWarehouseId) ?? null, quantity: 0, reservedQuantity: 0, availableQuantity: 0 };
        toRows.push(toRow);
      }
      toRow.quantity += quantity;
      toRow.availableQuantity = Math.max(0, toRow.quantity - (toRow.reservedQuantity ?? 0));
      return of(noContent());
    }
    const stockPolicyMatch = path.match(/^\/api\/v1\/inventory\/stock\/([^/]+)\/policy$/);
    if (stockPolicyMatch && method === 'PATCH') {
      const body = bodyOf<any>(request);
      for (const warehouse of demoWarehouses) {
        const row = demoStockFor(warehouse.id).find((item) => item.id === stockPolicyMatch[1]);
        if (row) {
          if (body.reorderLevel !== undefined) row.reorderLevel = body.reorderLevel;
          if (body.reorderQuantity !== undefined) row.reorderQuantity = body.reorderQuantity;
          if (body.safetyStock !== undefined) row.safetyStock = body.safetyStock;
          if (body.targetStock !== undefined) row.targetStock = body.targetStock;
          return of(ok(demoResponse(row)));
        }
      }
      return fail(404, 'Ligne de stock introuvable.');
    }
    if (path === '/api/v1/inventory/stock/reserve' && method === 'POST') {
      const body = bodyOf<any>(request);
      const order = demoState.orders.find((item) => item.id === body.orderId) ?? fail(404, 'Commande introuvable.');
      void order;
      for (const item of body.items ?? []) {
        const rows = demoWarehouses.flatMap((warehouse) => demoStockFor(warehouse.id)).filter((row) => row.product.id === item.productId);
        const available = rows.reduce((sum, row) => sum + Math.max(0, (row.quantity ?? 0) - (row.reservedQuantity ?? 0)), 0);
        if (available < (item.quantity ?? 0)) fail(422, `Stock insuffisant pour le produit ${item.productId}.`);
      }
      for (const item of body.items ?? []) {
        let remaining = item.quantity ?? 0;
        for (const warehouse of demoWarehouses) {
          if (remaining <= 0) break;
          const row = demoStockFor(warehouse.id).find((entry) => entry.product.id === item.productId);
          if (!row) continue;
          const take = Math.min(remaining, Math.max(0, (row.quantity ?? 0) - (row.reservedQuantity ?? 0)));
          row.reservedQuantity = (row.reservedQuantity ?? 0) + take;
          row.availableQuantity = Math.max(0, row.quantity - row.reservedQuantity);
          remaining -= take;
        }
      }
      return of(noContent());
    }

    // ---------- Ordres d'achat & comptages (admin) ----------
    if (path === '/api/v1/inventory/purchase-orders/page' && method === 'GET') {
      const paged = page(demoPurchaseOrders, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    if (path === '/api/v1/inventory/purchase-orders' && method === 'POST') {
      const body = bodyOf<any>(request);
      const order = {
        id: `po-${Date.now()}`,
        supplierName: body.supplierName ?? null,
        supplierReference: body.supplierReference ?? null,
        warehouseId: body.warehouseId,
        status: 'ORDERED',
        expectedAt: body.expectedAt ?? null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        receivedAt: null,
        lines: (body.lines ?? []).map((line: any) => ({
          productId: line.productId,
          orderedQuantity: line.quantity ?? 0,
          receivedQuantity: 0,
          unitCostMinor: line.unitCostMinor ?? null,
          currency: line.currency ?? 'EUR'
        }))
      };
      demoPurchaseOrders.unshift(order);
      return of(ok(demoResponse(order)));
    }
    const poReceiveMatch = path.match(/^\/api\/v1\/inventory\/purchase-orders\/([^/]+)\/receive$/);
    if (poReceiveMatch && method === 'POST') {
      const order = demoPurchaseOrders.find((item) => item.id === poReceiveMatch[1]) ?? fail(404, 'Ordre d’achat introuvable.');
      const body = bodyOf<any>(request);
      for (const lineRequest of body.lines ?? []) {
        const candidates = (order.lines ?? []).filter((line: any) => line.productId === lineRequest.productId);
        const remaining = candidates.reduce((sum: number, line: any) => sum + (line.orderedQuantity - (line.receivedQuantity ?? 0)), 0);
        if ((lineRequest.quantity ?? 0) > remaining) fail(422, 'Quantité reçue supérieure au restant à recevoir.');
        let toApply = lineRequest.quantity ?? 0;
        for (const line of candidates) {
          if (toApply <= 0) break;
          const applied = Math.min(toApply, line.orderedQuantity - (line.receivedQuantity ?? 0));
          line.receivedQuantity = (line.receivedQuantity ?? 0) + applied;
          toApply -= applied;
        }
        const stockRow = demoStockFor(order.warehouseId).find((item) => item.product.id === lineRequest.productId);
        if (stockRow) {
          stockRow.quantity += lineRequest.quantity ?? 0;
          stockRow.availableQuantity = Math.max(0, stockRow.quantity - (stockRow.reservedQuantity ?? 0));
        }
      }
      order.updatedAt = new Date().toISOString();
      const allReceived = (order.lines ?? []).every((line: any) => (line.receivedQuantity ?? 0) >= line.orderedQuantity);
      order.status = allReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
      if (allReceived) order.receivedAt = new Date().toISOString();
      return of(ok(demoResponse(order)));
    }
    if (path === '/api/v1/inventory/cycle-counts/page' && method === 'GET') {
      const paged = page(demoCycleCounts, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    if (path === '/api/v1/inventory/cycle-counts' && method === 'POST') {
      const body = bodyOf<any>(request);
      const count = {
        id: `cc-${Date.now()}`,
        warehouseId: body.warehouseId,
        reference: body.reference ?? null,
        notes: body.notes ?? null,
        status: 'OPEN',
        createdAt: new Date().toISOString(),
        completedAt: null,
        lines: demoStockFor(body.warehouseId).map((row: any) => ({
          stockId: row.id,
          expectedQuantity: row.quantity ?? 0,
          countedQuantity: null,
          variance: null,
          notes: null
        }))
      };
      demoCycleCounts.unshift(count);
      return of(ok(demoResponse(count)));
    }
    const ccCompleteMatch = path.match(/^\/api\/v1\/inventory\/cycle-counts\/([^/]+)\/complete$/);
    if (ccCompleteMatch && method === 'POST') {
      const count = demoCycleCounts.find((item) => item.id === ccCompleteMatch[1]) ?? fail(404, 'Comptage introuvable.');
      if (count.status !== 'OPEN') fail(422, 'Ce comptage n’est pas ouvert.');
      const body = bodyOf<any>(request);
      const byStockId = new Map<string, any>((body.lines ?? []).map((line: any) => [line.stockId, line]));
      for (const line of count.lines ?? []) {
        const counted = byStockId.get(line.stockId);
        if (!counted) continue;
        line.countedQuantity = counted.countedQuantity;
        line.variance = counted.countedQuantity - line.expectedQuantity;
        line.notes = counted.notes ?? null;
        const stockRow = demoStockFor(count.warehouseId).find((item) => item.id === line.stockId);
        if (stockRow) {
          stockRow.quantity = counted.countedQuantity;
          stockRow.availableQuantity = Math.max(0, stockRow.quantity - (stockRow.reservedQuantity ?? 0));
          stockRow.lastCountedAt = new Date().toISOString();
        }
      }
      count.status = 'COMPLETED';
      count.completedAt = new Date().toISOString();
      return of(ok(demoResponse(count)));
    }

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
    const variantReorderMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/variants\/reorder$/);
    if (variantReorderMatch && method === 'POST') {
      const product: any = findProduct(variantReorderMatch[1]) ?? fail(404, 'Produit introuvable.');
      const ids = bodyOf<string[]>(request);
      ids.forEach((id, index) => {
        const variant = (product.variants ?? []).find((item: any) => item.id === id);
        if (variant) variant.displayOrder = index;
      });
      product.variants = [...(product.variants ?? [])].sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    const variantCreateMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/variants$/);
    if (variantCreateMatch && method === 'POST') {
      const product: any = findProduct(variantCreateMatch[1]) ?? fail(404, 'Produit introuvable.');
      const body = bodyOf<any>(request);
      const variant: any = {
        id: `var-${Date.now()}`,
        createdAt: new Date().toISOString(),
        currency: product.currency,
        isActive: body.isActive ?? true,
        ...body,
        attributeValues: (body.attributeValues ?? []).map((item: any, index: number) => ({ id: `pav-${Date.now()}-${index}`, createdAt: new Date().toISOString(), ...item }))
      };
      product.variants = [...(product.variants ?? []), variant];
      return of(ok(demoResponse(variant)));
    }
    const variantItemMatch = path.match(/^\/api\/v1\/variants\/([^/]+)$/);
    if (variantItemMatch && method === 'PUT') {
      const product = demoState.products.find((item) => (item.variants ?? []).some((variant) => variant.id === variantItemMatch[1])) ?? fail(404, 'Variante introuvable.');
      const variant: any = (product.variants ?? []).find((item) => item.id === variantItemMatch[1]);
      const body = bodyOf<any>(request);
      Object.assign(variant, body, {
        attributeValues: (body.attributeValues ?? []).map((item: any, index: number) => ({ id: item.id ?? `pav-${Date.now()}-${index}`, createdAt: new Date().toISOString(), ...item }))
      });
      return of(ok(demoResponse(variant)));
    }
    if (variantItemMatch && method === 'DELETE') {
      const product = demoState.products.find((item) => (item.variants ?? []).some((variant) => variant.id === variantItemMatch[1]));
      if (!product) fail(404, 'Variante introuvable.');
      product.variants = (product.variants ?? []).filter((item) => item.id !== variantItemMatch[1]);
      return of(noContent());
    }
    const variantsMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/variants\/(?:active)?$/);
    if (variantsMatch && method === 'GET') {
      const product = findProduct(variantsMatch[1]) ?? fail(404, 'Produit introuvable.');
      const variants = (product.variants ?? []).map((variant) => ({
        ...variant,
        documents: demoVariantDocumentsState.get(variant.id) ?? variant.documents ?? []
      }));
      return of(ok(variants));
    }
    const documentsForProduct = (productId: string): any[] => {
      let docs = demoProductDocumentsState.get(productId);
      if (!docs) {
        docs = demoState.documents.slice(0, 4).map((doc) => ({ ...doc }));
        demoProductDocumentsState.set(productId, docs);
      }
      return docs;
    };
    const documentsMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/documents$/);
    if (documentsMatch && method === 'GET') {
      const product = findProduct(documentsMatch[1]);
      return of(ok(product ? documentsForProduct(documentsMatch[1]) : []));
    }
    if (documentsMatch && method === 'POST') {
      const product = findProduct(documentsMatch[1]) ?? fail(404, 'Produit introuvable.');
      const document = {
        id: `doc-${Date.now()}`,
        type: params.get('type'),
        code: params.get('code'),
        title: params.get('title'),
        mediaId: params.get('mediaId')
      };
      documentsForProduct(product.id as string).push(document);
      return of(ok(demoResponse(document)));
    }
    const documentDeleteMatch = path.match(/^\/api\/v1\/product-documents\/([^/]+)$/);
    if (documentDeleteMatch && method === 'DELETE') {
      for (const docs of [...demoProductDocumentsState.values(), ...demoVariantDocumentsState.values()]) {
        const index = docs.findIndex((item) => item.id === documentDeleteMatch[1]);
        if (index >= 0) {
          docs.splice(index, 1);
          return of(noContent());
        }
      }
      return fail(404, 'Document introuvable.');
    }
    const seedProductMedia = (product: any): any[] => {
      const demoSvg = (from: string, to: string, label: string) =>
        'data:image/svg+xml;charset=UTF-8,' +
        encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><text x="400" y="315" font-family="sans-serif" font-size="42" font-weight="bold" fill="#1c1917" text-anchor="middle">${label}</text></svg>`);
      const variants = product.variants ?? [];
      const items: any[] = [
        { id: `pm-${product.id}-1`, productId: product.id, isPrimary: true, displayOrder: 0, caption: 'Vue principale', createdAt: '2026-01-01T00:00:00Z', mediaAsset: { id: `media-${product.id}-1`, fileName: `${product.sku ?? product.id}-principal.svg`, fileSize: 2048, fileType: 'IMAGE', mimeType: 'image/svg+xml', storagePath: `demo/${product.id}/1.svg`, altText: product.name, url: demoSvg('#d6c48a', '#f5efe0', product.name), createdAt: '2026-01-01T00:00:00Z' } },
        { id: `pm-${product.id}-2`, productId: product.id, isPrimary: false, displayOrder: 1, caption: 'Détail finition', createdAt: '2026-01-01T00:00:00Z', mediaAsset: { id: `media-${product.id}-2`, fileName: `${product.sku ?? product.id}-detail.svg`, fileSize: 2048, fileType: 'IMAGE', mimeType: 'image/svg+xml', storagePath: `demo/${product.id}/2.svg`, altText: `${product.name} — détail`, url: demoSvg('#a8b8d8', '#e8edf5', 'Détail'), createdAt: '2026-01-01T00:00:00Z' } }
      ];
      if (variants.length > 0) {
        items.push({ id: `pm-${product.id}-3`, productId: product.id, variantId: variants[0].id, isPrimary: false, displayOrder: 2, caption: 'Variante', createdAt: '2026-01-01T00:00:00Z', mediaAsset: { id: `media-${product.id}-3`, fileName: `${product.sku ?? product.id}-variante.svg`, fileSize: 2048, fileType: 'IMAGE', mimeType: 'image/svg+xml', storagePath: `demo/${product.id}/3.svg`, altText: `${product.name} — variante`, url: demoSvg('#b7d8b7', '#eef7ee', 'Variante'), createdAt: '2026-01-01T00:00:00Z' } });
      }
      return items;
    };
    const mediaForProduct = (product: any): any[] => {
      let items = demoProductMediaState.get(product.id);
      if (!items) {
        items = seedProductMedia(product);
        demoProductMediaState.set(product.id, items);
      }
      return items;
    };
    const mediaPrimaryMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/media\/primary$/);
    if (mediaPrimaryMatch && method === 'GET') {
      const product = findProduct(mediaPrimaryMatch[1]);
      if (!product) return of(ok(null));
      return of(ok(demoResponse(mediaForProduct(product).find((item) => item.isPrimary) ?? null)));
    }
    const mediaReorderMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/media\/reorder$/);
    if (mediaReorderMatch && method === 'POST') {
      const product = findProduct(mediaReorderMatch[1]) ?? fail(404, 'Produit introuvable.');
      const items = mediaForProduct(product);
      bodyOf<string[]>(request).forEach((id, index) => {
        const item = items.find((entry) => entry.id === id);
        if (item) item.displayOrder = index;
      });
      items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    const mediaMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/media$/);
    if (mediaMatch && method === 'GET') {
      const product = findProduct(mediaMatch[1]);
      if (!product) return of(ok([]));
      return of(ok(demoResponse(mediaForProduct(product))));
    }
    if (mediaMatch && method === 'POST') {
      const product = findProduct(mediaMatch[1]) ?? fail(404, 'Produit introuvable.');
      const mediaAssetId = params.get('mediaAssetId') ?? fail(400, 'mediaAssetId requis.');
      const isPrimary = params.get('isPrimary') === 'true';
      const asset = demoMediaAssetsState.get(mediaAssetId) ?? {
        id: mediaAssetId, fileName: `${mediaAssetId}.bin`, fileSize: 0, fileType: 'IMAGE',
        mimeType: 'application/octet-stream', storagePath: `demo/${mediaAssetId}`, url: '', createdAt: new Date().toISOString()
      };
      const items = mediaForProduct(product);
      if (isPrimary) items.forEach((item) => (item.isPrimary = false));
      const item = {
        id: `pm-${Date.now()}`, productId: product.id, isPrimary, displayOrder: items.length,
        caption: params.get('caption'), createdAt: new Date().toISOString(), mediaAsset: asset
      };
      items.push(item);
      return of(ok(demoResponse(item)));
    }
    const productMediaItemMatch = path.match(/^\/api\/v1\/product-media\/([^/]+)$/);
    if (productMediaItemMatch && method === 'PUT') {
      for (const items of demoProductMediaState.values()) {
        const item = items.find((entry) => entry.id === productMediaItemMatch[1]);
        if (item) {
          if (params.get('isPrimary') === 'true') {
            items.forEach((entry) => (entry.isPrimary = false));
            item.isPrimary = true;
          }
          if (params.has('caption')) item.caption = params.get('caption');
          if (params.has('displayOrder')) item.displayOrder = Number(params.get('displayOrder'));
          return of(ok(demoResponse(item)));
        }
      }
      return fail(404, 'Média introuvable.');
    }
    if (productMediaItemMatch && method === 'DELETE') {
      for (const items of demoProductMediaState.values()) {
        const index = items.findIndex((entry) => entry.id === productMediaItemMatch[1]);
        if (index >= 0) {
          items.splice(index, 1);
          return of(noContent());
        }
      }
      return fail(404, 'Média introuvable.');
    }
    if (path === '/api/v1/media/upload' && method === 'POST') {
      const form = request.body as FormData | null;
      const file = form?.get?.('file') as File | Blob | null;
      const asset: any = {
        id: `media-upload-${Date.now()}`,
        fileName: (file as File)?.name ?? 'fichier-demo.bin',
        fileSize: file?.size ?? 0,
        fileType: params.get('type') ?? 'IMAGE',
        mimeType: (file as File)?.type || 'application/octet-stream',
        storagePath: `demo/upload-${Date.now()}`,
        altText: params.get('altText'),
        url: '',
        createdAt: new Date().toISOString()
      };
      demoMediaAssetsState.set(asset.id, asset);
      return of(ok(demoResponse(asset)));
    }
    const mediaFileMatch = path.match(/^\/api\/v1\/media\/([^/]+)\/file$/);
    if (mediaFileMatch && method === 'GET') {
      const blob = new Blob(['Fichier de démonstration'], { type: 'application/octet-stream' });
      return of(ok(blob));
    }
    const mediaMetaMatch = path.match(/^\/api\/v1\/media\/([^/]+)$/);
    if (mediaMetaMatch && method === 'GET') {
      return of(ok(demoResponse({ id: mediaMetaMatch[1], fileName: 'fichier-demo.bin', fileSize: 22, fileType: 'DOCUMENT', mimeType: 'application/octet-stream', storagePath: `demo/${mediaMetaMatch[1]}`, createdAt: '2026-01-01T00:00:00Z' })));
    }
    if (path === '/api/v1/products' && method === 'POST') {
      const body = bodyOf<any>(request);
      const brand = demoState.brands.find((item) => item.id === body.brandId);
      const product: any = {
        ...body,
        id: `p-${Date.now()}`,
        brandName: brand?.name ?? body.brandName ?? null,
        status: body.status ?? 'DRAFT',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        variants: [],
        productMedia: [],
        documents: body.documents ?? [],
        translations: body.translations ?? [],
        attributeValues: body.attributeValues ?? []
      };
      demoState.products.unshift(product);
      return of(ok(product));
    }
    const productWriteMatch = path.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (productWriteMatch && method === 'PUT') {
      const product: any = findProduct(productWriteMatch[1]) ?? fail(404, 'Produit introuvable.');
      const body = bodyOf<any>(request);
      const brand = demoState.brands.find((item) => item.id === body.brandId);
      Object.assign(product, body, { updatedAt: new Date().toISOString() });
      if (brand) product.brandName = brand.name;
      return of(ok(product));
    }
    if (productWriteMatch && method === 'DELETE') {
      const index = demoState.products.findIndex((item) => item.id === productWriteMatch[1]);
      if (index < 0) fail(404, 'Produit introuvable.');
      demoState.products.splice(index, 1);
      return of(noContent());
    }
    const lifecycleMatch = path.match(/^\/api\/v1\/products\/([^/]+)\/(publish|unpublish|archive|schedule-publish|schedule-unpublish|clear-schedule)$/);
    if (lifecycleMatch && method === 'POST') {
      const product: any = findProduct(lifecycleMatch[1]) ?? fail(404, 'Produit introuvable.');
      const action = lifecycleMatch[2];
      if (action === 'publish') { product.status = 'PUBLISHED'; product.publishedAt = new Date().toISOString(); product.scheduledPublishAt = null; }
      if (action === 'unpublish') { product.status = 'DRAFT'; product.scheduledUnpublishAt = null; }
      if (action === 'archive') product.status = 'ARCHIVED';
      if (action === 'schedule-publish') product.scheduledPublishAt = bodyOf<any>(request).scheduledAt;
      if (action === 'schedule-unpublish') product.scheduledUnpublishAt = bodyOf<any>(request).scheduledAt;
      if (action === 'clear-schedule') { product.scheduledPublishAt = null; product.scheduledUnpublishAt = null; }
      return of(ok(product));
    }
    if (path === '/api/v1/products' && method === 'GET') {
      const paged = page(demoState.products, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(paged));
    }
    const variantDocumentsMatch = path.match(/^\/api\/v1\/product-variants\/([^/]+)\/documents$/);
    const demoVariantDocumentsFor = (variantId: string): any[] => {
      let docs = demoVariantDocumentsState.get(variantId);
      if (!docs) {
        const variant = demoState.products.flatMap((p) => p.variants ?? []).find((v) => v.id === variantId) as any;
        docs = (variant?.documents ?? []).length > 0 ? [...(variant.documents ?? [])] : demoState.documents.slice(0, 2).map((d) => ({ ...d }));
        demoVariantDocumentsState.set(variantId, docs);
      }
      return docs;
    };
    if (variantDocumentsMatch && method === 'GET') return of(ok(demoVariantDocumentsFor(variantDocumentsMatch[1])));
    if (variantDocumentsMatch && method === 'POST') {
      const document = {
        id: `doc-${Date.now()}`,
        type: params.get('type'),
        code: params.get('code'),
        title: params.get('title'),
        mediaId: params.get('mediaId')
      };
      demoVariantDocumentsFor(variantDocumentsMatch[1]).push(document);
      return of(ok(demoResponse(document)));
    }
    const variantMatch = path.match(/^\/api\/v1\/variants\/([^/]+)$/);
    if (variantMatch && method === 'GET') {
      const variant = demoState.products
        .flatMap((product) => product.variants ?? [])
        .find((entry) => entry.id === variantMatch[1]);
      return variant ? of(ok(variant)) : throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Variante introuvable.' } }));
    }
    if (path === '/api/v1/products/sync' && method === 'POST') {
      return of(ok('Synchronisation du catalogue terminée (démo).'));
    }
    if (path === '/api/v1/products/export' && method === 'GET') {
      const format = params.get('format') ?? 'csv';
      const blob =
        format === 'json'
          ? new Blob([JSON.stringify(demoState.products.map((p) => ({ id: p.id, sku: p.sku, name: p.name, priceMinor: p.priceMinor, currency: p.currency, status: p.status })), null, 2)], { type: 'application/json' })
          : format === 'xlsx'
            ? new Blob(['Démo export XLSX'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            : new Blob([`sku,name,priceMinor,currency,status\n${demoState.products.map((p) => `${p.sku ?? ''},${p.name},${p.priceMinor},${p.currency},${p.status}`).join('\n')}\n`], { type: 'text/csv' });
      return of(ok(blob));
    }
    if (path === '/api/v1/products/import' && method === 'POST') {
      const form = request.body as FormData | null;
      const file = form?.get?.('file') as File | null;
      const parse$ = file ? from(file.text()) : of('');
      return parse$.pipe(
        map((text) => {
          const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
          const header = (lines[0] ?? '').split(',').map((h) => h.trim());
          const idx = (name: string) => header.indexOf(name);
          let imported = 0;
          const errors: string[] = [];
          lines.slice(1).forEach((line, rowIndex) => {
            const cols = line.split(',');
            const name = cols[idx('name')] ?? '';
            const priceMinor = Number(cols[idx('priceMinor')] ?? '');
            if (!name || Number.isNaN(priceMinor)) {
              errors.push(`Ligne ${rowIndex + 2} : nom ou prix invalide.`);
              return;
            }
            demoState.products.unshift({
              id: `p-import-${Date.now()}-${rowIndex}`,
              name,
              sku: cols[idx('sku')] || null,
              description: cols[idx('description')] || null,
              priceMinor,
              currency: cols[idx('currency')] || 'EUR',
              taxCode: cols[idx('taxCode')] || null,
              status: 'DRAFT',
              createdAt: new Date().toISOString(),
              variants: [],
              productMedia: []
            } as any);
            imported++;
          });
          return ok(demoResponse({ imported, failed: errors.length, errors }));
        })
      );
    }
    if (path === '/api/v1/products/import/template' && method === 'GET') {
      return of(ok(new Blob(['sku,name,priceMinor,currency,description,taxCode\n'], { type: 'text/csv' })));
    }
    const productMatch = path.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (productMatch && method === 'GET') {
      const product = findProduct(productMatch[1]) ?? fail(404, 'Produit introuvable.');
      return of(ok(product));
    }

    // ---------- Panier invité ----------
    if (path === '/api/v1/cart/guest' && method === 'GET') return of(ok(recalcGuestCart()));
    if (path === '/api/v1/cart/guest/items' && method === 'POST') {
      const input = bodyOf<{ productId: string; quantity: number; productVariantId?: string }>(request);
      return of(ok(addToGuestCart(input.productId, input.productVariantId, input.quantity)));
    }
    if (path === '/api/v1/cart/guest/items' && method === 'DELETE') {
      demoGuestCart.items = [];
      return of(ok(recalcGuestCart()));
    }
    const guestItemMatch = path.match(/^\/api\/v1\/cart\/guest\/items\/([^/]+)$/);
    if (guestItemMatch && method === 'DELETE') {
      const productId = decodeURIComponent(guestItemMatch[1]);
      const variantId = params.get('productVariantId') ?? undefined;
      const quantity = Math.abs(Number(params.get('quantity') ?? '0'));
      const item = (demoGuestCart.items ?? []).find(
        (entry) => entry.product?.id === productId && entry.productVariantId === variantId
      );
      if (item) {
        item.quantity = (item.quantity ?? 0) - quantity;
        if (item.quantity <= 0) {
          demoGuestCart.items = (demoGuestCart.items ?? []).filter((entry) => entry !== item);
        }
      }
      return of(ok(recalcGuestCart()));
    }
    if (path === '/api/v1/cart/guest/validate' && method === 'POST') {
      const cart = recalcGuestCart();
      const itemCount = (cart.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0);
      return of(ok({
        valid: (cart.items ?? []).length > 0,
        itemCount,
        currentTotalMinor: cart.totalMinor ?? 0,
        currency: cart.currency ?? 'EUR',
        errors: (cart.items ?? []).length > 0 ? [] : ['Le panier est vide.']
      }));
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
      const body = bodyOf<any>(request);
      const couponCode = typeof body?.couponCode === 'string' && body.couponCode.trim() ? body.couponCode.trim().toUpperCase() : '';
      const shippingCostMinor = 1250;
      const reverseCharge = cart.reverseChargeApplied ?? false;
      const taxMinor = reverseCharge ? 0 : cart.totalTaxMinor ?? 0;
      const subtotalMinor = cart.totalMinor ?? 0;
      // Demo-only promo semantics: any non-empty code grants 10% off the subtotal.
      const promotionDiscountAmountMinor = couponCode ? Math.round(subtotalMinor * 0.1) : 0;
      const preview: CheckoutPricingPreviewDto = {
        currency: 'EUR',
        pricingMode: 'TAX_EXCLUSIVE',
        subtotalMinor,
        shippingCostMinor,
        shippingTaxMinor: 0,
        taxBreakdownMinor: reverseCharge ? {} : { '20': taxMinor },
        totalTaxMinor: taxMinor,
        totalMinor: subtotalMinor - promotionDiscountAmountMinor + taxMinor + shippingCostMinor,
        reverseChargeApplied: reverseCharge,
        reverseChargeNotice: cart.reverseChargeNotice ?? '',
        promotionCode: couponCode,
        promotionDiscountAmountMinor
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

    // ---------- Contact ----------
    if (path === '/api/v1/contact' && method === 'POST') return of(noContent());

    // ---------- Admin support tickets ----------
    if (path === '/api/v1/admin/tickets' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const sort = params.getAll('sort')[0] ?? 'createdAt,desc';
      const [property, direction] = sort.split(',');
      const factor = direction === 'asc' ? 1 : -1;
      const list = [...((demoState as any).supportTickets ?? [])].sort((left: any, right: any) =>
        String(left[property] ?? '').localeCompare(String(right[property] ?? ''), undefined, { numeric: true }) * factor
      );
      return of(ok(page(list, pageIndex, size)));
    }
    const adminTicketMsg = path.match(/^\/api\/v1\/admin\/tickets\/([^/]+)\/messages$/);
    if (adminTicketMsg && method === 'GET') {
      const msgs = ((demoState as any).ticketMessages ?? {})[adminTicketMsg[1]] ?? [];
      return of(ok({ content: msgs, page: { number: 0, size: 100, totalElements: msgs.length, totalPages: 1 } }));
    }
    if (adminTicketMsg && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).ticketMessages = (demoState as any).ticketMessages ?? {};
      const msg = { id: `tm-${Date.now()}`, ticketId: adminTicketMsg[1], content: body.content, internal: !!body.internal, senderName: 'Admin', createdAt: new Date().toISOString() };
      (demoState as any).ticketMessages[adminTicketMsg[1]] = [...(((demoState as any).ticketMessages[adminTicketMsg[1]] ?? [])), msg];
      return of(ok(msg));
    }
    const adminTicketStatus = path.match(/^\/api\/v1\/admin\/tickets\/([^/]+)\/status$/);
    if (adminTicketStatus && method === 'PUT') {
      const t = ((demoState as any).supportTickets ?? []).find((x: any) => x.id === adminTicketStatus[1]) ?? fail(404, 'Ticket introuvable.');
      t.status = params.get('status') ?? t.status;
      return of(ok(t));
    }
    const adminTicketAssign = path.match(/^\/api\/v1\/admin\/tickets\/([^/]+)\/assign$/);
    if (adminTicketAssign && method === 'PUT') {
      const t = ((demoState as any).supportTickets ?? []).find((x: any) => x.id === adminTicketAssign[1]) ?? fail(404, 'Ticket introuvable.');
      t.assignedToId = params.get('assigneeId') ?? t.assignedToId;
      return of(ok(t));
    }
    const adminTicketOne = path.match(/^\/api\/v1\/admin\/tickets\/([^/]+)$/);
    if (adminTicketOne && method === 'GET') {
      const t = ((demoState as any).supportTickets ?? []).find((x: any) => x.id === adminTicketOne[1]) ?? fail(404, 'Ticket introuvable.');
      return of(ok(t));
    }

    // ---------- Support tickets ----------
    if (path === '/api/v1/tickets' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const sort = params.getAll('sort')[0] ?? 'createdAt,desc';
      const [property, direction] = sort.split(',');
      const factor = direction === 'asc' ? 1 : -1;
      const list = [...((demoState as any).supportTickets ?? [])].sort((left: any, right: any) =>
        String(left[property] ?? '').localeCompare(String(right[property] ?? ''), undefined, { numeric: true }) * factor
      );
      return of(ok(page(list, pageIndex, size)));
    }
    if (path === '/api/v1/tickets' && method === 'POST') {
      const body = bodyOf<any>(request);
      const ticket = { id: `t-${Date.now()}`, createdAt: new Date().toISOString(), status: 'OPEN', priority: body.priority ?? 'MEDIUM', subject: body.subject, description: body.description, orderId: body.orderId };
      (demoState as any).supportTickets = [ticket, ...((demoState as any).supportTickets ?? [])];
      return of(ok(ticket));
    }
    const ticketMatch = path.match(/^\/api\/v1\/tickets\/([^/]+)$/);
    if (ticketMatch && method === 'GET') {
      const t = ((demoState as any).supportTickets ?? []).find((x: any) => x.id === ticketMatch[1]) ?? fail(404, 'Ticket introuvable.');
      return of(ok(t));
    }
    const ticketMsgMatch = path.match(/^\/api\/v1\/tickets\/([^/]+)\/messages$/);
    if (ticketMsgMatch && method === 'GET') {
      const msgs = ((demoState as any).ticketMessages ?? {})[ticketMsgMatch[1]] ?? [];
      return of(ok({ content: msgs, page: { number: 0, size: 100, totalElements: msgs.length, totalPages: 1 } }));
    }
    if (ticketMsgMatch && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).ticketMessages = (demoState as any).ticketMessages ?? {};
      const msg = { id: `tm-${Date.now()}`, ticketId: ticketMsgMatch[1], content: body.content, internal: false, senderName: 'Vous', createdAt: new Date().toISOString() };
      (demoState as any).ticketMessages[ticketMsgMatch[1]] = [...(((demoState as any).ticketMessages[ticketMsgMatch[1]] ?? [])), msg];
      return of(ok(msg));
    }

    // ---------- Support / dossiers commandes ----------
    if (path === '/api/v1/support/orders/page' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      const sort = params.getAll('sort')[0] ?? 'createdAt,desc';
      const [property, direction] = sort.split(',');
      const factor = direction === 'asc' ? 1 : -1;
      const orders = [...demoState.orders].sort((left: any, right: any) => {
        const a = left[property] ?? '';
        const b = right[property] ?? '';
        return String(a).localeCompare(String(b), undefined, { numeric: true }) * factor;
      });
      return of(ok(page(orders, pageIndex, size)));
    }
    const supportOrderMatch = path.match(/^\/api\/v1\/support\/orders\/([^/]+)$/);
    if (supportOrderMatch && method === 'GET') {
      const order = demoState.orders.find((item) => item.id === supportOrderMatch[1]) ?? fail(404, 'Commande introuvable.');
      return of(ok(order));
    }
    const supportOrderSubMatch = path.match(/^\/api\/v1\/support\/orders\/([^/]+)\/(user|history|messages|returns\/page|exchanges\/page|refund)$/);
    if (supportOrderSubMatch && method === 'GET') {
      const order = demoState.orders.find((item) => item.id === supportOrderSubMatch[1]) ?? fail(404, 'Commande introuvable.');
      switch (supportOrderSubMatch[2]) {
        case 'user': {
          const user = demoState.users.find((item) => item.role === 'ROLE_BUSINESS') ?? demoState.users[0] ?? {
            id: 'demo-user', email: 'demo@holyeye.fr', firstName: 'Client', lastName: 'Démo', role: 'ROLE_BUSINESS'
          };
          return of(ok(user));
        }
        case 'history':
          return of(ok({ content: [{ status: order.status, changedAt: order.createdAt, reason: 'Création' }], page: { number: 0, size: 20, totalElements: 1, totalPages: 1 } }));
        case 'messages': {
          const messages = (demoState as any).orderMessages?.[order.id] ?? [];
          return of(ok(page(messages, 0, 100)));
        }
        case 'returns/page':
          return of(ok(page((demoState as any).returns?.[order.id] ?? [], 0, 100)));
        case 'exchanges/page':
          return of(ok(page((demoState as any).exchanges?.[order.id] ?? [], 0, 100)));
      }
    }
    if (supportOrderSubMatch?.[2] === 'messages' && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).orderMessages = (demoState as any).orderMessages ?? {};
      const list = (demoState as any).orderMessages[supportOrderSubMatch[1]] ?? [];
      const message = { id: `om-${Date.now()}`, orderId: supportOrderSubMatch[1], message: body.message, senderType: 'ADMIN', senderName: 'Support', createdAt: new Date().toISOString() };
      (demoState as any).orderMessages[supportOrderSubMatch[1]] = [...list, message];
      return of(ok(message));
    }
    if (supportOrderSubMatch?.[2] === 'refund' && method === 'POST') {
      const order: any = demoState.orders.find((item) => item.id === supportOrderSubMatch[1]) ?? fail(404, 'Commande introuvable.');
      const body = bodyOf<any>(request);
      order.status = 'REFUNDED';
      order.paymentStatus = 'REFUNDED';
      order.refundedAmountMinor = body.amountMinor ?? order.totalMinor;
      recordDemoRefund(supportOrderSubMatch[1], { ...body, amountMinor: order.refundedAmountMinor });
      return of(ok(order));
    }

    // ---------- Commandes ----------
    if (path === '/api/v1/orders/my/page' && method === 'GET') {
      const pageIndex = Number(params.get('page') ?? '0');
      const size = Number(params.get('size') ?? '20');
      return of(ok(page(demoState.orders, pageIndex, size)));
    }
    const historyMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/history$/);
    if (historyMatch && method === 'GET') {
      const order = demoState.orders.find((i) => i.id === historyMatch[1]) ?? fail(404, 'Commande introuvable.');
      return of(ok({ content: [{ status: order.status, changedAt: order.createdAt, reason: 'Création' }], page: { number: 0, size: 20, totalElements: 1, totalPages: 1 } }));
    }
    const messagesMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/messages$/);
    if (messagesMatch && method === 'GET') {
      return of(ok({ content: (demoState as any).orderMessages?.[messagesMatch[1]] ?? [], page: { number: 0, size: 20, totalElements: ((demoState as any).orderMessages?.[messagesMatch[1]] ?? []).length, totalPages: 1 } }));
    }
    if (messagesMatch && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).orderMessages = (demoState as any).orderMessages ?? {};
      const list = (demoState as any).orderMessages[messagesMatch[1]] ?? [];
      const msg = { id: `om-${Date.now()}`, orderId: messagesMatch[1], message: body.message, senderType: 'CUSTOMER', senderName: 'Client', createdAt: new Date().toISOString() };
      (demoState as any).orderMessages[messagesMatch[1]] = [...list, msg];
      return of(ok(msg));
    }
    const returnsMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/returns$/);
    if (returnsMatch && method === 'GET') return of(ok((demoState as any).returns?.[returnsMatch[1]] ?? []));
    if (returnsMatch && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).returns = (demoState as any).returns ?? {};
      const item = { id: `ret-${Date.now()}`, orderId: returnsMatch[1], status: 'REQUESTED', createdAt: new Date().toISOString(), reason: body.reason, notes: body.notes, items: body.items };
      (demoState as any).returns[returnsMatch[1]] = [item, ...((demoState as any).returns[returnsMatch[1]] ?? [])];
      return of(ok(item));
    }
    const exchangesMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/exchanges$/);
    if (exchangesMatch && method === 'GET') return of(ok((demoState as any).exchanges?.[exchangesMatch[1]] ?? []));
    if (exchangesMatch && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).exchanges = (demoState as any).exchanges ?? {};
      const item = { id: `ex-${Date.now()}`, orderId: exchangesMatch[1], status: 'REQUESTED', createdAt: new Date().toISOString(), reason: body.reason, notes: body.notes, items: body.items };
      (demoState as any).exchanges[exchangesMatch[1]] = [item, ...((demoState as any).exchanges[exchangesMatch[1]] ?? [])];
      return of(ok(item));
    }
    const refundsMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/refunds$/);
    if (refundsMatch && method === 'GET') return of(ok((demoState as any).refunds?.[refundsMatch[1]] ?? []));
    const allowedMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/status\/allowed-transitions$/);
    if (allowedMatch && method === 'GET') {
      const order = demoState.orders.find((i) => i.id === allowedMatch[1]);
      const st = order?.status ?? '';
      const allowed = ['CREATED','PENDING_PAYMENT'].includes(st) ? ['PAID','CANCELLED'] : ['CANCELLED'];
      return of(ok({ allowedStatuses: allowed }));
    }
    const payMatch = path.match(/^\/api\/v1\/orders\/([^/]+)\/pay$/);
    if (payMatch && method === 'POST') {
      const order = demoState.orders.find((i) => i.id === payMatch[1]) ?? fail(404, 'Commande introuvable.');
      const methodInput = bodyOf<{ method?: OrderDto['manualPaymentMethod'] }>(request);
      (order as any).status = 'PAID';
      (order as any).paymentStatus = 'PAID';
      (order as any).manualPaymentMethod = methodInput.method ?? 'WIRE_TRANSFER';
      return of(ok(order));
    }

    const intentMatch = path.match(/^\/api\/v1\/payments\/([^/]+)\/intent$/);
    if (intentMatch && method === 'POST') {
      return of(ok({ clientSecret: `demo_client_secret_${intentMatch[1]}` }));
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

    // ---------- Shipping configuration / Boxtal ----------
    if (path === '/api/v1/admin/shipping-config' && method === 'GET') {
      const config = (demoState as any).shippingConfig ?? [
        { key: 'SHIPPING_ENABLED', value: 'true', description: 'Expédition activée' },
        { key: 'DEFAULT_CARRIER', value: 'BOXTAL', description: 'Transporteur par défaut' }
      ];
      return of(ok(config));
    }
    if (path === '/api/v1/admin/shipping-config' && method === 'PUT') {
      const body = bodyOf<any[]>(request);
      (demoState as any).shippingConfig = body;
      return of(ok(body));
    }
    if (path === '/api/v1/admin/shipping/boxtal/config' && method === 'GET') {
      return of(ok({
        enabled: true,
        environment: 'sandbox',
        companyCode: 'DEMO',
        shippingOfferCode: 'STANDARD',
        labelType: 'PDF',
        shipperCompany: 'Holyeye Demo',
        shipperFirstName: 'Jean',
        shipperLastName: 'Dupont',
        shipperStreetNumber: '24',
        shipperStreet: 'rue de la Roquette',
        shipperPostalCode: '75011',
        shipperCity: 'Paris',
        shipperCountryIsoCode: 'FR',
        shipperEmail: 'demo@holyeye.fr',
        shipperPhone: '0100000000',
        defaultContentCategory: 'GENERAL_MERCHANDISE',
        apiKey: 'demo-key',
        hasApiSecret: true
      }));
    }
    if (path === '/api/v1/admin/shipping/boxtal/test-connection' && method === 'POST') {
      return of(ok({ connected: true, environment: 'sandbox', checkedAt: new Date().toISOString() }));
    }
    if (path === '/api/v1/admin/shipping/boxtal/relay-sync' && method === 'POST') {
      const body = bodyOf<any>(request);
      return of(ok({ countryCode: body?.countryCode ?? 'FR', postalCode: body?.postalCode ?? null, networks: body?.networks ?? [], synced: 1, syncedAt: new Date().toISOString() }));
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

    const adminOrderMessages = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/messages$/);
    if (adminOrderMessages && method === 'GET') {
      const list = (demoState as any).orderMessages?.[adminOrderMessages[1]] ?? [];
      return of(ok({ content: list, page: { number: 0, size: 100, totalElements: list.length, totalPages: 1 } }));
    }
    if (adminOrderMessages && method === 'POST') {
      const body = bodyOf<any>(request);
      (demoState as any).orderMessages = (demoState as any).orderMessages ?? {};
      const msg = { id: `om-${Date.now()}`, orderId: adminOrderMessages[1], message: body.message, senderType: 'ADMIN', senderName: 'Admin', createdAt: new Date().toISOString() };
      (demoState as any).orderMessages[adminOrderMessages[1]] = [...(((demoState as any).orderMessages[adminOrderMessages[1]] ?? [])), msg];
      return of(ok(msg));
    }
    const adminReturns = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/returns$/);
    if (adminReturns && method === 'GET') return of(ok((demoState as any).returns?.[adminReturns[1]] ?? []));
    const adminExchanges = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/exchanges$/);
    if (adminExchanges && method === 'GET') return of(ok((demoState as any).exchanges?.[adminExchanges[1]] ?? []));

    const retAction = path.match(/^\/api\/v1\/admin\/orders\/returns\/([^/]+)\/(approve|reject|receive|refund)$/);
    if (retAction && method === 'POST') {
      const all = Object.values(((demoState as any).returns ?? {}) as Record<string, any[]>).flat();
      const item = all.find((r: any) => r.id === retAction[1]) ?? { id: retAction[1] };
      item.status = retAction[2] === 'approve' ? 'APPROVED' : retAction[2] === 'reject' ? 'REJECTED' : retAction[2] === 'receive' ? 'RECEIVED' : 'REFUNDED';
      return of(ok(item));
    }
    const exAction = path.match(/^\/api\/v1\/admin\/orders\/exchanges\/([^/]+)\/(approve|reject|process|ship|complete|cancel)$/);
    if (exAction && method === 'POST') {
      const all = Object.values(((demoState as any).exchanges ?? {}) as Record<string, any[]>).flat();
      const item = all.find((r: any) => r.id === exAction[1]) ?? { id: exAction[1] };
      const map: any = { approve: 'APPROVED', reject: 'REJECTED', process: 'PROCESSING', ship: 'SHIPPED', complete: 'COMPLETED', cancel: 'CANCELLED' };
      item.status = map[exAction[2]] ?? item.status;
      return of(ok(item));
    }
    const resendConfirm = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/resend-order-confirmation$/);
    if (resendConfirm && method === 'POST') return of(noContent());
    const resendInv = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/resend-invoice$/);
    if (resendInv && method === 'POST') return of(noContent());
    const allowedEmails = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/emails\/allowed-types$/);
    if (allowedEmails && method === 'GET') return of(ok({ orderId: allowedEmails[1], allowedTypes: ['ORDER_CONFIRMATION', 'INVOICE', 'SHIPPING_CONFIRMATION'] }));

    const resendShip = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/resend-shipment-notification$/);
    if (resendShip && method === 'POST') return of(noContent());
    const resendEmail = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/emails\/resend$/);
    if (resendEmail && method === 'POST') return of(noContent());
    const resendRefund = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/resend-refund-notification$/);
    if (resendRefund && method === 'POST') return of(noContent());
    const resendDedicated = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/(resend-cancellation-notification|resend-pending-payment|resend-payment-confirmation|resend-return-notification)$/);
    if (resendDedicated && method === 'POST') return of(noContent());

    const adminShipments = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/shipments$/);
    if (adminShipments && method === 'GET') {
      const order = demoState.orders.find((i) => i.id === adminShipments[1]);
      const list = order ? [{ id: `shp-${order.id}`, carrier: (order as any).carrier ?? 'Transporteur', trackingNumber: (order as any).trackingNumber ?? null, status: order.status === 'DELIVERED' ? 'DELIVERED' : order.status === 'SHIPPED' ? 'SHIPPED' : 'ALLOCATED', trackingUrl: null, shippingCostMinor: 0 }] : [];
      return of(ok(list));
    }
    const adminTracking = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/tracking$/);
    if (adminTracking && method === 'GET') return of(ok({ orderId: adminTracking[1], shipments: [] }));

    const adminOrderAction = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/(validate|pick|pack|ship|deliver|close|hold|release|manual-review|refund)$/);
    if (adminOrderAction && method === 'POST') {
      const order: any = demoState.orders.find((i) => i.id === adminOrderAction[1]) ?? fail(404, 'Commande introuvable.');
      const action = adminOrderAction[2];
      const map: any = { validate: 'VALIDATED', pick: 'PICKING', pack: 'PACKED', ship: 'SHIPPED', deliver: 'DELIVERED', close: 'CLOSED', hold: 'ON_HOLD', release: 'PAID', 'manual-review': 'PENDING_REVIEW', refund: 'REFUNDED' };
      if (map[action]) order.status = map[action];
      if (action === 'ship') { const b = bodyOf<any>(request); order.carrier = b.carrier ?? order.carrier; order.trackingNumber = b.trackingNumber ?? order.trackingNumber; }
      if (action === 'refund') {
        const body = bodyOf<any>(request);
        order.paymentStatus = 'REFUNDED';
        recordDemoRefund(order.id, { ...body, amountMinor: body.amountMinor ?? order.totalMinor, currency: body.currency ?? order.currency });
      }
      return of(ok(order));
    }

    const userRole = path.match(/^\/api\/v1\/admin\/users\/roles\/([^/]+)$/);
    if (userRole && method === 'PUT') {
      const user = demoState.users.find((u) => u.id === userRole[1]) ?? fail(404, 'Utilisateur introuvable.');
      (user as any).role = bodyOf<any>(request).role ?? user.role;
      return of(ok(user));
    }
    if (path === '/api/v1/admin/site-settings' && method === 'PUT') return of(ok({ id: 'site', ...bodyOf<any>(request) }));

    const oneAdminShipment = path.match(/^\/api\/v1\/admin\/shipments\/([^/]+)$/);
    if (oneAdminShipment && method === 'GET') {
      const order = demoState.orders.find((o) => `shp-${o.id}` === oneAdminShipment[1]);
      return of(ok(order ? { id: oneAdminShipment[1], carrier: (order as any).carrier ?? 'Transporteur', trackingNumber: (order as any).trackingNumber ?? null, status: 'SHIPPED', shippingCostMinor: 0, trackingEvents: [] } : { id: oneAdminShipment[1], status: 'ALLOCATED', shippingCostMinor: 0 }));
    }
    if (oneAdminShipment && method === 'PUT') return of(ok({ id: oneAdminShipment[1], status: 'SHIPPED', shippingCostMinor: 0, ...bodyOf<any>(request) }));

    const syncTrack = path.match(/^\/api\/v1\/admin\/shipments\/([^/]+)\/sync-tracking$/);
    if (syncTrack && method === 'POST') return of(ok({ id: syncTrack[1], status: 'IN_TRANSIT', shippingCostMinor: 0 }));
    const voidShip = path.match(/^\/api\/v1\/admin\/shipments\/([^/]+)\/void$/);
    if (voidShip && method === 'POST') return of(ok({ id: voidShip[1], status: 'VOIDED', shippingCostMinor: 0 }));
    const shipEvent = path.match(/^\/api\/v1\/admin\/shipments\/([^/]+)\/tracking-events$/);
    if (shipEvent && method === 'POST') { const b = bodyOf<any>(request); return of(ok({ id: `te-${Date.now()}`, shipmentId: shipEvent[1], status: b.status ?? 'IN_TRANSIT', description: b.description, location: b.location, occurredAt: new Date().toISOString() })); }
    const shipRates = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/shipping\/rates$/);
    if (shipRates && method === 'POST') {
      const b = bodyOf<any>(request);
      const order: any = demoState.orders.find((i) => i.id === shipRates[1]);
      const currency = b?.currency ?? order?.currency ?? 'EUR';
      const base = [
        { externalRateId: 'demo-rate-standard', carrier: 'Boxtal', serviceName: 'Standard', serviceCode: 'STANDARD', amountMinor: 490, estimatedDeliveryStart: new Date().toISOString(), estimatedDeliveryEnd: new Date(Date.now() + 3 * 86400000).toISOString(), splitShipment: false, warehouseId: 'demo-wh-001' },
        { externalRateId: 'demo-rate-express', carrier: 'Boxtal', serviceName: 'Express', serviceCode: 'EXPRESS', amountMinor: 890, estimatedDeliveryStart: new Date().toISOString(), estimatedDeliveryEnd: new Date(Date.now() + 86400000).toISOString(), splitShipment: false, warehouseId: 'demo-wh-001' }
      ];
      if (b?.rateSelectionStrategy === 'CHEAPEST') return of(ok([base[0]]));
      if (b?.rateSelectionStrategy === 'FASTEST') return of(ok([base[1]]));
      return of(ok(base.map((rate) => ({ ...rate, provider: 'Boxtal', currency }))));
    }

    const partialOp = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/(partial-ship|partial-refund|fraud-review)$/);
    if (partialOp && method === 'POST') {
      const order: any = demoState.orders.find((i) => i.id === partialOp[1]) ?? fail(404, 'Commande introuvable.');
      if (partialOp[2] === 'fraud-review') order.status = 'FRAUD_REVIEW';
      if (partialOp[2] === 'partial-ship') order.status = 'PARTIALLY_SHIPPED';
      if (partialOp[2] === 'partial-refund') {
        const body = bodyOf<any>(request);
        order.paymentStatus = 'PARTIALLY_REFUNDED';
        recordDemoRefund(partialOp[1], { ...body, currency: body.currency ?? order.currency });
      }
      return of(ok(order));
    }

    // ---------- Paiements, litiges et rapports ----------
    if (path === '/api/v1/admin/payments' && method === 'GET') {
      const paged = page(DEMO_PAYMENTS, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    if (path === '/api/v1/admin/disputes/page' && method === 'GET') {
      const paged = page(DEMO_DISPUTES, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    const disputeEvidence = path.match(/^\/api\/v1\/admin\/disputes\/([^/]+)\/evidence$/);
    if (disputeEvidence && method === 'POST') {
      const dispute = DEMO_DISPUTES.find((item) => item.id === disputeEvidence[1]) ?? fail(404, 'Litige introuvable.');
      const submit = params.get('submit') === 'true';
      dispute.evidenceStatus = submit ? 'SUBMITTED' : 'SAVED';
      return of(ok(demoResponse(dispute)));
    }
    if (path === '/api/v1/admin/finance/revenue' && method === 'GET') {
      const period = reportPeriod(params);
      return of(ok(demoResponse({
        ...period,
        byCurrency: [{
          currency: 'EUR', grossMarginPercent: 38.5, netRevenueMinor: 30100,
          avgOrderValueMinor: 10033, orderCount: 3, totalCostMinor: 18600,
          totalProfitMinor: 11500, totalRefundedMinor: 0, totalRevenueMinor: 48900,
          totalShippingMinor: 1470, totalTaxMinor: 8130
        }]
      })));
    }
    if (path === '/api/v1/admin/finance/settlements' && method === 'GET') {
      const period = reportPeriod(params);
      return of(ok(demoResponse({
        ...period, paidOrders: 2, refundedOrders: 0, disputedOrders: 1, invoiceCount: 2, totalOrders: 3,
        byCurrency: [{ currency: 'EUR', netSettlementMinor: 30100, totalDisputedMinor: 48900, totalOrderValueMinor: 61400, totalPaidMinor: 61400, totalRefundedMinor: 0 }]
      })));
    }
    if (path === '/api/v1/admin/finance/payouts' && method === 'GET') {
      const period = reportPeriod(params);
      return of(ok(demoResponse({
        ...period, paymentCount: 3, disputeCount: 1,
        byCurrency: [{ currency: 'EUR', capturedMinor: 61400, refundedMinor: 0 }],
        byProvider: [{ provider: 'STRIPE', currency: 'EUR', count: 2, capturedMinor: 48900, refundedMinor: 0 }, { provider: 'MANUAL', currency: 'EUR', count: 1, capturedMinor: 12500, refundedMinor: 0 }]
      })));
    }
    if (path === '/api/v1/admin/reports/dashboard' && method === 'GET') {
      const period = reportPeriod(params);
      return of(ok(demoResponse({
        ...period, abandonedCarts: 7, abandonmentRate: 63.6, activeProducts: demoState.products.length,
        newCustomers: 4, recoveredCarts: 4, recoveryRate: 36.4, totalCustomers: demoState.users.length,
        totalOrders: demoState.orders.length, totalProductsSold: 28, totalPromotionsUsed: 3,
        byCurrency: [{ currency: 'EUR', avgOrderValueMinor: 10033, costMinor: 18600, discountMinor: 1200, grossMarginPercent: 38.5, netRevenueMinor: 30100, orderCount: 3, profitMinor: 11500, refundedMinor: 0, revenueMinor: 48900 }]
      })));
    }
    if (path === '/api/v1/admin/reports/products' && method === 'GET') {
      const period = reportPeriod(params);
      return of(ok(demoResponse({
        ...period,
        byCategory: [{ categoryId: 'cat-001', categoryName: 'Apprêts', productsSold: 28, costMinor: 18600, profitMinor: 11500, marginPercent: 38.5, revenueMinor: 48900, currency: 'EUR' }],
        topSellers: demoState.products.slice(0, 5).map((product, index) => ({
          productId: product.id, productName: product.name, sku: (product as any).sku,
          quantitySold: 12 - index * 2, revenueMinor: 9900 - index * 1100, currency: 'EUR',
          costMinor: 6100 - index * 700, profitMinor: 3800 - index * 400, marginPercent: 38.5
        }))
      })));
    }
    if (path === '/api/v1/admin/reports/carts/abandoned' && method === 'GET') {
      const period = reportPeriod(params);
      return of(ok(demoResponse({
        ...period, abandonedCarts: 7, abandonmentRate: 63.6, cartsWithOrders: 4, recoveredCarts: 4,
        recoveryRate: 36.4, totalCartsCreated: 11,
        estimatedRecoveredRevenueByCurrency: [{ currency: 'EUR', discountMinor: 0, orderCount: 4, refundedMinor: 0, revenueMinor: 24800, avgOrderValueMinor: 6200, grossMarginPercent: 38.5, netRevenueMinor: 15300, costMinor: 9500, profitMinor: 5800 }]
      })));
    }
    if (path === '/api/v1/admin/reports/schedules/page' && method === 'GET') {
      const paged = page(demoReportSchedules, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    if (path === '/api/v1/admin/reports/schedules' && method === 'POST') {
      const body = bodyOf<any>(request);
      const schedule = {
        id: `sched-${Date.now()}`,
        reportType: body.reportType,
        frequency: body.frequency,
        recipientEmail: body.recipientEmail,
        format: body.format,
        active: true,
        lastSentAt: null,
        createdAt: new Date().toISOString()
      };
      demoReportSchedules.unshift(schedule);
      return of(ok(demoResponse(schedule)));
    }
    const scheduleToggle = path.match(/^\/api\/v1\/admin\/reports\/schedules\/([^/]+)\/toggle$/);
    if (scheduleToggle && method === 'PUT') {
      const schedule = demoReportSchedules.find((item) => item.id === scheduleToggle[1]) ?? fail(404, 'Rapport programmé introuvable.');
      schedule.active = params.get('active') === 'true';
      return of(ok(demoResponse(schedule)));
    }
    const scheduleDelete = path.match(/^\/api\/v1\/admin\/reports\/schedules\/([^/]+)$/);
    if (scheduleDelete && method === 'DELETE') {
      const index = demoReportSchedules.findIndex((item) => item.id === scheduleDelete[1]);
      if (index < 0) fail(404, 'Rapport programmé introuvable.');
      demoReportSchedules.splice(index, 1);
      return of(noContent());
    }
    if (path === '/api/v1/admin/reports/export' && method === 'GET') {
      const format = params.get('format') ?? 'csv';
      const type = params.get('type') ?? 'dashboard';
      const blob = format === 'xlsx'
        ? new Blob([`Démo export ${type}`], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
        : new Blob([`type,periodStart,periodEnd\n${type},${params.get('periodStart') ?? ''},${params.get('periodEnd') ?? ''}\n`], { type: 'text/csv' });
      return of(ok(blob));
    }

    // ---------- Système, modération & caches ----------
    if (path === '/api/v1/health' && method === 'GET') {
      return of(ok(demoResponse({
        status: 'UP',
        version: 'demo',
        environment: 'demo',
        uptimeSeconds: 3600,
        startedAt: '2026-01-01T00:00:00Z',
        dependencies: [
          { name: 'Base de données', status: 'UP', latencyMs: 4, message: 'Mode démo' },
          { name: 'Stockage média', status: 'UP', latencyMs: 9, message: null }
        ],
        jvm: { availableProcessors: 4, usedMemory: 268435456, maxMemory: 1073741824, freeMemory: 536870912, memoryUsagePercent: 25 },
        orders: { total: demoState.orders.length, today: 3, pendingFraudReview: 1 }
      })));
    }
    if (path === '/api/v1/admin/cache/names' && method === 'GET') return of(ok(['products', 'orders', 'settings', 'taxes']));
    const cacheEvictMatch = path.match(/^\/api\/v1\/admin\/cache\/([^/]+)$/);
    if (path === '/api/v1/admin/cache/all' && method === 'DELETE') return of(ok('Tous les caches ont été vidés (démo).'));
    if (cacheEvictMatch && method === 'DELETE') return of(ok(`Cache ${cacheEvictMatch[1]} vidé (démo).`));
    if (path === '/api/v1/moderation/orders/page' && method === 'GET') {
      const paged = page(demoState.orders, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    const moderationHistoryMatch = path.match(/^\/api\/v1\/moderation\/orders\/([^/]+)\/history$/);
    if (moderationHistoryMatch && method === 'GET') {
      const order: any = demoState.orders.find((item) => item.id === moderationHistoryMatch[1]) ?? fail(404, 'Commande introuvable.');
      const history = order.statusHistory ?? [
        { status: 'CREATED', changedAt: order.createdAt, changedBy: 'system', reason: null },
        ...(order.status && order.status !== 'CREATED' ? [{ status: order.status, changedAt: order.updatedAt ?? order.createdAt, changedBy: 'admin', reason: null }] : [])
      ];
      return of(ok(demoResponse(page(history, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '50')))));
    }
    const moderationOrderMatch = path.match(/^\/api\/v1\/moderation\/orders\/([^/]+)$/);
    if (moderationOrderMatch && method === 'GET') {
      const order = demoState.orders.find((item) => item.id === moderationOrderMatch[1]) ?? fail(404, 'Commande introuvable.');
      return of(ok(order));
    }
    const demoModerationMessages = () => {
      const byOrder = ((demoState as any).orderMessages ?? {}) as Record<string, any[]>;
      const fromOrders = Object.entries(byOrder).flatMap(([orderId, messages]) =>
        messages.map((message: any) => ({ ...message, orderId: message.orderId ?? orderId, senderType: message.senderType ?? 'ADMIN' }))
      );
      const seeded = [
        { id: 'mod-msg-1', orderId: demoState.orders[0]?.id ?? 'o-001', senderId: 'u-b2b-001', senderName: 'Cliente B2B (démo)', senderType: 'CUSTOMER', message: 'Merci de confirmer le délai de livraison pour la commande.', createdAt: '2026-01-05T09:30:00Z' },
        { id: 'mod-msg-2', orderId: demoState.orders[1]?.id ?? 'o-002', senderId: 'u-admin-001', senderName: 'Support Holyeye', senderType: 'ADMIN', message: 'Bonjour, votre commande est en préparation.', createdAt: '2026-01-06T11:00:00Z' }
      ];
      return [...seeded, ...fromOrders];
    };
    if (path === '/api/v1/moderation/messages/page' && method === 'GET') {
      const paged = page(demoModerationMessages(), Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20'));
      return of(ok(demoResponse(paged)));
    }
    const moderationMessageMatch = path.match(/^\/api\/v1\/moderation\/messages\/([^/]+)$/);
    if (moderationMessageMatch && method === 'GET') {
      const message = demoModerationMessages().find((item) => item.id === moderationMessageMatch[1]) ?? fail(404, 'Message introuvable.');
      return of(ok(demoResponse(message)));
    }

    // ---------- Inventaire : réassort, rapprochement, dashboard entrepôt ----------
    if (path === '/api/v1/inventory/replenishment/recommendations/page' && method === 'GET') {
      const rows = demoWarehouses.flatMap((warehouse) =>
        demoStockFor(warehouse.id)
          .filter((row) => (row.availableQuantity ?? 0) <= (row.reorderLevel ?? 0))
          .map((row, index) => ({
            stockId: row.id,
            productId: row.product.id,
            warehouseId: warehouse.id,
            availableQuantity: row.availableQuantity ?? 0,
            reorderLevel: row.reorderLevel ?? 0,
            safetyStock: row.safetyStock ?? 0,
            targetStock: row.targetStock ?? 0,
            suggestedQuantity: Math.max(0, (row.targetStock ?? 0) - (row.availableQuantity ?? 0)) || index + 10,
            reason: 'below_reorder_level'
          }))
      );
      return of(ok(demoResponse(page(rows, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/inventory/reconciliation' && method === 'GET') {
      const lines = demoWarehouses.flatMap((warehouse) =>
        demoStockFor(warehouse.id).map((row, index) => ({
          stockId: row.id,
          productId: row.product.id,
          warehouseId: warehouse.id,
          quantity: row.quantity ?? 0,
          reservedQuantity: row.reservedQuantity ?? 0,
          activeReservedQuantity: Math.max(0, (row.reservedQuantity ?? 0) - (index === 0 ? 1 : 0)),
          reservedDiscrepancy: index === 0 ? 1 : 0,
          availableQuantity: row.availableQuantity ?? 0,
          reorderLevel: row.reorderLevel ?? 0,
          safetyStock: row.safetyStock ?? 0,
          targetStock: row.targetStock ?? 0,
          needsReplenishment: (row.availableQuantity ?? 0) <= (row.reorderLevel ?? 0)
        }))
      );
      return of(ok(demoResponse({
        generatedAt: new Date().toISOString(),
        totalStocks: lines.length,
        stocksBelowSafetyStock: lines.filter((line) => (line.availableQuantity ?? 0) < (line.safetyStock ?? 0)).length,
        stocksWithReservationDiscrepancy: lines.filter((line) => line.reservedDiscrepancy !== 0).length,
        lines
      })));
    }
    const warehouseDashboardMatch = path.match(/^\/api\/v1\/admin\/warehouse\/([^/]+)\/dashboard$/);
    if (warehouseDashboardMatch && method === 'GET') {
      const warehouse = demoWarehouses.find((item) => item.id === warehouseDashboardMatch[1]);
      return of(ok(demoResponse({
        warehouseId: warehouseDashboardMatch[1],
        warehouseName: warehouse?.name ?? warehouseDashboardMatch[1],
        openWaves: 2,
        itemsPendingPick: 14,
        itemsPickedToday: 37,
        ordersValidated: demoState.orders.length,
        ordersPicking: 1,
        ordersPacked: 2,
        activeWaves: [
          { id: 'wave-demo-1', warehouseId: warehouseDashboardMatch[1], warehouseName: warehouse?.name ?? null, status: 'PICKING', totalItems: 6, pickedItems: 4, pickerName: 'A. Martin', createdAt: '2026-01-06T08:00:00Z', items: [] },
          { id: 'wave-demo-2', warehouseId: warehouseDashboardMatch[1], warehouseName: warehouse?.name ?? null, status: 'PENDING', totalItems: 3, pickedItems: 0, pickerName: null, createdAt: '2026-01-06T09:00:00Z', items: [] }
        ]
      })));
    }

    // ---------- SLA (admin) ----------
    if (path === '/api/v1/admin/sla/configs/page' && method === 'GET') {
      return of(ok(demoResponse(page(demoSlaConfigs, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/admin/sla/configs' && method === 'POST') {
      const config = { id: `sla-cfg-${Date.now()}`, createdAt: new Date().toISOString(), updatedAt: null, active: true, ...bodyOf<any>(request) };
      demoSlaConfigs.unshift(config);
      return of(ok(demoResponse(config)));
    }
    const slaConfigMatch = path.match(/^\/api\/v1\/admin\/sla\/configs\/([^/]+)$/);
    if (slaConfigMatch && method === 'PUT') {
      const config = demoSlaConfigs.find((item) => item.id === slaConfigMatch[1]) ?? fail(404, 'Configuration SLA introuvable.');
      Object.assign(config, bodyOf<any>(request), { updatedAt: new Date().toISOString() });
      return of(ok(demoResponse(config)));
    }
    if (slaConfigMatch && method === 'DELETE') {
      const index = demoSlaConfigs.findIndex((item) => item.id === slaConfigMatch[1]);
      if (index < 0) fail(404, 'Configuration SLA introuvable.');
      demoSlaConfigs.splice(index, 1);
      return of(noContent());
    }
    if (path === '/api/v1/admin/sla/breaches' && method === 'GET') {
      return of(ok(demoResponse(page(demoSlaBreaches, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/admin/sla/breaches/count' && method === 'GET') {
      return of(ok(demoSlaBreaches.filter((item) => !item.resolvedAt).length));
    }
    const slaResolveMatch = path.match(/^\/api\/v1\/admin\/sla\/breaches\/([^/]+)\/resolve$/);
    if (slaResolveMatch && method === 'POST') {
      const breach = demoSlaBreaches.find((item) => item.id === slaResolveMatch[1]) ?? fail(404, 'Manquement introuvable.');
      breach.resolvedAt = new Date().toISOString();
      breach.resolvedBy = 'admin@holyeye.example';
      breach.notes = bodyOf<any>(request)?.notes ?? null;
      return of(ok(demoResponse(breach)));
    }
    const slaOrderBreachesMatch = path.match(/^\/api\/v1\/admin\/sla\/orders\/([^/]+)\/breaches$/);
    if (slaOrderBreachesMatch && method === 'GET') {
      return of(ok(demoResponse(demoSlaBreaches.filter((item) => item.orderId === slaOrderBreachesMatch[1]))));
    }

    const seoSlugMatch = path.match(/^\/api\/v1\/seo\/slug\/([^/]+)$/);
    if (seoSlugMatch && method === 'GET') {
      const slugify = (value: string) =>
        value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const slug = decodeURIComponent(seoSlugMatch[1]);
      const seoEntry = demoSeoEntriesState.find((item) => item.urlSlug === slug);
      if (seoEntry) return of(ok(demoResponse(seoEntry)));
      const product = demoState.products.find((item) => slugify(item.name) === slug || (item.sku ?? '').toLowerCase() === slug) ?? null;
      if (product) {
        return of(ok(demoResponse({ id: `seo-${product.id}`, entityId: product.id, entityType: 'PRODUCT', urlSlug: slug, metaTitle: product.name, metaDescription: product.description ?? null, createdAt: '2026-01-01T00:00:00Z' })));
      }
      const category = demoState.categories.find((item) => item.seoMetadata?.urlSlug === slug) ?? null;
      if (category) {
        return of(ok(demoResponse({ id: `seo-${category.id}`, entityId: category.id, entityType: 'CATEGORY', urlSlug: slug, metaTitle: category.name, metaDescription: category.description ?? null, createdAt: '2026-01-01T00:00:00Z' })));
      }
      return fail(404, 'Slug introuvable.');
    }

    // ---------- SEO (admin) ----------
    if (path === '/api/v1/seo' && method === 'GET') {
      return of(ok(demoResponse(page(demoSeoEntriesState, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/seo/generate-slug' && method === 'GET') {
      return of(ok(demoSlugify(params.get('name') ?? '')));
    }
    if (path === '/api/v1/seo' && method === 'POST') {
      const entry = { id: `seo-${Date.now()}`, createdAt: new Date().toISOString(), ...bodyOf<any>(request) };
      demoSeoEntriesState.unshift(entry);
      return of(ok(demoResponse(entry)));
    }
    const seoItemMatch = path.match(/^\/api\/v1\/seo\/([^/]+)$/);
    if (seoItemMatch && method === 'PUT') {
      const entry = demoSeoEntriesState.find((item) => item.id === seoItemMatch[1]) ?? fail(404, 'Entrée SEO introuvable.');
      Object.assign(entry, bodyOf<any>(request));
      return of(ok(demoResponse(entry)));
    }
    if (seoItemMatch && method === 'DELETE') {
      const index = demoSeoEntriesState.findIndex((item) => item.id === seoItemMatch[1]);
      if (index < 0) fail(404, 'Entrée SEO introuvable.');
      demoSeoEntriesState.splice(index, 1);
      return of(noContent());
    }
    const seoEntityMatch = path.match(/^\/api\/v1\/seo\/entity\/([^/]+)\/([^/]+)$/);
    if (seoEntityMatch && method === 'GET') {
      const entry = demoSeoEntriesState.find((item) => item.entityType === seoEntityMatch[1] && item.entityId === seoEntityMatch[2]);
      return entry ? of(ok(demoResponse(entry))) : fail(404, 'Entrée SEO introuvable.');
    }

    // ---------- Pricing : promotions, taux, multi-prix, export commandes ----------
    if (path === '/api/v1/admin/pricing/promotions/page' && method === 'GET') {
      return of(ok(demoResponse(page(demoPromotionsState, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/admin/pricing/promotions' && method === 'POST') {
      const promotion = { id: `promo-${Date.now()}`, usedCount: 0, createdAt: new Date().toISOString(), ...bodyOf<any>(request) };
      demoPromotionsState.unshift(promotion);
      return of(ok(demoResponse(promotion)));
    }
    if (path === '/api/v1/admin/pricing/currency-rates' && method === 'GET') return of(ok(demoResponse(demoCurrencyRatesState)));
    if (path === '/api/v1/admin/pricing/multi-prices/page' && method === 'GET') {
      return of(ok(demoResponse(page(demoMultiPricesState, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/admin/exports/orders' && method === 'GET') {
      const format = params.get('format') ?? 'csv';
      const blob =
        format === 'json'
          ? new Blob([JSON.stringify(demoState.orders.map((o) => ({ id: o.id, status: o.status, totalMinor: o.totalMinor, currency: o.currency, createdAt: o.createdAt })), null, 2)], { type: 'application/json' })
          : format === 'xlsx'
            ? new Blob(['Démo export commandes XLSX'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            : new Blob([`id,status,totalMinor,currency,createdAt\n${demoState.orders.map((o) => `${o.id},${o.status},${o.totalMinor},${o.currency},${o.createdAt}`).join('\n')}\n`], { type: 'text/csv' });
      return of(ok(blob));
    }

    // ---------- Points relais (admin) ----------
    if (path === '/api/v1/admin/pickup-relays' && method === 'GET') return of(ok(demoResponse(demoPickupRelaysState)));
    if (path === '/api/v1/admin/pickup-relays' && method === 'POST') {
      const relay = { id: `relay-${Date.now()}`, createdAt: new Date().toISOString(), updatedAt: null, ...bodyOf<any>(request) };
      demoPickupRelaysState.unshift(relay);
      return of(ok(demoResponse(relay)));
    }
    const relayActiveMatch = path.match(/^\/api\/v1\/admin\/pickup-relays\/([^/]+)\/active$/);
    if (relayActiveMatch && method === 'PUT') {
      const relay = demoPickupRelaysState.find((item) => item.id === relayActiveMatch[1]) ?? fail(404, 'Point relais introuvable.');
      relay.isActive = params.get('active') === 'true';
      relay.updatedAt = new Date().toISOString();
      return of(ok(demoResponse(relay)));
    }
    const relayItemMatch = path.match(/^\/api\/v1\/admin\/pickup-relays\/([^/]+)$/);
    if (relayItemMatch && method === 'GET') {
      const relay = demoPickupRelaysState.find((item) => item.id === relayItemMatch[1]) ?? fail(404, 'Point relais introuvable.');
      return of(ok(demoResponse(relay)));
    }
    if (relayItemMatch && method === 'PUT') {
      const relay = demoPickupRelaysState.find((item) => item.id === relayItemMatch[1]) ?? fail(404, 'Point relais introuvable.');
      Object.assign(relay, bodyOf<any>(request), { updatedAt: new Date().toISOString() });
      return of(ok(demoResponse(relay)));
    }

    // ---------- Vagues de préparation (admin entrepôt) ----------
    const recountWave = (wave: any) => {
      wave.pickedItems = (wave.items ?? []).filter((item: any) => item.status === 'PICKED').length;
      wave.totalItems = wave.items?.length ?? 0;
    };
    if (path === '/api/v1/admin/warehouse/waves/page' && method === 'GET') {
      const warehouseId = params.get('warehouseId') ?? '';
      const rows = warehouseId ? demoWavesState.filter((wave) => wave.warehouseId === warehouseId) : demoWavesState;
      return of(ok(demoResponse(page(rows, Number(params.get('page') ?? '0'), Number(params.get('size') ?? '20')))));
    }
    if (path === '/api/v1/admin/warehouse/waves' && method === 'POST') {
      const body = bodyOf<any>(request);
      const picker = body.pickerId ? demoState.users.find((user) => user.id === body.pickerId) : null;
      const wave: any = {
        id: `wave-${Date.now()}`,
        warehouseId: body.warehouseId,
        warehouseName: demoWarehouses.find((item) => item.id === body.warehouseId)?.name ?? null,
        status: 'PENDING',
        pickerId: body.pickerId ?? null,
        pickerName: picker?.name ?? null,
        notes: body.notes ?? null,
        createdAt: new Date().toISOString(),
        updatedAt: null,
        completedAt: null,
        pickedItems: 0,
        totalItems: 0,
        items: demoWaveItemsFromValidatedOrders()
      };
      recountWave(wave);
      demoWavesState.unshift(wave);
      return of(ok(demoResponse(wave)));
    }
    if (path === '/api/v1/admin/warehouse/waves/pick' && method === 'POST') {
      const body = bodyOf<any>(request);
      for (const wave of demoWavesState) {
        const item = (wave.items ?? []).find((entry: any) => entry.id === body.waveItemId);
        if (item) {
          const picked = Math.min(body.pickedQuantity ?? 0, item.allocatedQuantity ?? 0);
          item.pickedQuantity = picked;
          item.status = picked >= (item.allocatedQuantity ?? 0) && (item.allocatedQuantity ?? 0) > 0 ? 'PICKED' : 'PENDING';
          recountWave(wave);
          return of(ok(demoResponse(item)));
        }
      }
      return fail(404, 'Article de vague introuvable.');
    }
    const waveItemMatch = path.match(/^\/api\/v1\/admin\/warehouse\/waves\/([^/]+)\/(start|complete|cancel)$/);
    if (waveItemMatch && method === 'POST') {
      const wave = demoWavesState.find((item) => item.id === waveItemMatch[1]) ?? fail(404, 'Vague introuvable.');
      const action = waveItemMatch[2];
      if (action === 'start') {
        if (wave.status !== 'PENDING') fail(422, 'La vague doit être en attente pour démarrer.');
        wave.status = 'PICKING';
        const pickerId = params.get('pickerId');
        if (pickerId) {
          wave.pickerId = pickerId;
          wave.pickerName = demoState.users.find((user) => user.id === pickerId)?.name ?? wave.pickerName;
        }
        for (const item of wave.items ?? []) {
          const order = demoState.orders.find((entry) => entry.id === item.orderId);
          if (order) order.status = 'PICKING' as any;
        }
      }
      if (action === 'complete') {
        if (wave.status !== 'PICKING') fail(422, 'La vague doit être en préparation pour être terminée.');
        for (const item of wave.items ?? []) {
          if (item.status !== 'PICKED') continue;
          const order: any = demoState.orders.find((entry) => entry.id === item.orderId);
          if (order) {
            order.status = 'PACKED';
            for (const orderItem of order.items ?? []) {
              orderItem.fulfilledQuantity = orderItem.quantity;
            }
          }
        }
        wave.status = 'COMPLETED';
        wave.completedAt = new Date().toISOString();
      }
      if (action === 'cancel') wave.status = 'CANCELLED';
      wave.updatedAt = new Date().toISOString();
      recountWave(wave);
      return of(ok(demoResponse(wave)));
    }
    const waveGetMatch = path.match(/^\/api\/v1\/admin\/warehouse\/waves\/([^/]+)$/);
    if (waveGetMatch && method === 'GET') {
      const wave = demoWavesState.find((item) => item.id === waveGetMatch[1]) ?? fail(404, 'Vague introuvable.');
      return of(ok(demoResponse(wave)));
    }

    // ---------- Catégories : réordonnancement & médias ----------
    if (path === '/api/v1/categories/reorder' && method === 'POST') {
      bodyOf<string[]>(request).forEach((id, index) => {
        const located = findCategoryLocation(demoCategoryTree, id);
        if (located) located.node.displayOrder = index;
      });
      demoCategoryTree.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    const categoryChildrenReorderMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/reorder$/);
    if (categoryChildrenReorderMatch && method === 'POST') {
      const parent = findCategoryLocation(demoCategoryTree, categoryChildrenReorderMatch[1]) ?? fail(404, 'Catégorie parente introuvable.');
      bodyOf<string[]>(request).forEach((id, index) => {
        const child = (parent.node.children ?? []).find((item: any) => item.id === id);
        if (child) child.displayOrder = index;
      });
      parent.node.children.sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    const demoCategoryMediaFor = (categoryId: string): any[] => {
      let items = demoCategoryMediaState.get(categoryId);
      if (!items) {
        items = [
          {
            id: `cm-${categoryId}-1`, categoryId, isPrimary: true, displayOrder: 0, caption: 'Image principale (démo)', createdAt: '2026-01-01T00:00:00Z',
            mediaAsset: { id: `media-${categoryId}-1`, fileName: `${categoryId}-principal.svg`, fileSize: 2048, fileType: 'IMAGE', mimeType: 'image/svg+xml', storagePath: `demo/${categoryId}/1.svg`, altText: categoryId, url: '', createdAt: '2026-01-01T00:00:00Z' }
          }
        ];
        demoCategoryMediaState.set(categoryId, items);
      }
      return items;
    };
    const categoryMediaPrimaryMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/media\/primary$/);
    if (categoryMediaPrimaryMatch && method === 'GET') {
      return of(ok(demoResponse(demoCategoryMediaFor(categoryMediaPrimaryMatch[1]).find((item) => item.isPrimary) ?? null)));
    }
    const categoryMediaReorderMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/media\/reorder$/);
    if (categoryMediaReorderMatch && method === 'POST') {
      const items = demoCategoryMediaFor(categoryMediaReorderMatch[1]);
      bodyOf<string[]>(request).forEach((id, index) => {
        const item = items.find((entry) => entry.id === id);
        if (item) item.displayOrder = index;
      });
      items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      return of(noContent());
    }
    const categoryMediaMatch = path.match(/^\/api\/v1\/categories\/([^/]+)\/media$/);
    if (categoryMediaMatch && method === 'GET') return of(ok(demoResponse(demoCategoryMediaFor(categoryMediaMatch[1]))));
    if (categoryMediaMatch && method === 'POST') {
      const mediaAssetId = params.get('mediaAssetId') ?? fail(400, 'mediaAssetId requis.');
      const isPrimary = params.get('isPrimary') === 'true';
      const items = demoCategoryMediaFor(categoryMediaMatch[1]);
      if (isPrimary) items.forEach((item) => (item.isPrimary = false));
      const asset = demoMediaAssetsState.get(mediaAssetId) ?? {
        id: mediaAssetId, fileName: `${mediaAssetId}.bin`, fileSize: 0, fileType: 'IMAGE',
        mimeType: 'application/octet-stream', storagePath: `demo/${mediaAssetId}`, url: '', createdAt: new Date().toISOString()
      };
      const item = {
        id: `cm-${Date.now()}`, categoryId: categoryMediaMatch[1], isPrimary, displayOrder: items.length,
        caption: params.get('caption'), createdAt: new Date().toISOString(), mediaAsset: asset
      };
      items.push(item);
      return of(ok(demoResponse(item)));
    }
    const categoryMediaItemMatch = path.match(/^\/api\/v1\/category-media\/([^/]+)$/);
    if (categoryMediaItemMatch && method === 'PUT') {
      for (const items of demoCategoryMediaState.values()) {
        const item = items.find((entry) => entry.id === categoryMediaItemMatch[1]);
        if (item) {
          if (params.get('isPrimary') === 'true') {
            items.forEach((entry) => (entry.isPrimary = false));
            item.isPrimary = true;
          }
          if (params.has('caption')) item.caption = params.get('caption');
          if (params.has('displayOrder')) item.displayOrder = Number(params.get('displayOrder'));
          return of(ok(demoResponse(item)));
        }
      }
      return fail(404, 'Média de catégorie introuvable.');
    }
    if (categoryMediaItemMatch && method === 'DELETE') {
      for (const items of demoCategoryMediaState.values()) {
        const index = items.findIndex((entry) => entry.id === categoryMediaItemMatch[1]);
        if (index >= 0) {
          items.splice(index, 1);
          return of(noContent());
        }
      }
      return fail(404, 'Média de catégorie introuvable.');
    }
    const autoShipMatch = path.match(/^\/api\/v1\/admin\/orders\/([^/]+)\/auto-ship$/);
    if (autoShipMatch && method === 'PUT') {
      const order: any = demoState.orders.find((item) => item.id === autoShipMatch[1]) ?? fail(404, 'Commande introuvable.');
      order.autoShipEnabled = params.get('enabled') === 'true';
      return of(ok(order));
    }

    const mediaByTypeMatch = path.match(/^\/api\/v1\/media\/type\/([^/]+)$/);
    if (mediaByTypeMatch && method === 'GET') {
      const type = decodeURIComponent(mediaByTypeMatch[1]);
      const byId = new Map<string, any>();
      for (const asset of demoMediaAssetsState.values()) byId.set(asset.id, asset);
      for (const items of demoProductMediaState.values()) {
        for (const item of items) {
          if (item.mediaAsset?.id) byId.set(item.mediaAsset.id, item.mediaAsset);
        }
      }
      // Seed library from demo products on first use so the picker is populated.
      if (byId.size === 0) {
        for (const product of demoState.products.slice(0, 6)) {
          byId.set(`media-${product.id}-1`, {
            id: `media-${product.id}-1`, fileName: `${product.sku ?? product.id}-principal.svg`, fileSize: 2048,
            fileType: 'IMAGE', mimeType: 'image/svg+xml', storagePath: `demo/${product.id}/1.svg`,
            altText: product.name, url: '', createdAt: '2026-01-01T00:00:00Z'
          });
        }
      }
      return of(ok([...byId.values()].filter((asset) => asset.fileType === type)));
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
