import { tr } from '../i18n/translation.service';
import { UserAddressDto } from '../../api/models';

export type Universe = "jewelry" | "beauty";

export interface UniverseOption {
  id: Universe;
  label: string;
  shortLabel: string;
  description: string;
}

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  adminOnly?: boolean;
}

export interface CatalogFilters {
  query: string;
  categoryIds: string[];
  brandId: string;
  tag: string;
  minPrice: number | null;
  maxPrice: number | null;
  featured: boolean;
  sort: string;
  page: number;
  size: number;
  universe: Universe;
}

export interface QuickOrderLine {
  id: string;
  sku: string;
  quantity: number;
}

export interface QuickOrderFeedback {
  sku: string;
  requestedQuantity: number;
  appliedQuantity: number;
  status: "success" | "warning" | "error";
  message: string;
}

export interface ToastMessage {
  id: number;
  type: "success" | "error" | "info" | "warning";
  title: string;
  message?: string;
}

export interface AddressDraft extends UserAddressDto {}

export interface CompanyDraft {
  companyName: string;
  siret: string;
  vatNumber: string;
}

export interface SelectOption<T = string> {
  value: T;
  label: string;
  hint?: string;
}

export interface PaymentOption {
  id: 'CREDIT_CARD' | 'MANUAL' | 'SEPA_DEBIT';
  label: string;
  description: string;
  icon: "card" | "building" | "lock";
}

export interface ManualPaymentOption {
  id: 'WIRE_TRANSFER' | 'INVOICE' | 'NET_30' | 'NET_60' | 'OTHER';
  label: string;
  description: string;
}

export interface ShippingOption {
  carrier: string;
  method: string;
  serviceCode: string;
  label: string;
  description: string;
  estimated: string;
  price: number;
  relay: boolean;
}

export interface CheckoutDraft {
  email: string;
  shippingAddress: UserAddressDto;
  billingAddress: UserAddressDto;
  sameBillingAddress: boolean;
  shippingCarrier: string;
  shippingMethod: string;
  shippingServiceCode: string;
  deliveryMode: 'HOME_DELIVERY' | 'RELAY_PICKUP';
  pickupRelayId?: string;
  pickupRelayCode?: string;
  paymentMethod: 'CREDIT_CARD' | 'MANUAL' | 'SEPA_DEBIT';
  manualPaymentMethod?: 'WIRE_TRANSFER' | 'INVOICE' | 'NET_30' | 'NET_60' | 'OTHER';
  customerPoNumber: string;
  notes: string;
  couponCode: string;
}

export interface AdminPricingDraft {
  productId: string;
  productLabel: string;
  variantId: string;
  userId: string;
  userLabel: string;
  customerGroup: 'WHOLESALE' | 'B2B';
  price: number;
  minQuantity: number;
  currency: string;
  active: boolean;
  validUntil: string;
}

export interface CartLineView {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitPriceIncludingTax: number;
  subtotal: number;
  subtotalIncludingTax: number;
  taxRate: number;
  minOrderQuantity: number;
  quantityStep: number;
  imageTag: string;
  stock: number;
}

export interface QuoteLineView {
  productId: string;
  variantId?: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}
