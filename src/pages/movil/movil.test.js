import { describe, it, expect } from 'vitest';
import { rutaDeRegreso, opcionesPermitidas, destinosPermitidos, sumarConteo, sinContar } from './movil';

describe('app del celular', () => {
  it('solo vuelve a /movil', () => {
    expect(rutaDeRegreso('movil')).toBe('/movil');
    expect(rutaDeRegreso('/plataforma')).toBeNull();
    expect(rutaDeRegreso('https://otro.sitio')).toBeNull();
    expect(rutaDeRegreso(null)).toBeNull();
  });

  it('opciones según permisos', () => {
    const permisos = new Set(['/bodega/egresoBodega|egreso|btn_confirmar', '/bodega/areasBodega|caja|btn_inventario']);
    const tiene = (r, s, e) => permisos.has(`${r}|${s}|${e}`);
    expect(opcionesPermitidas(tiene).map((o) => o.id)).toEqual(['egreso', 'inventario']);
    expect(destinosPermitidos(tiene, 'inventario')).toEqual(['area']);
    expect(destinosPermitidos(tiene, 'reponer')).toEqual([]);
    expect(opcionesPermitidas(() => true)).toHaveLength(4);
  });

  it('conteo por escaneo', () => {
    let c = {};
    c = sumarConteo(c, 'a');
    c = sumarConteo(c, 'a');
    expect(c.a).toBe('2');
    expect(sumarConteo(c, 'a', -5).a).toBe('0');
    expect(sinContar([{ productoId: 'a' }, { productoId: 'b' }], c).map((p) => p.productoId)).toEqual(['b']);
  });
});
