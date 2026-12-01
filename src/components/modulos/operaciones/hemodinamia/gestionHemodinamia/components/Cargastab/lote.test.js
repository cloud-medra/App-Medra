// Lote en mayúscula en Cargas de Hemodinamia (misma regla que Implantes).
import { describe, it, expect } from 'vitest';
import { construirItemLoteDesdeFila } from './loteAdicionalHelpers';
import { construirItemContenidoPadDesdeFila } from './PadContenidoRow';

const ctx = { numCotizacion: 'C1', totalCotizacion: 0, referencia: 'R', periodoAnio: 2026, periodoMes: 12 };

describe('lote en mayúscula (Hemodinamia)', () => {
  it('contenido del PAD y lote adicional guardan en mayúscula', () => {
    expect(construirItemContenidoPadDesdeFila({ referencia: 'x', cantidad: '1', lote: ' ab-1 ', vencimiento: '' }, 'p', ctx).lote).toBe('AB-1');
    expect(construirItemLoteDesdeFila({ cantidad: 1, lote: 'xy9', vencimiento: '' }, 'p', ctx).lote).toBe('XY9');
  });

  it('los valores fijos no cambian', () => {
    expect(construirItemContenidoPadDesdeFila({ referencia: 'x', cantidad: '1', lote: '', vencimiento: '' }, 'p', ctx).lote).toBe('P');
    expect(construirItemLoteDesdeFila({ cantidad: 1, lote: '', vencimiento: '' }, 'p', ctx).lote).toBe('Sin lote');
  });
});
