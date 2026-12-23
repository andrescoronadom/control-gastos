/**
 * FinanceSyncService.gs — Servicio de sincronización para la app Control de Gastos
 *
 * INSTRUCCIONES DE INSTALACIÓN EN TU PROYECTO APPS SCRIPT EXISTENTE:
 * 1. Crea o actualiza un archivo llamado `FinanceSyncService` en tu proyecto Apps Script
 *    y pega este contenido completo.
 * 2. En `Code.gs` dentro de `doPost(e)`, coloca estas 3 rutas ANTES de `if (body.pin !== ADMIN_PIN)`:
 *      if (accion === 'listarPedidosFinanzas') {
 *        return jsonResponse(FinanceSyncService_listOrders_(body.token));
 *      }
 *      if (accion === 'actualizarEstadoPedido') {
 *        return jsonResponse(FinanceSyncService_updateStatus_(body.token, body.datos));
 *      }
 *      if (accion === 'registrarPagoPedido') {
 *        return jsonResponse(FinanceSyncService_recordPayment_(body.token, body.datos));
 *      }
 *    (Nota: si tu helper en Code.gs se llama `jsonResponse_` con guion bajo, úsalo con guion bajo).
 * 3. En Apps Script → Configuración del proyecto → Propiedades del script:
 *    agrega la propiedad `FINANCE_API_TOKEN` con una clave secreta larga que tú inventes.
 * 4. Implementa una NUEVA VERSIÓN de tu Web App ("Implementar → Gestionar implementaciones → Editar"):
 *    - Versión: "Nueva versión"
 *    - Ejecutar como: "Yo"
 *    - Quién tiene acceso: "Cualquier usuario"
 *    y pega la URL terminada en `/exec` + tu `FINANCE_API_TOKEN` en la app Control de Gastos.
 */

function FinanceSyncService_getConfig_() {
  const cfg = typeof APP_CONFIG !== 'undefined' && APP_CONFIG ? APP_CONFIG : null;
  const fallbackId =
    typeof SPREADSHEET_ID !== 'undefined' && SPREADSHEET_ID ? String(SPREADSHEET_ID) : '';
  return {
    spreadsheetId: (cfg && cfg.spreadsheetId) || fallbackId,
    timeZone: (cfg && cfg.timeZone) || Session.getScriptTimeZone() || 'America/Bogota',
    ordersSheetName: (cfg && cfg.sheets && cfg.sheets.orders) || 'Pedidos',
    detailsSheetName: (cfg && cfg.sheets && cfg.sheets.orderDetails) || 'Detalle_Pedidos'
  };
}

function FinanceSyncService_openSpreadsheet_() {
  const cfg = FinanceSyncService_getConfig_();
  if (cfg.spreadsheetId) {
    return SpreadsheetApp.openById(cfg.spreadsheetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function FinanceSyncService_assertToken_(providedToken) {
  const expected = PropertiesService.getScriptProperties().getProperty('FINANCE_API_TOKEN');
  if (!expected) {
    throw { code: 'CONFIG_ERROR', message: 'Falta configurar FINANCE_API_TOKEN en Propiedades del script.' };
  }
  if (!providedToken || String(providedToken).trim() !== String(expected).trim()) {
    throw { code: 'UNAUTHORIZED', message: 'Token de sincronización inválido.' };
  }
}

function FinanceSyncService_toYmd_(value, timeZone) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, timeZone, 'yyyy-MM-dd');
  }
  const text = String(value || '').trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

function FinanceSyncService_errorResponse_(err) {
  return {
    ok: false,
    code: (err && err.code) || 'ERROR',
    message: (err && err.message) || 'No se pudo procesar la solicitud financiera.'
  };
}

function FinanceSyncService_listOrders_(token) {
  try {
    FinanceSyncService_assertToken_(token);

    const cfg = FinanceSyncService_getConfig_();
    const spreadsheet = FinanceSyncService_openSpreadsheet_();
    const ordersSheet = spreadsheet.getSheetByName(cfg.ordersSheetName);
    const detailsSheet = spreadsheet.getSheetByName(cfg.detailsSheetName);
    if (!ordersSheet || !detailsSheet) {
      return { ok: false, code: 'NOT_FOUND', message: 'No existen las hojas Pedidos y Detalle_Pedidos.' };
    }

    const detailsByOrder = {};
    const lastDetailRow = detailsSheet.getLastRow();
    if (lastDetailRow >= 2) {
      const detailRows = detailsSheet.getRange(2, 1, lastDetailRow - 1, 6).getValues();
      detailRows.forEach(function(row) {
        const orderId = String(row[1] || '').trim();
        if (!orderId) return;
        const quantity = Math.max(1, Number(row[4]) || 1);
        const subtotal = Math.max(0, Math.round(Number(row[5]) || 0));
        if (!detailsByOrder[orderId]) detailsByOrder[orderId] = [];
        detailsByOrder[orderId].push({
          productId: String(row[2] || '').trim() || undefined,
          description: String(row[3] || 'Producto').trim(),
          quantity: quantity,
          unitPriceMinor: Math.round(subtotal / quantity),
          totalPriceMinor: subtotal
        });
      });
    }

    const orders = [];
    const lastOrderRow = ordersSheet.getLastRow();
    if (lastOrderRow >= 2) {
      const numCols = Math.max(13, ordersSheet.getLastColumn());
      const orderRows = ordersSheet.getRange(2, 1, lastOrderRow - 1, numCols).getValues();
      orderRows.forEach(function(row) {
        const externalId = String(row[0] || '').trim();
        if (!externalId) return;

        const orderedOn =
          FinanceSyncService_toYmd_(row[1], cfg.timeZone) ||
          Utilities.formatDate(new Date(), cfg.timeZone, 'yyyy-MM-dd');
        const deliveryOn = FinanceSyncService_toYmd_(row[4], cfg.timeZone) || undefined;
        const franjaRaw = String(row[5] || '').trim();
        const deliverySlot = franjaRaw === 'Mañana' || franjaRaw === 'Tarde' ? franjaRaw : undefined;
        const metodoRaw = String(row[10] || '').trim();
        const deliveryMethod =
          metodoRaw === 'Domicilio' || metodoRaw === 'Recoger en Envigado'
            ? metodoRaw
            : undefined;

        orders.push({
          externalId: externalId,
          orderedOn: orderedOn,
          customerName: String(row[2] || 'Cliente').trim(),
          customerPhone: String(row[3] || '').trim() || undefined,
          deliveryOn: deliveryOn,
          deliverySlot: deliverySlot,
          deliveryMethod: deliveryMethod,
          deliveryAddress: String(row[11] || '').trim() || undefined,
          notes: String(row[6] || '').trim() || undefined,
          discountMinor: Math.max(0, Math.round(Number(row[8]) || 0)),
          totalAmountMinor: Math.max(0, Math.round(Number(row[7]) || 0)),
          externalStatusRaw: String(row[12] || 'Pendiente Pago').trim(),
          externalTaskUrl: String(row[9] || '').trim() || undefined,
          items: detailsByOrder[externalId] || []
        });
      });
    }

    return { ok: true, orders: orders };
  } catch (err) {
    return FinanceSyncService_errorResponse_(err);
  }
}

function FinanceSyncService_updateStatus_(token, datos) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    FinanceSyncService_assertToken_(token);
    const orderId = String((datos && datos.orderId) || '').trim();
    const estado = String((datos && datos.estado) || '').trim();
    if (!orderId || !estado) {
      return { ok: false, code: 'BAD_REQUEST', message: 'Falta orderId o estado.' };
    }

    const cfg = FinanceSyncService_getConfig_();
    const spreadsheet = FinanceSyncService_openSpreadsheet_();
    const sheet = spreadsheet.getSheetByName(cfg.ordersSheetName);
    if (!sheet) {
      return { ok: false, code: 'NOT_FOUND', message: 'No existe la hoja Pedidos.' };
    }

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { ok: false, code: 'NOT_FOUND', message: 'Pedido no encontrado.' };
    }

    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || '').trim() === orderId) {
        sheet.getRange(i + 2, 13).setValue(estado);
        return { ok: true };
      }
    }

    return { ok: false, code: 'NOT_FOUND', message: 'Pedido no encontrado en Pedidos.' };
  } catch (err) {
    return FinanceSyncService_errorResponse_(err);
  } finally {
    lock.releaseLock();
  }
}

function FinanceSyncService_recordPayment_(token, datos) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    FinanceSyncService_assertToken_(token);
    if (!datos || !datos.paymentId || !datos.orderId) {
      return { ok: false, code: 'BAD_REQUEST', message: 'Datos de pago incompletos.' };
    }

    const spreadsheet = FinanceSyncService_openSpreadsheet_();
    let sheet = spreadsheet.getSheetByName('Pagos_Pedidos');
    if (!sheet) {
      sheet = spreadsheet.insertSheet('Pagos_Pedidos');
      sheet.getRange(1, 1, 1, 9).setValues([[
        'paymentId',
        'orderId',
        'paidOn',
        'amountMinor',
        'paymentMethod',
        'status',
        'reference',
        'note',
        'discountMinor'
      ]]);
    }

    const paymentDiscountMinor = Math.max(0, Math.round(Number(datos.discountMinor) || 0));
    const nextEstado = String(datos.estado || '').trim();
    const nextRow = Math.max(2, sheet.getLastRow() + 1);
    sheet.getRange(nextRow, 1, 1, 9).setValues([[
      String(datos.paymentId),
      String(datos.orderId),
      String(datos.paidOn || ''),
      Math.round(Number(datos.amountMinor) || 0),
      String(datos.paymentMethod || ''),
      String(datos.status || 'confirmed'),
      String(datos.reference || ''),
      String(datos.note || ''),
      paymentDiscountMinor
    ]]);

    if (paymentDiscountMinor > 0 || nextEstado) {
      const cfg = FinanceSyncService_getConfig_();
      const ordersSheet = spreadsheet.getSheetByName(cfg.ordersSheetName);
      if (ordersSheet && ordersSheet.getLastRow() >= 2) {
        const orderId = String(datos.orderId).trim();
        const orderIds = ordersSheet.getRange(2, 1, ordersSheet.getLastRow() - 1, 1).getValues();
        for (let i = 0; i < orderIds.length; i++) {
          if (String(orderIds[i][0] || '').trim() === orderId) {
            const targetRow = i + 2;
            if (paymentDiscountMinor > 0) {
              const currentDiscount = Math.max(
                0,
                Math.round(Number(ordersSheet.getRange(targetRow, 9).getValue()) || 0)
              );
              ordersSheet.getRange(targetRow, 9).setValue(currentDiscount + paymentDiscountMinor);
            }
            if (nextEstado) {
              ordersSheet.getRange(targetRow, 13).setValue(nextEstado);
            }
            break;
          }
        }
      }
    }

    return { ok: true };
  } catch (err) {
    return FinanceSyncService_errorResponse_(err);
  } finally {
    lock.releaseLock();
  }
}
