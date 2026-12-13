import { describe, expect, it } from 'vitest';
import { normalizeText, slugify, uniqueSlug } from './text';

describe('text service', () => {
  it('normaliza mayúsculas, tildes y espacios múltiples', () => {
    expect(normalizeText('  Panadería   La  María  ')).toBe(
      'panaderia la maria',
    );
  });

  it('genera slugs limpios sin caracteres especiales ni guiones extremos', () => {
    expect(slugify('  Insumos / Materia Prima!! ')).toBe(
      'insumos-materia-prima',
    );
    expect(slugify('Gastos Navidad 2026')).toBe('gastos-navidad-2026');
  });

  it('genera slugs únicos agregando sufijos numéricos cuando hay colisión', () => {
    expect(uniqueSlug('Gastos Navidad', ['gastos-navidad'])).toBe(
      'gastos-navidad-2',
    );
    expect(
      uniqueSlug('Gastos Navidad', ['gastos-navidad', 'gastos-navidad-2']),
    ).toBe('gastos-navidad-3');
  });
});
