import type { Category } from '../../domain/models/category';
import type { ExpenseGroup } from '../../domain/models/group';
import type { IncomePocket } from '../../domain/models/income-pocket';
import type { PaymentAccount } from '../../domain/models/payment-account';
import type { AppSettings } from '../../domain/models/settings';
import type { AppDatabase } from './dexie-db';

export const DEFAULT_GROUP_IDS = {
  personal: 'grp-personal',
  business: 'grp-business',
  navidad: 'grp-navidad',
} as const;

export const DEFAULT_POCKET_IDS = {
  personal: 'pkt-personal',
  business: 'pkt-business',
  savings: 'pkt-savings',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  baseCurrency: 'COP',
  defaultGroupId: DEFAULT_GROUP_IDS.personal,
  ocrProvider: 'tesseract',
  sheetsWriteBackEnabled: false,
};

export function buildSeedGroups(nowIso: string): ExpenseGroup[] {
  return [
    {
      id: DEFAULT_GROUP_IDS.personal,
      name: 'Gastos Personales',
      slug: 'gastos-personales',
      groupKind: 'personal',
      description:
        'Vida diaria, hogar, salud y entretenimiento personal (excluido de P&L por defecto).',
      color: '#38BDF8',
      icon: 'wallet',
      isDefault: true,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: DEFAULT_GROUP_IDS.business,
      name: 'Gastos Emprendimiento',
      slug: 'gastos-emprendimiento',
      groupKind: 'business',
      description:
        'Insumos, empaques, envíos, pedidos y operación del negocio (incluido en P&L por defecto).',
      color: '#10B981',
      icon: 'briefcase',
      isDefault: false,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: DEFAULT_GROUP_IDS.navidad,
      name: 'Gastos Navidad',
      slug: 'gastos-navidad',
      groupKind: 'event',
      description:
        'Regalos, cenas, pedidos y compras especiales de temporada (incluible en P&L por filtro).',
      color: '#F59E0B',
      icon: 'gift',
      isDefault: false,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function buildSeedCategories(nowIso: string): Category[] {
  const rows: Array<
    Pick<Category, 'name' | 'slug' | 'scope' | 'color' | 'icon' | 'sortOrder'>
  > = [
    {
      name: 'Restaurante',
      slug: 'restaurante',
      scope: 'personal',
      color: '#F59E0B',
      icon: 'utensils',
      sortOrder: 1,
    },
    {
      name: 'Medicamentos',
      slug: 'medicamentos',
      scope: 'personal',
      color: '#EF4444',
      icon: 'pill',
      sortOrder: 2,
    },
    {
      name: 'Recreación',
      slug: 'recreacion',
      scope: 'personal',
      color: '#A855F7',
      icon: 'ticket',
      sortOrder: 3,
    },
    {
      name: 'Mercado / Hogar',
      slug: 'mercado-hogar',
      scope: 'both',
      color: '#38BDF8',
      icon: 'shopping-cart',
      sortOrder: 4,
    },
    {
      name: 'Transporte',
      slug: 'transporte',
      scope: 'both',
      color: '#06B6D4',
      icon: 'bus',
      sortOrder: 5,
    },
    {
      name: 'Servicios Públicos',
      slug: 'servicios',
      scope: 'both',
      color: '#64748B',
      icon: 'zap',
      sortOrder: 6,
    },
    {
      name: 'Insumos / Materia Prima',
      slug: 'insumos',
      scope: 'business',
      color: '#10B981',
      icon: 'wheat',
      sortOrder: 7,
    },
    {
      name: 'Empaques y Desechables',
      slug: 'empaques',
      scope: 'business',
      color: '#14B8A6',
      icon: 'package',
      sortOrder: 8,
    },
    {
      name: 'Envíos y Domicilios',
      slug: 'envios',
      scope: 'business',
      color: '#0EA5E9',
      icon: 'truck',
      sortOrder: 9,
    },
    {
      name: 'Marketing y Publicidad',
      slug: 'marketing',
      scope: 'business',
      color: '#EC4899',
      icon: 'megaphone',
      sortOrder: 10,
    },
    {
      name: 'Otros',
      slug: 'otros',
      scope: 'both',
      color: '#94A3B8',
      icon: 'circle-ellipsis',
      sortOrder: 11,
    },
  ];

  return rows.map((row) => ({
    id: `cat-${row.slug}`,
    name: row.name,
    slug: row.slug,
    scope: row.scope,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sortOrder,
    isSystem: true,
    isArchived: false,
    createdAt: nowIso,
  }));
}

export function buildSeedPaymentAccounts(nowIso: string): PaymentAccount[] {
  return [
    {
      id: 'pa-cash',
      name: 'Efectivo',
      baseMethod: 'cash',
      supportsInstallments: false,
      icon: 'banknote',
      color: '#059669',
      sortOrder: 1,
      isSystem: true,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pa-debit',
      name: 'Débito',
      baseMethod: 'debit_card',
      supportsInstallments: false,
      icon: 'credit-card',
      color: '#0284C7',
      sortOrder: 2,
      isSystem: true,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pa-transfer',
      name: 'Transferencia',
      baseMethod: 'transfer',
      supportsInstallments: false,
      icon: 'landmark',
      color: '#7C3AED',
      sortOrder: 3,
      isSystem: true,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pa-credit',
      name: 'Crédito',
      baseMethod: 'credit_card',
      supportsInstallments: true,
      icon: 'credit-card',
      color: '#D97706',
      sortOrder: 4,
      isSystem: true,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function buildSeedIncomePockets(nowIso: string): IncomePocket[] {
  return [
    {
      id: DEFAULT_POCKET_IDS.personal,
      name: 'Bolsa Personal',
      description: 'Sueldo, freelance e ingresos personales.',
      kind: 'personal',
      color: '#38BDF8',
      icon: 'wallet',
      isDefault: true,
      isArchived: false,
      sortOrder: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: DEFAULT_POCKET_IDS.business,
      name: 'Bolsa Emprendimiento',
      description: 'Ventas y cobros de pedidos del emprendimiento.',
      kind: 'business',
      color: '#10B981',
      icon: 'briefcase',
      isDefault: false,
      isArchived: false,
      sortOrder: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: DEFAULT_POCKET_IDS.savings,
      name: 'Bolsa Ahorro',
      description: 'Fondos reservados y metas de ahorro.',
      kind: 'savings',
      color: '#F59E0B',
      icon: 'piggy-bank',
      isDefault: false,
      isArchived: false,
      sortOrder: 3,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

/**
 * Siembra idempotente del catálogo inicial en IndexedDB.
 */
export async function seedDatabase(database: AppDatabase): Promise<void> {
  // Fecha fija base para que cualquier edición real en un dispositivo tenga prioridad LWW
  // sobre una semilla recién creada en otro dispositivo.
  const seedIso = '2025-01-01T00:00:00.000Z';

  await database.transaction(
    'rw',
    [
      database.groups,
      database.categories,
      database.paymentAccounts,
      database.incomePockets,
      database.settings,
    ],
    async () => {
      const groupCount = await database.groups.count();
      if (groupCount === 0) {
        await database.groups.bulkAdd(buildSeedGroups(seedIso));
      }

      const categoryCount = await database.categories.count();
      if (categoryCount === 0) {
        await database.categories.bulkAdd(buildSeedCategories(seedIso));
      }

      const accountsCount = await database.paymentAccounts.count();
      if (accountsCount === 0) {
        await database.paymentAccounts.bulkAdd(buildSeedPaymentAccounts(seedIso));
      }

      const pocketsCount = await database.incomePockets.count();
      if (pocketsCount === 0) {
        await database.incomePockets.bulkAdd(buildSeedIncomePockets(seedIso));
      }

      const settings = await database.settings.get('singleton');
      if (!settings) {
        await database.settings.add({ ...DEFAULT_SETTINGS });
      }
    },
  );
}
