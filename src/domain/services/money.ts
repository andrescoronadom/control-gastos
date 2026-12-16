import { CURRENCY_CONFIGS, type CurrencyCode } from '../models/common';

/**
 * Convierte unidades menores (enteros) a unidades mayores según los decimales de la divisa.
 */
export function minorToMajor(amountMinor: number, currency: CurrencyCode): number {
  const { decimals } = CURRENCY_CONFIGS[currency];
  return decimals === 0 ? amountMinor : amountMinor / Math.pow(10, decimals);
}

/**
 * Formatea un monto en unidades menores con alineación monetaria consistente.
 */
export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode = 'COP',
): string {
  const config = CURRENCY_CONFIGS[currency];
  const value = minorToMajor(amountMinor, currency);

  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.code,
    minimumFractionDigits: config.decimals,
    maximumFractionDigits: config.decimals,
  }).format(value);
}

/**
 * Formatea un monto con signo explícito (+ / -) para lectura rápida en P&L.
 */
export function formatSignedMoney(
  amountMinor: number,
  currency: CurrencyCode = 'COP',
): string {
  if (amountMinor > 0) {
    return `+${formatMoney(amountMinor, currency)}`;
  }
  if (amountMinor < 0) {
    return `-${formatMoney(Math.abs(amountMinor), currency)}`;
  }
  return formatMoney(0, currency);
}

/**
 * Calcula margen porcentual con 1 decimal; devuelve null si el ingreso base es <= 0.
 */
export function calculateMarginPct(
  netMinor: number,
  revenueMinor: number,
): number | null {
  if (revenueMinor <= 0) {
    return null;
  }
  return Math.round((netMinor / revenueMinor) * 1000) / 10;
}

/**
 * Convierte un monto entero en unidad menor a la moneda base usando una tasa de cambio.
 */
export function convertToBaseMinor(
  amountMinor: number,
  exchangeRate = 1,
): number {
  if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
    return 0;
  }
  const safeRate =
    Number.isFinite(exchangeRate) && exchangeRate > 0 ? exchangeRate : 1;
  return Math.round(amountMinor * safeRate);
}

/**
 * Parsea texto ingresado por el usuario a entero en unidades menores.
 * Soporta separadores comunes de miles/decimales en COP y divisas decimales.
 */
export function parseMoneyInput(
  raw: string,
  currency: CurrencyCode = 'COP',
): number | null {
  const cleaned = raw.trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) {
    return null;
  }

  const { decimals } = CURRENCY_CONFIGS[currency];

  if (decimals === 0) {
    // En COP los puntos o comas suelen usarse como separadores de miles.
    const digitsOnly = cleaned.replace(/[.,]/g, '');
    const parsed = Number.parseInt(digitsOnly, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  const sepIndex = Math.max(lastDot, lastComma);

  let normalized = cleaned;
  if (sepIndex !== -1) {
    const intPart = cleaned.slice(0, sepIndex).replace(/[.,]/g, '');
    const fracPart = cleaned.slice(sepIndex + 1).replace(/[.,]/g, '');
    normalized = `${intPart || '0'}.${fracPart}`;
  } else {
    normalized = cleaned.replace(/[.,]/g, '');
  }

  const numeric = Number.parseFloat(normalized);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return null;
  }

  return Math.round(numeric * Math.pow(10, decimals));
}
