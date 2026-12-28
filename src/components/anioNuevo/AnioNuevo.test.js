import { describe, it, expect } from 'vitest';
import { anioCelebrado, esTemporadaAnioNuevo } from './AnioNuevo';

describe('esTemporadaAnioNuevo', () => {
  it('es temporada del 26 de diciembre al 6 de enero', () => {
    expect(esTemporadaAnioNuevo(new Date(2026, 11, 26))).toBe(true);
    expect(esTemporadaAnioNuevo(new Date(2026, 11, 31))).toBe(true);
    expect(esTemporadaAnioNuevo(new Date(2027, 0, 6))).toBe(true);
  });

  it('no es temporada el resto del año', () => {
    expect(esTemporadaAnioNuevo(new Date(2026, 11, 25))).toBe(false);
    expect(esTemporadaAnioNuevo(new Date(2027, 0, 7))).toBe(false);
    expect(esTemporadaAnioNuevo(new Date(2027, 6, 15))).toBe(false);
  });
});

describe('anioCelebrado', () => {
  it('en diciembre es el año siguiente y en enero el actual', () => {
    expect(anioCelebrado(new Date(2026, 11, 28))).toBe(2027);
    expect(anioCelebrado(new Date(2027, 0, 1))).toBe(2027);
  });
});
