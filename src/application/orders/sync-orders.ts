import type { Order } from '../../domain/models/order';
import type { IOrderSyncAdapter } from '../../domain/ports/order-sync';
import type {
  IGroupRepository,
  IOrderRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { mapExternalSheetStatus } from '../../domain/services/order-balance';
import { DomainValidationError } from '../errors';

export interface SyncOrdersParams {
  repos: {
    orders: IOrderRepository;
    groups: IGroupRepository;
    settings: ISettingsRepository;
  };
  syncAdapter: IOrderSyncAdapter;
}

export interface SyncOrdersResult {
  imported: number;
  updated: number;
  total: number;
  syncedAt: string;
}

async function resolveDefaultBusinessGroupId(
  groupsRepo: IGroupRepository,
  fallbackGroupId: string,
): Promise<string> {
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

export async function syncOrdersFromSheet({
  repos,
  syncAdapter,
}: SyncOrdersParams): Promise<SyncOrdersResult> {
  const settings = await repos.settings.get();
  const webAppUrl = settings.sheetsWebAppUrl?.trim();
  const apiToken = settings.sheetsApiToken?.trim();

  if (!webAppUrl || !apiToken) {
    throw new DomainValidationError(
      'Configura la URL de Apps Script y tu token secreto en Gestión → Configuración.',
    );
  }

  const [remoteOrders, existingOrders] = await Promise.all([
    syncAdapter.fetchOrders({ webAppUrl, apiToken }),
    repos.orders.listAll(),
  ]);
  const existingByExternalId = new Map<string, Order>();
  for (const order of existingOrders) {
    if (order.externalId) {
      existingByExternalId.set(order.externalId, order);
    }
  }

  const defaultBusinessGroupId = await resolveDefaultBusinessGroupId(
    repos.groups,
    settings.defaultGroupId,
  );
  const nowIso = new Date().toISOString();

  let imported = 0;
  let updated = 0;
  const ordersToSave: Order[] = [];

  for (const dto of remoteOrders) {
    const existing = existingByExternalId.get(dto.externalId);
    const subtotalMinor =
      dto.items.length > 0
        ? dto.items.reduce((sum, item) => sum + item.totalPriceMinor, 0)
        : dto.totalAmountMinor;
    const totalAmountMinor =
      dto.totalAmountMinor > 0 ? dto.totalAmountMinor : subtotalMinor;
    const remoteStatus = mapExternalSheetStatus(dto.externalStatusRaw);

    if (existing) {
      const nextStatus =
        remoteStatus === 'cancelled' ? 'cancelled' : existing.status;
      const baseFromSheet =
        dto.totalAmountMinor > 0 ? dto.totalAmountMinor : subtotalMinor;
      const preservedDeliveryFeeMinor = existing.deliveryFeeMinor ?? 0;
      const preservedDiscountMinor =
        dto.discountMinor && dto.discountMinor > 0
          ? dto.discountMinor
          : (existing.discountMinor ?? 0);
      const nextTotalAmountMinor = Math.max(
        1,
        baseFromSheet + preservedDeliveryFeeMinor - preservedDiscountMinor,
      );

      ordersToSave.push({
        ...existing,
        customerName: dto.customerName,
        customerPhone: dto.customerPhone,
        items: dto.items.length > 0 ? dto.items : existing.items,
        subtotalMinor,
        deliveryFeeMinor: preservedDeliveryFeeMinor,
        discountMinor: preservedDiscountMinor,
        totalAmountMinor: nextTotalAmountMinor,
        orderedOn: dto.orderedOn,
        deliveryOn: dto.deliveryOn,
        deliverySlot: dto.deliverySlot,
        deliveryMethod: dto.deliveryMethod,
        deliveryAddress: dto.deliveryAddress,
        externalTaskUrl: dto.externalTaskUrl,
        externalStatusRaw: dto.externalStatusRaw,
        notes: dto.notes,
        status: nextStatus,
        lastSyncedAt: nowIso,
        updatedAt: nowIso,
      });
      updated += 1;
    } else {
      const sheetDiscountMinor = dto.discountMinor ?? 0;
      const newOrder: Order = {
        id: createId(),
        externalId: dto.externalId,
        origin: 'web_sheet',
        orderNumber: dto.externalId,
        customerName: dto.customerName,
        customerPhone: dto.customerPhone,
        groupId: defaultBusinessGroupId,
        items: dto.items,
        subtotalMinor,
        deliveryFeeMinor: 0,
        discountMinor: sheetDiscountMinor,
        totalAmountMinor: Math.max(1, totalAmountMinor - sheetDiscountMinor),
        currency: settings.baseCurrency,
        orderedOn: dto.orderedOn,
        deliveryOn: dto.deliveryOn,
        deliverySlot: dto.deliverySlot,
        deliveryMethod: dto.deliveryMethod,
        deliveryAddress: dto.deliveryAddress,
        externalTaskUrl: dto.externalTaskUrl,
        externalStatusRaw: dto.externalStatusRaw,
        lastSyncedAt: nowIso,
        status: remoteStatus,
        notes: dto.notes,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      ordersToSave.push(newOrder);
      imported += 1;
    }
  }

  if (repos.orders.saveMany) {
    await repos.orders.saveMany(ordersToSave);
  } else {
    await Promise.all(ordersToSave.map((order) => repos.orders.save(order)));
  }
  await repos.settings.update({ lastOrdersSyncAt: nowIso });

  return {
    imported,
    updated,
    total: remoteOrders.length,
    syncedAt: nowIso,
  };
}
