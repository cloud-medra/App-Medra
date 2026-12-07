import { describe, it, expect } from 'vitest';
import { productosDeCaja, moverElemento, lotesParaCorregir, enviosCorreccion, conteosEfectivos } from './cajas';

describe('productosDeCaja', () => {
  it('respeta el orden manual y deja al final los que no tienen, por nombre natural', () => {
    const caja = {
      productos: {
        t10: { nombre: 'Tornillo 10', stockObjetivo: 2, stockActual: 0 },
        t2: { nombre: 'Tornillo 2', stockObjetivo: 1, stockActual: 1 },
        g: { nombre: 'Gasa', stockObjetivo: 5, stockActual: 2, orden: 1 },
        p: { nombre: 'Placa', stockObjetivo: 1, stockActual: 0, orden: 0 },
      },
    };
    const lista = productosDeCaja(caja);
    expect(lista.map((p) => p.productoId)).toEqual(['p', 'g', 't2', 't10']);
    expect(lista[1]).toMatchObject({ productoId: 'g', nombre: 'Gasa', faltante: 3 });
  });

  it('una caja sin orden se ve por nombre natural (como antes, sin migración)', () => {
    const caja = { productos: { a: { nombre: 'Tornillo 10' }, b: { nombre: 'tornillo 9' }, c: { nombre: 'Aguja' } } };
    expect(productosDeCaja(caja).map((p) => p.nombre)).toEqual(['Aguja', 'tornillo 9', 'Tornillo 10']);
    expect(productosDeCaja(null)).toEqual([]);
  });

  it('un producto filtrado (p. ej. solo los con faltante) conserva el orden relativo', () => {
    const caja = { productos: { a: { nombre: 'A', orden: 2, stockObjetivo: 1 }, b: { nombre: 'B', orden: 0, stockObjetivo: 1 }, c: { nombre: 'C', orden: 1, stockObjetivo: 1, stockActual: 1 } } };
    expect(productosDeCaja(caja).filter((p) => p.faltante > 0).map((p) => p.productoId)).toEqual(['b', 'a']);
  });
});

describe('moverElemento', () => {
  it('mueve hacia arriba y hacia abajo sin mutar la lista', () => {
    const lista = ['a', 'b', 'c', 'd'];
    expect(moverElemento(lista, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moverElemento(lista, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(lista).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sin movimiento o fuera de rango devuelve la misma lista', () => {
    const lista = ['a', 'b'];
    expect(moverElemento(lista, 1, 1)).toBe(lista);
    expect(moverElemento(lista, 0, -1)).toBe(lista);
    expect(moverElemento(lista, 1, 2)).toBe(lista);
  });
});

describe('corrección: lotes y envío', () => {
  const reposiciones = [{
    id: 'r1', fecha: 'f',
    lineas: [{ productoId: 'a', nombre: 'A', lotes: [
      { lote: 'L1', vencimiento: '2027-01-01', cantidad: 3, devuelto: 1 },
      { lote: 'L2', vencimiento: null, cantidad: 2, devuelto: 2 },
    ] }],
  }];

  it('lista solo los lotes con algo por devolver', () => {
    const lotes = lotesParaCorregir(reposiciones);
    expect(lotes).toHaveLength(1);
    expect(lotes[0]).toMatchObject({ reposicionId: 'r1', clave: 'a|L1|2027-01-01', pendiente: 2, devuelto: 1 });
  });

  it('envía solo conteos cambiados y devoluciones = registrado − real', () => {
    const lotes = lotesParaCorregir(reposiciones);
    const inventario = { lineas: [{ productoId: 'a', contado: 0 }, { productoId: 'b', contado: 2 }] };
    const r = enviosCorreccion({ inventario, conteos: { a: '5', b: '2' }, lotes, reales: { r1: { 'a|L1|2027-01-01': '0' } } });
    expect(r).toEqual({ conteos: { a: 5 }, devoluciones: { r1: { 'a|L1|2027-01-01': 2 } }, hayCambios: true });
    expect(enviosCorreccion({ inventario, conteos: { a: '0', b: '' }, lotes, reales: { r1: { 'a|L1|2027-01-01': '2' } } }).hayCambios).toBe(false);
  });
});

describe('corrección: lo devuelto ya estaba en la caja', () => {
  const lotes = lotesParaCorregir([{ id: 'r1', lineas: [{ productoId: 'a', nombre: 'A', lotes: [{ lote: 'L1', vencimiento: null, cantidad: 3 }] }] }]);
  const inventario = { lineas: [{ productoId: 'a', contado: 0 }, { productoId: 'b', contado: 2 }] };

  it('devolver 3 sube el contado de 0 a 3 (sin faltante); lo escrito a mano manda', () => {
    const reales = { r1: { 'a|L1|': '0' } };
    expect(conteosEfectivos({ inventario, lotes, reales })).toEqual({ a: '3', b: '2' });
    expect(conteosEfectivos({ inventario, lotes, reales, escritos: { a: '1' }, editados: new Set(['a']) }).a).toBe('1');
    const conteos = conteosEfectivos({ inventario, lotes, reales });
    expect(enviosCorreccion({ inventario, conteos, lotes, reales })).toEqual({ conteos: { a: 3 }, devoluciones: { r1: { 'a|L1|': 3 } }, hayCambios: true });
  });
});
