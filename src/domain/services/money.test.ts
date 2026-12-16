import { describe, expect, it } from 'vitest';
import {
  calculateMarginPct,
  formatAxisMoney,
  formatMoney,
  formatMoneyInputMask,
  formatSignedMoney,
  minorToMaskedInput,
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

  it('formatea ejes de gráficas con el símbolo de la moneda configurada', () => {
    expect(formatAxisMoney(150000, 'COP')).toBe('$ 150k');
    expect(formatAxisMoney(1500000, 'COP')).toBe('$ 1.5M');
    expect(formatAxisMoney(0, 'USD')).toBe('US$ 0');
    expect(formatAxisMoney(500000, 'EUR')).toBe('€ 5k');
  });

  it('aplica máscara de miles al escribir y hace round-trip con parseMoneyInput', () => {
    expect(formatMoneyInputMask('1500000', 'COP')).toBe('1.500.000');
    expect(formatMoneyInputMask('0004500', 'COP')).toBe('4.500');
    expect(minorToMaskedInput(82000, 'COP')).toBe('82.000');
    expect(parseMoneyInput('1.500.000', 'COP')).toBe(1500000);

    expect(formatMoneyInputMask('1250.5', 'USD')).toBe('1,250.5');
    expect(minorToMaskedInput(125500, 'USD')).toBe('1,255.00');
    expect(parseMoneyInput('1,250', 'USD')).toBe(125000);
    expect(parseMoneyInput('1,250.50', 'USD')).toBe(125050);

    expect(formatMoneyInputMask('1250,5', 'EUR')).toBe('1.250,5');
    expect(parseMoneyInput('1.250,50', 'EUR')).toBe(125050);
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
