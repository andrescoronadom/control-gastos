import type { OrderItem, OrderPayment } from '../models/order';

export interface ExternalOrderDTO {
  externalId: string;
  orderedOn: string;
  customerName: string;
  customerPhone?: string;
  deliveryOn?: string;
  deliverySlot?: 'Mañana' | 'Tarde';
  deliveryMethod?: 'Domicilio' | 'Recoger en tienda' | 'Recoger en Envigado';
  deliveryAddress?: string;
  notes?: string;
  discountMinor?: number;
  totalAmountMinor: number;
  externalStatusRaw: string;
  externalTaskUrl?: string;
  items: OrderItem[];
}

export interface OrderSyncConfig {
  webAppUrl: string;
  apiToken: string;
}

export interface IOrderSyncAdapter {
  fetchOrders(config: OrderSyncConfig): Promise<ExternalOrderDTO[]>;
  updateOrderStatus(
    config: OrderSyncConfig,
    externalId: string,
    sheetStatus: string,
  ): Promise<void>;
  recordOrderPayment(
    config: OrderSyncConfig,
    externalId: string,
    payment: OrderPayment,
    sheetStatus?: string,
  ): Promise<void>;
  testConnection(config: OrderSyncConfig): Promise<{ count: number }>;
}
