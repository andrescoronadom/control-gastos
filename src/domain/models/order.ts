import type {
  CurrencyCode,
  OrderPaymentRecordStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from './common';

export interface OrderItem {
  description: string;
  quantity: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  productId?: string;
}

export interface Order {
  id: string;
  externalId?: string;
  origin: 'web_sheet' | 'manual';
  orderNumber: string;
  customerName: string;
  customerPhone?: string;
  groupId: string;
  items: OrderItem[];
  subtotalMinor: number;
  deliveryFeeMinor: number;
  discountMinor: number;
  totalAmountMinor: number;
  currency: CurrencyCode;
  orderedOn: string;
  deliveryOn?: string;
  deliverySlot?: 'Mañana' | 'Tarde';
  deliveryMethod?: 'Domicilio' | 'Recoger en tienda' | 'Recoger en Envigado';
  deliveryAddress?: string;
  externalTaskUrl?: string;
  externalStatusRaw?: string;
  lastSyncedAt?: string;
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderPayment {
  id: string;
  orderId: string;
  amountMinor: number;
  deliveryFeeMinor?: number;
  discountMinor?: number;
  currency: CurrencyCode;
  paidOn: string;
  paymentMethod: PaymentMethod;
  status: OrderPaymentRecordStatus;
  reference?: string;
  note?: string;
  receiptId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderProfitability {
  orderId: string;
  totalAmountMinor: number;
  paidConfirmedMinor: number;
  paidDeliveryFeeMinor: number;
  remainingDeliveryFeeMinor: number;
  balanceDueMinor: number;
  paymentStatus: PaymentStatus;
  directExpensesMinor: number;
  directMarginMinor: number;
}

export interface PnlSummary {
  periodStart: string;
  periodEnd: string;
  includedGroupIds: string[];
  collectedRevenueMinor: number;
  billedSalesMinor: number;
  accountsReceivableMinor: number;
  totalExpensesMinor: number;
  cashNetProfitMinor: number;
  projectedNetProfitMinor: number;
  cashMarginPct: number | null;
}
