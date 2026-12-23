import type { OrderStatus } from '../../domain/models/common';
import type { Income } from '../../domain/models/income';
import type { Order, OrderPayment } from '../../domain/models/order';
import type { ReceiptAttachment } from '../../domain/models/receipt';
import type { CompressedImage } from '../../domain/ports/media';
import type { IOrderSyncAdapter } from '../../domain/ports/order-sync';
import type {
  IGroupRepository,
  IIncomePocketRepository,
  IIncomeRepository,
  IOrderRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import {
  calculateOrderBalance,
  toExternalSheetStatus,
} from '../../domain/services/order-balance';
import {
  buildIncomeFromOrderPayment,
  buildOrderPaymentIncomeId,
} from '../../domain/services/order-income';
import { DomainValidationError } from '../errors';
import { zodErrorsToFieldMap } from '../management/schemas';
import {
  orderInputSchema,
  orderPaymentInputSchema,
  type OrderInput,
  type OrderPaymentInput,
} from './schemas';

export interface OrderServiceRepos {
  orders: IOrderRepository;
  groups: IGroupRepository;
  settings: ISettingsRepository;
  incomes?: IIncomeRepository;
  incomePockets?: IIncomePocketRepository;
}

function parseOrderInput(input: OrderInput) {
  const parsed = orderInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del pedido.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

function computeTotals(data: ReturnType<typeof parseOrderInput>) {
  const subtotalMinor =
    data.items.length > 0
      ? data.items.reduce((sum, item) => sum + item.totalPriceMinor, 0)
      : (data.manualTotalMinor ?? 0);
  const totalAmountMinor =
    subtotalMinor + data.deliveryFeeMinor - data.discountMinor;
  if (totalAmountMinor <= 0) {
    throw new DomainValidationError('El total del pedido debe ser mayor que cero.');
  }
  const items =
    data.items.length > 0
      ? data.items
      : [
          {
            description: 'Pedido general',
            quantity: 1,
            unitPriceMinor: subtotalMinor,
            totalPriceMinor: subtotalMinor,
          },
        ];
  return { subtotalMinor, totalAmountMinor, items };
}

async function resolveOrderGroupId(
  groupsRepo: IGroupRepository,
  fallbackGroupId: string,
  requestedGroupId?: string,
): Promise<string> {
  if (requestedGroupId) {
    const requested = await groupsRepo.getById(requestedGroupId);
    if (!requested || requested.isArchived) {
      throw new DomainValidationError('Elige un grupo válido y activo.', {
        groupId: 'Elige un grupo válido y activo.',
      });
    }
    return requested.id;
  }

  const all = await groupsRepo.listAll();
  const activeBusiness = all.find(
    (g) => !g.isArchived && g.groupKind === 'business',
  );
  if (activeBusiness) return activeBusiness.id;
  const activeFallback = all.find(
    (g) => !g.isArchived && g.id === fallbackGroupId,
  );
  if (activeFallback) return activeFallback.id;
  return all[0]?.id ?? fallbackGroupId;
}

export async function createOrder(
  repos: OrderServiceRepos,
  input: OrderInput,
): Promise<Order> {
  const data = parseOrderInput(input);
  const settings = await repos.settings.get();
  const groupId = await resolveOrderGroupId(
    repos.groups,
    settings.defaultGroupId,
    data.groupId,
  );

  const { subtotalMinor, totalAmountMinor, items } = computeTotals(data);
  const orderNumber = await repos.orders.getNextManualOrderNumber();
  const nowIso = new Date().toISOString();

  const order: Order = {
    id: createId(),
    origin: 'manual',
    orderNumber,
    customerName: data.customerName,
    customerPhone: data.customerPhone,
    groupId,
    items,
    subtotalMinor,
    deliveryFeeMinor: data.deliveryFeeMinor,
    discountMinor: data.discountMinor,
    totalAmountMinor,
    currency: settings.baseCurrency,
    orderedOn: data.orderedOn,
    deliveryOn: data.deliveryOn,
    deliverySlot: data.deliverySlot,
    deliveryMethod: data.deliveryMethod,
    deliveryAddress: data.deliveryAddress,
    status: 'pending',
    notes: data.notes,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await repos.orders.save(order);
  return order;
}

export async function updateOrder(
  repos: OrderServiceRepos,
  id: string,
  input: OrderInput,
): Promise<Order> {
  const existing = await repos.orders.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró el pedido seleccionado.');
  }

  const data = parseOrderInput(input);
  let nextGroupId = existing.groupId;
  if (data.groupId) {
    const group = await repos.groups.getById(data.groupId);
    if (!group || group.isArchived) {
      throw new DomainValidationError('Elige un grupo válido y activo.', {
        groupId: 'Elige un grupo válido y activo.',
      });
    }
    nextGroupId = data.groupId;
  }

  const { subtotalMinor, totalAmountMinor, items } = computeTotals(data);

  const updated: Order = {
    ...existing,
    customerName: data.customerName,
    customerPhone: data.customerPhone,
    groupId: nextGroupId,
    items,
    subtotalMinor,
    deliveryFeeMinor: data.deliveryFeeMinor,
    discountMinor: data.discountMinor,
    totalAmountMinor,
    orderedOn: data.orderedOn,
    deliveryOn: data.deliveryOn,
    deliverySlot: data.deliverySlot,
    deliveryMethod: data.deliveryMethod,
    deliveryAddress: data.deliveryAddress,
    notes: data.notes,
    updatedAt: new Date().toISOString(),
  };

  await repos.orders.save(updated);

  if (repos.incomes && existing.customerName !== updated.customerName) {
    const payments = await repos.orders.listPaymentsByOrder(id);
    for (const payment of payments) {
      if (payment.status !== 'confirmed') continue;
      const linkedIncomeId = buildOrderPaymentIncomeId(payment.id);
      const existingIncome = await repos.incomes.getById(linkedIncomeId);
      if (!existingIncome) continue;

      const rebuilt = buildIncomeFromOrderPayment(
        updated,
        payment,
        existingIncome.incomePocketId,
      );
      await repos.incomes.save({
        ...rebuilt,
        savedAmountMinor: existingIncome.savedAmountMinor,
        savedPct: existingIncome.savedPct,
        savingsGoalId: existingIncome.savingsGoalId,
        updatedAt: updated.updatedAt,
      });
    }
  }

  return updated;
}

export async function updateOrderStatus(
  repos: OrderServiceRepos,
  id: string,
  nextStatus: OrderStatus,
  options?: {
    refundConfirmedPayments?: boolean;
    syncAdapter?: IOrderSyncAdapter;
  },
): Promise<{ order: Order; syncWarning?: string }> {
  const existing = await repos.orders.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró el pedido seleccionado.');
  }

  const payments = await repos.orders.listPaymentsByOrder(id);
  if (nextStatus === 'cancelled' && options?.refundConfirmedPayments) {
    for (const payment of payments) {
      if (payment.status === 'confirmed') {
        await repos.orders.updatePaymentStatus(payment.id, 'refunded');
        if (repos.incomes) {
          const linkedIncomeId = buildOrderPaymentIncomeId(payment.id);
          if (await repos.incomes.getById(linkedIncomeId)) {
            await repos.incomes.delete(linkedIncomeId);
          }
        }
      }
    }
  }

  const refreshedPayments = await repos.orders.listPaymentsByOrder(id);
  const balance = calculateOrderBalance(
    { ...existing, status: nextStatus },
    refreshedPayments,
  );
  const sheetStatus = toExternalSheetStatus(nextStatus, balance.paymentStatus);

  const updated: Order = {
    ...existing,
    status: nextStatus,
    externalStatusRaw: existing.externalId ? sheetStatus : existing.externalStatusRaw,
    updatedAt: new Date().toISOString(),
  };

  await repos.orders.save(updated);

  let syncWarning: string | undefined;
  const settings = await repos.settings.get();
  if (
    updated.externalId &&
    settings.sheetsWriteBackEnabled &&
    settings.sheetsWebAppUrl &&
    settings.sheetsApiToken &&
    options?.syncAdapter
  ) {
    try {
      await options.syncAdapter.updateOrderStatus(
        {
          webAppUrl: settings.sheetsWebAppUrl,
          apiToken: settings.sheetsApiToken,
        },
        updated.externalId,
        sheetStatus,
      );
    } catch (err) {
      syncWarning =
        err instanceof Error
          ? err.message
          : 'Guardado localmente, pero no se pudo actualizar en Google Sheets.';
    }
  }

  return { order: updated, syncWarning };
}

export async function registerOrderPayment(
  repos: OrderServiceRepos,
  orderId: string,
  input: OrderPaymentInput,
  options?: {
    receiptCompressed?: CompressedImage;
    syncAdapter?: IOrderSyncAdapter;
    /**
     * Si es true, no bloquea el guardado local esperando la respuesta HTTP de Google Sheets.
     * El write-back (unificado en una sola llamada con el estado) se ejecuta en segundo plano.
     */
    deferSheetsSync?: boolean;
  },
): Promise<{ payment: OrderPayment; income: Income; syncWarning?: string }> {
  const order = await repos.orders.getById(orderId);
  if (!order) {
    throw new DomainValidationError('No se encontró el pedido seleccionado.');
  }
  if (order.status === 'cancelled') {
    throw new DomainValidationError(
      'No puedes registrar pagos en un pedido cancelado.',
    );
  }

  const parsed = orderPaymentInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del pago.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }

  const settings = await repos.settings.get();
  const nowIso = new Date().toISOString();

  const receiptRecord: ReceiptAttachment | undefined = options?.receiptCompressed
    ? {
        id: createId(),
        mimeType: options.receiptCompressed.mimeType,
        sizeBytes: options.receiptCompressed.sizeBytes,
        width: options.receiptCompressed.width,
        height: options.receiptCompressed.height,
        imageBlob: options.receiptCompressed.blob,
        ocrEngine: 'none',
        createdAt: nowIso,
      }
    : undefined;

  const payment: OrderPayment = {
    id: createId(),
    orderId,
    amountMinor: parsed.data.amountMinor,
    deliveryFeeMinor:
      parsed.data.deliveryFeeMinor > 0
        ? parsed.data.deliveryFeeMinor
        : undefined,
    discountMinor:
      parsed.data.discountMinor > 0 ? parsed.data.discountMinor : undefined,
    currency: order.currency,
    paidOn: parsed.data.paidOn,
    paymentMethod: parsed.data.paymentMethod,
    status: 'confirmed',
    reference: parsed.data.reference,
    note: parsed.data.note,
    receiptId: receiptRecord?.id,
    createdAt: nowIso,
  };

  await repos.orders.savePayment(payment, receiptRecord);

  const allPayments = await repos.orders.listPaymentsByOrder(orderId);
  const confirmedPayments = allPayments.filter((p) => p.status === 'confirmed');
  const totalConfirmedDeliveryMinor = confirmedPayments.reduce(
    (sum, p) => sum + (p.deliveryFeeMinor ?? 0),
    0,
  );
  const totalConfirmedDiscountMinor = confirmedPayments.reduce(
    (sum, p) => sum + (p.discountMinor ?? 0),
    0,
  );

  const deltaDelivery = Math.max(
    0,
    totalConfirmedDeliveryMinor - order.deliveryFeeMinor,
  );
  const deltaDiscount = Math.max(
    0,
    totalConfirmedDiscountMinor - order.discountMinor,
  );

  let effectiveOrder = order;
  if (deltaDelivery > 0 || deltaDiscount > 0) {
    effectiveOrder = {
      ...order,
      deliveryFeeMinor: Math.max(
        order.deliveryFeeMinor,
        totalConfirmedDeliveryMinor,
      ),
      discountMinor: Math.max(order.discountMinor, totalConfirmedDiscountMinor),
      totalAmountMinor: Math.max(
        0,
        order.totalAmountMinor + deltaDelivery - deltaDiscount,
      ),
      updatedAt: nowIso,
    };
    await repos.orders.save(effectiveOrder);
  }

  let resolvedPocketId = parsed.data.incomePocketId;
  if (repos.incomePockets) {
    if (resolvedPocketId) {
      const requestedPocket = await repos.incomePockets.getById(resolvedPocketId);
      if (!requestedPocket || requestedPocket.isArchived) {
        throw new DomainValidationError(
          'Elige una bolsa de ingreso válida y activa.',
          { incomePocketId: 'Elige una bolsa de ingreso válida y activa.' },
        );
      }
    } else {
      const pockets = await repos.incomePockets.listAll();
      const bizPocket = pockets.find(
        (p) => !p.isArchived && p.kind === 'business',
      );
      resolvedPocketId = bizPocket?.id;
    }
  }

  const linkedIncome = buildIncomeFromOrderPayment(
    effectiveOrder,
    payment,
    resolvedPocketId,
  );
  if (repos.incomes) {
    await repos.incomes.save(linkedIncome);
  }

  let syncWarning: string | undefined;
  if (
    effectiveOrder.externalId &&
    settings.sheetsWriteBackEnabled &&
    settings.sheetsWebAppUrl &&
    settings.sheetsApiToken &&
    options?.syncAdapter
  ) {
    const balance = calculateOrderBalance(effectiveOrder, allPayments);
    const sheetStatus = toExternalSheetStatus(
      effectiveOrder.status,
      balance.paymentStatus,
    );
    const syncConfig = {
      webAppUrl: settings.sheetsWebAppUrl,
      apiToken: settings.sheetsApiToken,
    };
    const syncAdapter = options.syncAdapter;
    const externalId = effectiveOrder.externalId;

    const runSheetsWriteBack = async () => {
      await syncAdapter.recordOrderPayment(
        syncConfig,
        externalId,
        payment,
        sheetStatus,
      );
      await repos.orders.save({
        ...effectiveOrder,
        externalStatusRaw: sheetStatus,
        updatedAt: new Date().toISOString(),
      });
    };

    if (options.deferSheetsSync) {
      void runSheetsWriteBack().catch(() => {
        // El pago y el estado ya quedaron guardados localmente en IndexedDB.
      });
    } else {
      try {
        await runSheetsWriteBack();
      } catch (err) {
        syncWarning =
          err instanceof Error
            ? err.message
            : 'Pago guardado localmente, pero falló la sincronización con Google Sheets.';
      }
    }
  }

  return { payment, income: linkedIncome, syncWarning };
}

export async function refundOrderPayment(
  repos: Pick<OrderServiceRepos, 'orders' | 'incomes'>,
  paymentId: string,
): Promise<void> {
  const existing = await repos.orders.getPaymentById(paymentId);
  if (!existing) {
    throw new DomainValidationError('No se encontró el pago seleccionado.');
  }
  await repos.orders.updatePaymentStatus(paymentId, 'refunded');

  if (repos.incomes) {
    const linkedIncomeId = buildOrderPaymentIncomeId(paymentId);
    if (await repos.incomes.getById(linkedIncomeId)) {
      await repos.incomes.delete(linkedIncomeId);
    }
  }
}
