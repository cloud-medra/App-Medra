import { describe, it, expect } from 'vitest';
import { codigoDeItem, cambiosDeClase } from './claseFaltante';
import { codigosDeEmpresa } from './codigosDeEmpresa';
import { faltaClase } from '../../../../../maestros/shared/codigos/clasesCodigo';

describe('clase faltante', () => {
  it('vacía, P o N/A', () => {
    expect(['', null, 'P', ' n/a '].every(faltaClase)).toBe(true);
    expect(faltaClase('KIT')).toBe(false);
  });

  it('busca el código por referencia y empresa; ambiguo = ninguno', () => {
    const codigos = [{ id: '1', referencia: 'R-1', empresa: 'ACME' }, { id: '2', referencia: 'r-1', empresa: 'OTRA' }];
    expect(codigoDeItem(codigos, { referencia: 'R-1', empresaVinculada: 'Otra' }).id).toBe('2');
    expect(codigoDeItem(codigos, { referencia: 'R-1', empresaVinculada: '' })).toBeNull();
    expect(codigoDeItem(codigos, { referencia: 'X' })).toBeNull();
  });

  it('aplica a las demás líneas sin clase de la misma referencia', () => {
    const items = [{ id: 'a', referencia: 'R', clase: 'P' }, { id: 'b', referencia: 'r', clase: '' }, { id: 'c', referencia: 'R', clase: 'KIT' }, { id: 'd', referencia: 'Z', clase: 'P' }];
    expect(cambiosDeClase(items, items[0], 'IMPLANTE').map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('PAD: lote y vencimiento PAD, salvo en contenido o con lotes repartidos', () => {
    const solo = [{ id: 'a', referencia: 'R', clase: 'P', lote: 'L1' }];
    expect(cambiosDeClase(solo, solo[0], 'PAD')[0].campos).toEqual({ clase: 'PAD', esPad: true, lote: 'PAD', vencimiento: 'PAD' });
    const conLotes = [...solo, { id: 'b', referencia: 'R', clase: 'P', lotePadreId: 'a' }];
    expect(cambiosDeClase(conLotes, conLotes[0], 'PAD').map((c) => c.campos)).toEqual([{ clase: 'PAD' }, { clase: 'PAD' }]);
  });
});

describe('referencias de la empresa del registro', () => {
  const codigos = [{ id: '1', empresa: 'STRYKER S.A.' }, { id: '2', empresa: 'ACME' }];
  it('solo las suyas, sin importar cómo esté escrita', () => {
    expect(codigosDeEmpresa(codigos, 'Stryker SA').map((c) => c.id)).toEqual(['1']);
  });
  it('todas si no hay empresa, está en P o ningún código la tiene', () => {
    ['', 'P', undefined, 'DESCONOCIDA'].forEach((e) => expect(codigosDeEmpresa(codigos, e)).toHaveLength(2));
  });
});
