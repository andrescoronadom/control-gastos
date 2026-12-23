import { z } from 'zod';
import type { OrderPayment } from '../../domain/models/order';
import type {
  ExternalOrderDTO,
  IOrderSyncAdapter,
  OrderSyncConfig,
} from '../../domain/ports/order-sync';

const sheetItemSchema = z.object({
  description: z.string().trim().min(1),
  quantity: z.number().positive(),
  unitPriceMinor: z.number().int().nonnegative(),
  totalPriceMinor: z.number().int().nonnegative(),
  productId: z.string().optional(),
});

const sheetOrderSchema = z.object({
  externalId: z.string().trim().min(1),
  orderedOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  customerName: z.string().trim().min(1),
  customerPhone: z.string().optional(),
  deliveryOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  deliverySlot: z.enum(['Mañana', 'Tarde']).optional(),
  deliveryMethod: z
    .enum(['Domicilio', 'Recoger en tienda', 'Recoger en Envigado'])
    .optional(),
  deliveryAddress: z.string().optional(),
  notes: z.string().optional(),
  discountMinor: z.number().int().nonnegative().optional(),
  totalAmountMinor: z.number().int().nonnegative(),
  externalStatusRaw: z.string().default('Pendiente Pago'),
  externalTaskUrl: z.string().optional(),
  items: z.array(sheetItemSchema).default([]),
});

const listOrdersResponseSchema = z.object({
  ok: z.boolean(),
  message: z.string().optional(),
  error: z.string().optional(),
  code: z.string().optional(),
  orders: z.array(sheetOrderSchema).optional(),
});

const mutationResponseSchema = z.object({
  ok: z.boolean(),
  message: z.string().optional(),
  error: z.string().optional(),
  code: z.string().optional(),
});

export class AppsScriptSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppsScriptSyncError';
  }
}

export class AppsScriptOrderSyncAdapter implements IOrderSyncAdapter {
  private readonly fetchImpl: typeof fetch;

  constructor(
    fetchImpl: typeof fetch = (...args) => globalThis.fetch(...args),
  ) {
    this.fetchImpl = fetchImpl;
  }

  private async postJson<T>(
    config: OrderSyncConfig,
    accion: string,
    datos: Record<string, unknown>,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const url = config.webAppUrl.trim();
    const token = config.apiToken.trim();

    if (!url || !token) {
      throw new AppsScriptSyncError(
        'Configura la URL de Apps Script y tu token secreto en Gestión → Configuración.',
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new AppsScriptSyncError(
        'La URL de Apps Script no es válida. Debe empezar por https://script.google.com/macros/s/.../exec',
      );
    }

    if (
      parsedUrl.hostname === 'docs.google.com' &&
      parsedUrl.pathname.includes('/spreadsheets')
    ) {
      throw new AppsScriptSyncError(
        'Pegaste el enlace de Google Sheets, no la URL de Apps Script. Usa la URL de implementación Web App (https://script.google.com/macros/s/.../exec).',
      );
    }

    if (
      parsedUrl.pathname.endsWith('/dev') ||
      (parsedUrl.hostname === 'script.google.com' &&
        !parsedUrl.pathname.endsWith('/exec'))
    ) {
      throw new AppsScriptSyncError(
        'La URL de Apps Script debe terminar en /exec (usa la URL de implementación Web App publicada, no /dev ni el editor).',
      );
    }

    let response: Response;
    try {
      // text/plain + credentials:'omit' + redirect:'follow' evita bloqueos CORS en Apps Script Web Apps.
      // Desacoplamos doFetch para que `this` no apunte a la instancia (Illegal invocation en window.fetch).
      const doFetch = this.fetchImpl;
      response = await doFetch(url, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion, token, datos }),
      });
    } catch {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new AppsScriptSyncError(
          'Sin conexión a internet. Tus pedidos locales siguen disponibles.',
        );
      }
      throw new AppsScriptSyncError(
        'No se pudo conectar con Apps Script (bloqueo CORS o permisos). Verifica en Apps Script que "Quién tiene acceso" sea "Cualquier usuario" y que hayas publicado una "Nueva versión".',
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new AppsScriptSyncError(
        'Token de sincronización inválido o sin permisos en Apps Script.',
      );
    }

    if (!response.ok) {
      throw new AppsScriptSyncError(
        `Google Sheets respondió con error (código ${response.status}).`,
      );
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch {
      throw new AppsScriptSyncError(
        'La respuesta de Apps Script no tiene formato JSON válido.',
      );
    }

    const parsed = schema.safeParse(rawJson);
    if (!parsed.success) {
      throw new AppsScriptSyncError(
        'El formato devuelto por Google Sheets no coincide con lo esperado.',
      );
    }

    const payload = parsed.data as {
      ok: boolean;
      message?: string;
      error?: string;
      code?: string;
    };
    if (!payload.ok) {
      if (payload.code === 'UNAUTHORIZED') {
        throw new AppsScriptSyncError(
          'Token de sincronización inválido. Revísalo en Gestión → Configuración.',
        );
      }
      throw new AppsScriptSyncError(
        payload.message ||
          payload.error ||
          'No se pudo completar la sincronización con Sheets.',
      );
    }

    return parsed.data;
  }

  async fetchOrders(config: OrderSyncConfig): Promise<ExternalOrderDTO[]> {
    const data = await this.postJson(
      config,
      'listarPedidosFinanzas',
      {},
      listOrdersResponseSchema,
    );
    return (data.orders ?? []).map((item) => ({
      ...item,
      externalStatusRaw: item.externalStatusRaw ?? 'Pendiente Pago',
      items: item.items ?? [],
    }));
  }

  async updateOrderStatus(
    config: OrderSyncConfig,
    externalId: string,
    sheetStatus: string,
  ): Promise<void> {
    await this.postJson(
      config,
      'actualizarEstadoPedido',
      { orderId: externalId, estado: sheetStatus },
      mutationResponseSchema,
    );
  }

  async recordOrderPayment(
    config: OrderSyncConfig,
    externalId: string,
    payment: OrderPayment,
    sheetStatus?: string,
  ): Promise<void> {
    const noteParts = [
      payment.note ?? '',
      payment.deliveryFeeMinor && payment.deliveryFeeMinor > 0
        ? `[Domicilio: ${payment.deliveryFeeMinor}]`
        : '',
      payment.discountMinor && payment.discountMinor > 0
        ? `[Descuento: ${payment.discountMinor}]`
        : '',
    ].filter(Boolean);

    await this.postJson(
      config,
      'registrarPagoPedido',
      {
        paymentId: payment.id,
        orderId: externalId,
        paidOn: payment.paidOn,
        amountMinor: payment.amountMinor,
        deliveryFeeMinor: payment.deliveryFeeMinor ?? 0,
        discountMinor: payment.discountMinor ?? 0,
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        reference: payment.reference ?? '',
        note: noteParts.join(' '),
        ...(sheetStatus ? { estado: sheetStatus } : {}),
      },
      mutationResponseSchema,
    );
  }

  async testConnection(config: OrderSyncConfig): Promise<{ count: number }> {
    const orders = await this.fetchOrders(config);
    return { count: orders.length };
  }
}
