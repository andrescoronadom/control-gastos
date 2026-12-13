import { describe, expect, it } from 'vitest';
import {
  calculateMarginPct,
  formatMoney,
  formatSignedMoney,
  parseMoneyInput,
} from './money';

describe('money service', () => {
  it('formatea montos enteros en COP sin decimales', () => {
    const formatted = formatMoney(150000, 'COP');
    expect(formatted).toContain('150.000');
  });

  it('formatea montos en USD desde centavos', () => {
    expect(formatMoney(12550, 'USD')).toBe('$125.50');
  });

  it('formatea montos con signo explícito para P&L', () => {
    expect(formatSignedMoney(45000, 'COP').startsWith('+')).toBe(true);
    expect(formatSignedMoney(-12000, 'COP').startsWith('-')).toBe(true);
    expect(formatSignedMoney(0, 'COP')).not.toMatch(/^[+-]/);
  });

  it('calcula margen porcentual y devuelve null si no hay ingresos', () => {
    expect(calculateMarginPct(330000, 850000)).toBe(38.8);
    expect(calculateMarginPct(-10000, 0)).toBeNull();
  });

  it('parsea entradas de usuario en COP y USD', () => {
    expect(parseMoneyInput('125.000', 'COP')).toBe(125000);
    expect(parseMoneyInput('$ 89,500', 'COP')).toBe(89500);
    expect(parseMoneyInput('42.75', 'USD')).toBe(4275);
    expect(parseMoneyInput('', 'COP')).toBeNull();
  });
});
