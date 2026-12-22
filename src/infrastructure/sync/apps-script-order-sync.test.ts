import { describe, expect, it, vi } from 'vitest';
import { AppsScriptOrderSyncAdapter } from './apps-script-order-sync';

describe('AppsScriptOrderSyncAdapter', () => {
  it('envía POST text/plain con token en el body (no en URL) y parsea pedidos', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          orders: [
            {
              externalId: 'QG-20261212-AB12CD34',
              orderedOn: '2026-12-12',
              customerName: 'Camila Pérez',
              customerPhone: '3005551122',
              deliveryOn: '2026-12-18',
              deliverySlot: 'Mañana',
              deliveryMethod: 'Domicilio',
              deliveryAddress: 'Calle 10 # 40-20',
              discountMinor: 10000,
              totalAmountMinor: 120000,
              externalStatusRaw: 'Pendiente Pago',
              items: [
                {
                  productId: 'p1',
                  description: 'Torta Navidad',
                  quantity: 2,
                  unitPriceMinor: 60000,
                  totalPriceMinor: 120000,
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const adapter = new AppsScriptOrderSyncAdapter(mockFetch);
    const orders = await adapter.fetchOrders({
      webAppUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'secret-token-123',
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe('https://script.google.com/macros/s/test/exec');
    expect(String(calledUrl)).not.toContain('secret-token-123');
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('omit');
    expect(init?.redirect).toBe('follow');
    expect(init?.headers).toEqual({
      'Content-Type': 'text/plain;charset=utf-8',
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      accion: 'listarPedidosFinanzas',
      token: 'secret-token-123',
      datos: {},
    });

    expect(orders).toHaveLength(1);
    expect(orders[0].externalId).toBe('QG-20261212-AB12CD34');
    expect(orders[0].discountMinor).toBe(10000);
    expect(orders[0].items[0].totalPriceMinor).toBe(120000);
  });

  it('devuelve error claro si el token es inválido', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Token inválido',
        }),
        { status: 200 },
      ),
    );

    const adapter = new AppsScriptOrderSyncAdapter(mockFetch);
    await expect(
      adapter.fetchOrders({
        webAppUrl: 'https://script.google.com/macros/s/test/exec',
        apiToken: 'wrong-token',
      }),
    ).rejects.toThrow('Token de sincronización inválido');
  });

  it('rechaza enlaces de Sheets o /dev y muestra el campo error devuelto por Apps Script', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: false,
          error: 'PIN de administrador incorrecto.',
        }),
        { status: 200 },
      ),
    );
    const adapter = new AppsScriptOrderSyncAdapter(mockFetch);

    await expect(
      adapter.fetchOrders({
        webAppUrl: 'https://docs.google.com/spreadsheets/d/123/edit',
        apiToken: 'token',
      }),
    ).rejects.toThrow(/enlace de Google Sheets/i);

    await expect(
      adapter.fetchOrders({
        webAppUrl: 'https://script.google.com/macros/s/test/dev',
        apiToken: 'token',
      }),
    ).rejects.toThrow(/terminar en \/exec/i);

    await expect(
      adapter.fetchOrders({
        webAppUrl: 'https://script.google.com/macros/s/test/exec',
        apiToken: 'token',
      }),
    ).rejects.toThrow('PIN de administrador incorrecto.');
  });

  it('invoca fetch sin vincular this a la instancia del adaptador (evita Illegal invocation)', async () => {
    const strictWindowFetch = function (
      this: unknown,
    ): Promise<Response> {
      if (this instanceof AppsScriptOrderSyncAdapter) {
        throw new TypeError(
          "Failed to execute 'fetch' on 'Window': Illegal invocation",
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true, orders: [] }), { status: 200 }),
      );
    } as typeof fetch;

    const adapter = new AppsScriptOrderSyncAdapter(strictWindowFetch);
    const result = await adapter.testConnection({
      webAppUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'valid-token',
    });
    expect(result).toEqual({ count: 0 });
  });

  it('envía discountMinor y nota al registrar un pago con descuento', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const adapter = new AppsScriptOrderSyncAdapter(mockFetch);

    await adapter.recordOrderPayment(
      {
        webAppUrl: 'https://script.google.com/macros/s/test/exec',
        apiToken: 'secret-token-123',
      },
      'QG-20261221-DISC01',
      {
        id: 'pay-1',
        orderId: 'ord-1',
        amountMinor: 85000,
        deliveryFeeMinor: 0,
        discountMinor: 15000,
        currency: 'COP',
        paidOn: '2026-12-21',
        paymentMethod: 'transfer',
        status: 'confirmed',
        reference: 'REF-123',
        note: 'Cliente frecuente',
        createdAt: '2026-12-21T12:00:00.000Z',
      },
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(mockFetch.mock.calls[0][1]?.body));
    expect(body).toEqual({
      accion: 'registrarPagoPedido',
      token: 'secret-token-123',
      datos: {
        paymentId: 'pay-1',
        orderId: 'QG-20261221-DISC01',
        paidOn: '2026-12-21',
        amountMinor: 85000,
        deliveryFeeMinor: 0,
        discountMinor: 15000,
        paymentMethod: 'transfer',
        status: 'confirmed',
        reference: 'REF-123',
        note: 'Cliente frecuente [Descuento: 15000]',
      },
    });
  });
});
