import { describe, it, expect } from 'vitest';
import { esTemporadaNavidad } from './Navidad';

describe('esTemporadaNavidad', () => {
  it('es temporada del 1 de diciembre al 6 de enero', () => {
    expect(esTemporadaNavidad(new Date(2026, 11, 1))).toBe(true);
    expect(esTemporadaNavidad(new Date(2026, 11, 31))).toBe(true);
    expect(esTemporadaNavidad(new Date(2027, 0, 6))).toBe(true);
  });

  it('no es temporada el resto del año', () => {
    expect(esTemporadaNavidad(new Date(2026, 10, 30))).toBe(false);
    expect(esTemporadaNavidad(new Date(2027, 0, 7))).toBe(false);
    expect(esTemporadaNavidad(new Date(2027, 6, 15))).toBe(false);
  });
});
