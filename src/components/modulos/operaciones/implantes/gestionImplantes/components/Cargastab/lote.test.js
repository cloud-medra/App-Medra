// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { normalizarLote, leerLoteDelInput } from './cargasHelpers';
import { construirItemLoteDesdeFila } from './loteAdicionalHelpers';
import { construirItemContenidoPadDesdeFila } from './PadContenidoRow';
import { deBorrador } from './contenidoPadHelpers';

describe('lote en mayúscula', () => {
  it('normalizarLote pasa a mayúscula y recorta', () => {
    expect(normalizarLote('  ab12c ')).toBe('AB12C');
    expect(normalizarLote('')).toBe('');
    expect(normalizarLote(undefined)).toBe('');
  });

  it('leerLoteDelInput deja el input en mayúscula y conserva el cursor', () => {
    const input = document.createElement('input');
    input.value = 'Lab1x';
    input.setSelectionRange(2, 2);
    expect(leerLoteDelInput({ target: input })).toBe('LAB1X');
    expect(input.value).toBe('LAB1X');
    expect(input.selectionStart).toBe(2);
  });

  it('contenido del PAD, lote adicional y edición guardan en mayúscula', () => {
    const ctx = { numCotizacion: 'C1', totalCotizacion: 0, referencia: 'R', periodoAnio: 2026, periodoMes: 12 };
    expect(construirItemContenidoPadDesdeFila({ referencia: 'x', cantidad: '1', lote: 'ab-1', vencimiento: '' }, 'p', ctx).lote).toBe('AB-1');
    expect(construirItemLoteDesdeFila({ cantidad: 1, lote: 'xy9', vencimiento: '' }, 'p', ctx).lote).toBe('XY9');
    expect(deBorrador({ referencia: 'r', cantidad: '1', lote: 'qw', vencimiento: '' }).lote).toBe('QW');
  });

  it('los valores fijos no cambian', () => {
    const ctx = { numCotizacion: 'C1', periodoAnio: 2026, periodoMes: 12 };
    expect(construirItemContenidoPadDesdeFila({ referencia: 'x', cantidad: '1', lote: '', vencimiento: '' }, 'p', ctx).lote).toBe('P');
    expect(construirItemLoteDesdeFila({ cantidad: 1, lote: ' ', vencimiento: '' }, 'p', ctx).lote).toBe('Sin lote');
    expect(deBorrador({ referencia: 'r', cantidad: '1', lote: '', vencimiento: '' }).lote).toBe('Sin lote');
  });
});
