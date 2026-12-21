import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import type { IImageCompressor } from '../../domain/ports/media';
import type { IOrderSyncAdapter } from '../../domain/ports/order-sync';
import { createId } from '../../domain/services/id';
import { addDaysYmd, todayYmd } from '../../domain/services/period';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import { OrdersPage } from './OrdersPage';

const openDbs: AppDatabase[] = [];

async function setupSeededForPage() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);

  const settingsRepo = new DexieSettingsRepository(database);
  await settingsRepo.update({
    sheetsWebAppUrl: 'https://script.google.com/macros/s/test/exec',
    sheetsApiToken: 'token-ok',
  });

  return database;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('OrdersPage', () => {
  it('sincroniza pedidos desde Sheets y permite registrar un abono parcial actualizando el saldo', async () => {
    const testDb = await setupSeededForPage();
    const futureDelivery = addDaysYmd(todayYmd(), 3);

    const mockSync: IOrderSyncAdapter = {
      async fetchOrders() {
        return [
          {
            externalId: 'QG-20261212-AAA111',
            orderedOn: todayYmd(),
            customerName: 'Sofía Rojas',
            deliveryOn: futureDelivery,
            deliverySlot: 'Tarde',
            deliveryMethod: 'Recoger en Envigado',
            totalAmountMinor: 100000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Torta Red Velvet',
                quantity: 1,
                unitPriceMinor: 100000,
                totalPriceMinor: 100000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment() {},
      async testConnection() {
        return { count: 1 };
      },
    };

    render(
      <MemoryRouter initialEntries={['/pedidos']}>
        <DatabaseProvider database={testDb} services={{ orderSync: mockSync }}>
          <Routes>
            <Route path="/pedidos" element={<OrdersPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const syncBtn = await screen.findByRole('button', {
      name: 'Sincronizar pedidos',
    });
    fireEvent.click(syncBtn);

    expect(await screen.findByText('Sofía Rojas')).toBeInTheDocument();
    expect(screen.getByText('Web')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar Pago' }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '50% anticipo' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar Pago' }));

    expect(
      await screen.findByText('Pago registrado correctamente'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Abonado')).toBeInTheDocument();
    expect(await testDb.orderPayments.count()).toBe(1);
    const linkedIncomes = await testDb.incomes.toArray();
    expect(linkedIncomes).toHaveLength(1);
    expect(linkedIncomes[0]?.amountMinor).toBe(50000);
    expect(linkedIncomes[0]?.orderId).toBeTruthy();
    expect(linkedIncomes[0]?.orderPaymentId).toBeTruthy();
    expect(linkedIncomes[0]?.groupId).toBeUndefined();
  });

  it('discrimina el domicilio en pedidos a domicilio sin quedar Excedido y usa selector de comprobante nativo visible', async () => {
    const testDb = await setupSeededForPage();

    const mockCompressor: IImageCompressor = {
      async compress() {
        return {
          blob: new Blob(['receipt-webp'], { type: 'image/webp' }),
          mimeType: 'image/webp',
          sizeBytes: 64_000,
          width: 800,
          height: 1200,
        };
      },
    };

    const mockSync: IOrderSyncAdapter = {
      async fetchOrders() {
        const futureDelivery = addDaysYmd(todayYmd(), 3);
        return [
          {
            externalId: 'QG-20261213-DOM001',
            orderedOn: todayYmd(),
            customerName: 'Camila Pérez',
            deliveryOn: futureDelivery,
            deliverySlot: 'Mañana',
            deliveryMethod: 'Domicilio',
            deliveryAddress: 'Cra 40 # 20-10',
            totalAmountMinor: 90000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Cheesecake Maracuyá',
                quantity: 1,
                unitPriceMinor: 90000,
                totalPriceMinor: 90000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment() {},
      async testConnection() {
        return { count: 1 };
      },
    };

    render(
      <MemoryRouter initialEntries={['/pedidos']}>
        <DatabaseProvider
          database={testDb}
          services={{ orderSync: mockSync, compressor: mockCompressor }}
        >
          <Routes>
            <Route path="/pedidos" element={<OrdersPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const syncBtn = await screen.findByRole('button', {
      name: 'Sincronizar pedidos',
    });
    fireEvent.click(syncBtn);

    expect(await screen.findByText('Camila Pérez')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar Pago' }));

    const dialog = await screen.findByRole('dialog');
    const deliveryCheckbox = within(dialog).getByRole('checkbox');
    expect(deliveryCheckbox).toBeChecked();

    const deliveryInput = within(dialog).getByLabelText(/Valor del domicilio/i);
    fireEvent.change(deliveryInput, { target: { value: '12000' } });
    expect(within(dialog).getByText('$ 102.000')).toBeInTheDocument();

    const receiptInput = within(dialog).getByLabelText('Adjuntar comprobante');
    expect(receiptInput).toHaveAttribute('type', 'file');
    expect(receiptInput).not.toHaveClass('opacity-0');
    expect(receiptInput).not.toHaveClass('hidden');
    expect(receiptInput).not.toHaveClass('sr-only');
    expect(
      within(dialog).getByRole('button', { name: /Tomar foto con cámara/i }),
    ).toBeInTheDocument();

    const file = new File(['proof'], 'comprobante.jpg', { type: 'image/jpeg' });
    fireEvent.change(receiptInput, { target: { files: [file] } });
    expect(
      await within(dialog).findByText(/Comprobante adjunto/i),
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar Pago' }));

    expect(
      await screen.findByText('Pago registrado correctamente'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Pagado')).toBeInTheDocument();
    expect(screen.queryByText('Excedido')).not.toBeInTheDocument();

    const savedPayment = (await testDb.orderPayments.toArray())[0];
    expect(savedPayment.amountMinor).toBe(102000);
    expect(savedPayment.deliveryFeeMinor).toBe(12000);
    expect(savedPayment.receiptId).toBeTruthy();

    const savedOrder = (await testDb.orders.toArray())[0];
    expect(savedOrder.deliveryFeeMinor).toBe(12000);
    expect(savedOrder.totalAmountMinor).toBe(102000);

    const linkedIncomes = await testDb.incomes.toArray();
    expect(linkedIncomes).toHaveLength(1);
    expect(linkedIncomes[0]?.orderId).toBe(savedOrder.id);
    expect(linkedIncomes[0]?.orderPaymentId).toBe(savedPayment.id);
    expect(linkedIncomes[0]?.amountMinor).toBe(102000);
    expect(linkedIncomes[0]?.groupId).toBeUndefined();
  });

  it('permite registrar un descuento al pagar, descuenta del total recibido y marca el pedido como Pagado', async () => {
    const testDb = await setupSeededForPage();
    await new DexieSettingsRepository(testDb).update({
      sheetsWriteBackEnabled: true,
    });
    const recordedPayments: Array<{ discountMinor?: number; amountMinor: number }> = [];

    const mockSync: IOrderSyncAdapter = {
      async fetchOrders() {
        const futureDelivery = addDaysYmd(todayYmd(), 3);
        return [
          {
            externalId: 'QG-20261221-DESC02',
            orderedOn: todayYmd(),
            customerName: 'Mateo Díaz',
            deliveryOn: futureDelivery,
            deliverySlot: 'Tarde',
            deliveryMethod: 'Recoger en Envigado',
            totalAmountMinor: 100000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Torta Tres Leches',
                quantity: 1,
                unitPriceMinor: 100000,
                totalPriceMinor: 100000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment(_cfg, _extId, payment) {
        recordedPayments.push({
          amountMinor: payment.amountMinor,
          discountMinor: payment.discountMinor,
        });
      },
      async testConnection() {
        return { count: 1 };
      },
    };

    render(
      <MemoryRouter initialEntries={['/pedidos']}>
        <DatabaseProvider database={testDb} services={{ orderSync: mockSync }}>
          <Routes>
            <Route path="/pedidos" element={<OrdersPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const syncBtn = await screen.findByRole('button', {
      name: 'Sincronizar pedidos',
    });
    fireEvent.click(syncBtn);

    expect(await screen.findByText('Mateo Díaz')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar Pago' }));

    const dialog = await screen.findByRole('dialog');
    const discountInput = within(dialog).getByLabelText(/Descuento/i);
    fireEvent.change(discountInput, { target: { value: '15000' } });

    expect(within(dialog).getByText('$ 85.000')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar Pago' }));

    expect(
      await screen.findByText('Pago registrado correctamente'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Pagado')).toBeInTheDocument();

    const savedPayment = (await testDb.orderPayments.toArray())[0];
    expect(savedPayment.amountMinor).toBe(85000);
    expect(savedPayment.discountMinor).toBe(15000);

    const savedOrder = (await testDb.orders.toArray())[0];
    expect(savedOrder.discountMinor).toBe(15000);
    expect(savedOrder.totalAmountMinor).toBe(85000);

    const linkedIncomes = await testDb.incomes.toArray();
    expect(linkedIncomes).toHaveLength(1);
    expect(linkedIncomes[0]?.amountMinor).toBe(85000);
    expect(linkedIncomes[0]?.note).toContain('Descuento:');

    expect(recordedPayments).toEqual([
      { amountMinor: 85000, discountMinor: 15000 },
    ]);
  });
});
