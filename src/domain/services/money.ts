import { CURRENCY_CONFIGS, type CurrencyCode } from '../models/common';

/**
 * Devuelve el símbolo configurado de la divisa.
 */
export function getCurrencySymbol(currency: CurrencyCode = 'COP'): string {
  return CURRENCY_CONFIGS[currency].symbol;
}

/**
 * Convierte unidades menores (enteros) a unidades mayores según los decimales de la divisa.
 */
export function minorToMajor(amountMinor: number, currency: CurrencyCode): number {
  const { decimals } = CURRENCY_CONFIGS[currency];
  return decimals === 0 ? amountMinor : amountMinor / Math.pow(10, decimals);
}

/**
 * Formatea un monto en unidades menores con alineación monetaria consistente y símbolo de divisa.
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
 * Formatea etiquetas compactas de ejes en gráficas incluyendo el símbolo de moneda configurada.
 */
export function formatAxisMoney(
  valueMinor: number,
  currency: CurrencyCode = 'COP',
): string {
  const symbol = getCurrencySymbol(currency);
  const major = minorToMajor(valueMinor, currency);
  if (major === 0) return `${symbol} 0`;
  const sign = major < 0 ? '-' : '';
  const absMajor = Math.abs(major);
  if (absMajor >= 1_000_000) {
    const millions = (absMajor / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return `${sign}${symbol} ${millions}M`;
  }
  if (absMajor >= 1_000) {
    const thousands = new Intl.NumberFormat(
      CURRENCY_CONFIGS[currency].locale,
      { maximumFractionDigits: 0 },
    ).format(Math.round(absMajor / 1_000));
    return `${sign}${symbol} ${thousands}k`;
  }
  return `${sign}${symbol} ${Math.round(absMajor)}`;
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

function getInputSeparators(currency: CurrencyCode): {
  thousandSep: '.' | ',';
  decimalSep: '.' | ',';
} {
  if (currency === 'EUR') {
    return { thousandSep: '.', decimalSep: ',' };
  }
  return { thousandSep: ',', decimalSep: '.' };
}

function groupDigitsWithSep(digits: string, sep: '.' | ','): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/**
 * Aplica máscara de separadores de miles mientras el usuario digita un monto.
 */
export function formatMoneyInputMask(
  raw: string,
  currency: CurrencyCode = 'COP',
): string {
  const { decimals } = CURRENCY_CONFIGS[currency];

  if (decimals === 0) {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    const trimmed = digits.replace(/^0+(?=\d)/, '');
    return groupDigitsWithSep(trimmed, '.');
  }

  const { thousandSep, decimalSep } = getInputSeparators(currency);
  const withoutThousands = raw.split(thousandSep).join('');
  const cleaned = withoutThousands.replace(
    decimalSep === '.' ? /[^\d.]/g : /[^\d,]/g,
    '',
  );

  if (!cleaned) return '';

  const sepIdx = cleaned.indexOf(decimalSep);
  if (sepIdx === -1) {
    const intDigits = cleaned.replace(/^0+(?=\d)/, '');
    return groupDigitsWithSep(intDigits, thousandSep);
  }

  const rawInt = cleaned.slice(0, sepIdx).replace(/\D/g, '');
  const intDigits = (rawInt || '0').replace(/^0+(?=\d)/, '');
  const decDigits = cleaned
    .slice(sepIdx + 1)
    .replace(/\D/g, '')
    .slice(0, decimals);

  return `${groupDigitsWithSep(intDigits, thousandSep)}${decimalSep}${decDigits}`;
}

/**
 * Convierte unidades menores almacenadas a texto enmascarado editable en MoneyInput.
 */
export function minorToMaskedInput(
  amountMinor: number,
  currency: CurrencyCode = 'COP',
): string {
  if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
    return '';
  }

  const { decimals } = CURRENCY_CONFIGS[currency];
  if (decimals === 0) {
    return formatMoneyInputMask(String(Math.round(amountMinor)), currency);
  }

  const { thousandSep, decimalSep } = getInputSeparators(currency);
  const majorStr = (Math.round(amountMinor) / Math.pow(10, decimals)).toFixed(
    decimals,
  );
  const [intPart, decPart] = majorStr.split('.');
  const formattedInt = groupDigitsWithSep(intPart, thousandSep);
  return decPart ? `${formattedInt}${decimalSep}${decPart}` : formattedInt;
}

/**
 * Parsea texto ingresado por el usuario a entero en unidades menores.
 * Soporta separadores de miles de máscara y decimales según divisa.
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
    const digitsOnly = cleaned.replace(/[.,]/g, '');
    const parsed = Number.parseInt(digitsOnly, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  const { thousandSep, decimalSep } = getInputSeparators(currency);
  const hasDecimalSep = cleaned.includes(decimalSep);
  const hasThousandSep = cleaned.includes(thousandSep);

  let normalized = cleaned;
  if (hasDecimalSep && hasThousandSep) {
    normalized = cleaned.split(thousandSep).join('');
    if (decimalSep === ',') {
      normalized = normalized.replace(',', '.');
    }
  } else if (hasDecimalSep) {
    const parts = cleaned.split(decimalSep);
    const lastPart = parts[parts.length - 1] ?? '';
    if (parts.length > 2 || (lastPart.length === 3 && parts[0].length <= 3)) {
      // Múltiples separadores o bloque exacto de 3 dígitos (ej. 1.250 sin decimales)
      normalized = cleaned.split(decimalSep).join('');
    } else {
      normalized = cleaned.replace(decimalSep, '.');
    }
  } else if (hasThousandSep) {
    const parts = cleaned.split(thousandSep);
    const lastPart = parts[parts.length - 1] ?? '';
    if (parts.length === 2 && lastPart.length <= 2) {
      normalized = cleaned.replace(thousandSep, '.');
    } else {
      normalized = cleaned.split(thousandSep).join('');
    }
  }

  const numeric = Number.parseFloat(normalized);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return null;
  }

  return Math.round(numeric * Math.pow(10, decimals));
}
