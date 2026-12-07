import { describe, it, expect } from 'vitest';
import { validarCaja, validarOrdenCaja, nombreSugeridoCopia, productosDuplicados, validarDuplicadoCaja, MAX_NOMBRE_CAJA,idsOrdenadosCaja, compararNombreNatural, totalesCaja, faltanteCaja, resultadoInventarioCaja, repartirFEFO, planReposicionCaja, aplicarMovimiento, planCorreccionCaja, claveLoteReposicion, valorDevolucionLote, aplicarRetornoCaja, LINEAS_PERIODO, lineaDeMovimiento } from './nucleo.mjs';

describe('cajas: validarCaja', () => {
  it('nombre obligatorio, objetivo entero >= 0 y sin productos repetidos', () => {
    expect(validarCaja({ nombre: ' ', productos: [] }).errores[0]).toMatch(/obligatorio/);
    expect(validarCaja({ nombre: 'Caja', productos: [{ productoId: 'a', stockObjetivo: -1 }] }).errores[0]).toMatch(/entero/);
    expect(validarCaja({ nombre: 'Caja', productos: [{ productoId: 'a', stockObjetivo: 1 }, { productoId: 'a', stockObjetivo: 2 }] }).errores[0]).toMatch(/repetido/);
    const ok = validarCaja({ nombre: '  Caja   de tutores ', productos: [{ productoId: 'a', stockObjetivo: 3 }] });
    expect(ok.errores).toEqual([]);
    expect(ok.caja).toEqual({ nombre: 'Caja de tutores', descripcion: '', activa: true });
  });
});

describe('cajas: totales', () => {
  it('completitud sin premiar sobrantes; faltante nunca negativo', () => {
    const t = totalesCaja({
      a: { stockObjetivo: 10, stockActual: 5 },
      b: { stockObjetivo: 10, stockActual: 12 },
    });
    expect(t).toEqual({ cantidadProductos: 2, totalObjetivo: 20, totalActual: 17, totalFaltante: 5, completitud: 75 });
    expect(faltanteCaja({ stockObjetivo: 2, stockActual: 5 })).toBe(0);
    expect(totalesCaja({}).completitud).toBe(100);
  });
});

describe('cajas: reposición', () => {
  it('reparte FEFO: vence primero, sin lote/vencimiento al final, y falla si no alcanza', () => {
    const lotes = [
      { id: 'sl', lote: null, vencimiento: null, disponible: 10 },
      { id: 'b', lote: 'B', vencimiento: '2027-06-01', disponible: 2 },
      { id: 'a', lote: 'A', vencimiento: '2027-01-01', disponible: 3 },
      { id: 'cero', lote: 'C', vencimiento: '2026-01-01', disponible: 0 },
    ];
    expect(repartirFEFO(lotes, 6).map((p) => [p.loteId, p.cantidad])).toEqual([['a', 3], ['b', 2], ['sl', 1]]);
    expect(() => repartirFEFO(lotes, 16)).toThrow(/insuficiente/);
  });

  it('plan: parcial permitido; no más del faltante ni de lo disponible', () => {
    const productos = {
      a: { nombre: 'Tutor S', stockObjetivo: 10, stockActual: 4 },
      b: { nombre: 'Tutor M', stockObjetivo: 5, stockActual: 5 },
      c: { nombre: 'Venda', stockObjetivo: 3, stockActual: 0 },
    };
    const ok = planReposicionCaja(productos, { a: 2 }, { a: 50, c: 0 });
    expect(ok.errores).toEqual([]);
    expect(ok.lineas).toEqual([
      { productoId: 'a', nombre: 'Tutor S', codigoMaestro: '', faltanteAntes: 6, cantidad: 2, pendiente: 4 },
      { productoId: 'c', nombre: 'Venda', codigoMaestro: '', faltanteAntes: 3, cantidad: 0, pendiente: 3 },
    ]);
    expect(planReposicionCaja(productos, { a: 7 }, { a: 50 }).errores[0]).toMatch(/más del faltante/);
    expect(planReposicionCaja(productos, { a: 3 }, { a: 2 }).errores[0]).toMatch(/solo tiene 2/);
    expect(planReposicionCaja(productos, {}, {}).errores[0]).toMatch(/al menos una/);
  });

  it('REPOSICION_CAJA baja el disponible y no toca el tránsito', () => {
    expect(aplicarMovimiento({ disponible: 5, transito: 2 }, { tipo: 'REPOSICION_CAJA', cantidad: 3 })).toEqual({ disponible: 2, transito: 2, transitoPorCentro: {}, enCentro: 0, enCentroPorCentro: {} });
  });
});

describe('cajas: orden de los productos', () => {
  it('compararNombreNatural: números naturales, sin mayúsculas ni tildes', () => {
    const nombres = ['Tornillo 10', 'tornillo 2', 'Tornillo 1'];
    expect([...nombres].sort(compararNombreNatural)).toEqual(['Tornillo 1', 'tornillo 2', 'Tornillo 10']);
    expect(compararNombreNatural('Árbol', 'arbol')).toBe(0);
  });

  it('idsOrdenadosCaja: primero por orden; sin orden al final por nombre natural; el id desempata', () => {
    const productos = {
      x: { nombre: 'Tornillo 10' },
      y: { nombre: 'Tornillo 2' },
      a: { nombre: 'Zeta', orden: 1 },
      b: { nombre: 'Alfa', orden: 0 },
      d: { nombre: 'Gasa' },
      c: { nombre: 'gasa' },
    };
    expect(idsOrdenadosCaja(productos)).toEqual(['b', 'a', 'c', 'd', 'y', 'x']);
    expect(idsOrdenadosCaja({})).toEqual([]);
  });

  it('idsOrdenadosCaja: los números no consecutivos (tras quitar uno) mantienen el orden relativo', () => {
    expect(idsOrdenadosCaja({ a: { nombre: 'A', orden: 5 }, b: { nombre: 'B', orden: 0 }, c: { nombre: 'C', orden: 2 } })).toEqual(['b', 'c', 'a']);
  });

  it('validarOrdenCaja: exige exactamente los productos de la caja, sin repetir', () => {
    const productos = { a: { nombre: 'A', orden: 0 }, b: { nombre: 'B', orden: 1 }, c: { nombre: 'C' } };
    expect(validarOrdenCaja(productos, undefined).errores[0]).toMatch(/Falta/);
    expect(validarOrdenCaja(productos, []).errores[0]).toMatch(/Falta/);
    expect(validarOrdenCaja(productos, ['a', 'a', 'b']).errores[0]).toMatch(/repetido/);
    expect(validarOrdenCaja(productos, ['a', 'b']).errores[0]).toMatch(/cambió/);
    expect(validarOrdenCaja(productos, ['a', 'b', 'z']).errores[0]).toMatch(/cambió/);
    expect(validarOrdenCaja(productos, ['a', 'b', 'c', 'd']).errores[0]).toMatch(/cambió/);
  });

  it('validarOrdenCaja: devuelve solo los órdenes que cambian (incluye los que no tenían)', () => {
    const productos = { a: { nombre: 'A', orden: 0 }, b: { nombre: 'B', orden: 1 }, c: { nombre: 'C' } };
    expect(validarOrdenCaja(productos, ['a', 'b', 'c'])).toEqual({ errores: [], cambios: { c: 2 } });
    expect(validarOrdenCaja(productos, ['b', 'a', 'c'])).toEqual({ errores: [], cambios: { b: 0, a: 1, c: 2 } });
    const yaOrdenado = { a: { orden: 0 }, b: { orden: 1 } };
    expect(validarOrdenCaja(yaOrdenado, ['a', 'b']).cambios).toEqual({});
  });
});

describe('cajas: duplicar', () => {
  it('nombreSugeridoCopia: el siguiente número o "(copia)"', () => {
    expect(nombreSugeridoCopia('Caja #1')).toBe('Caja #2');
    expect(nombreSugeridoCopia('Caja 9')).toBe('Caja 10');
    expect(nombreSugeridoCopia('Kit 09')).toBe('Kit 10');
    expect(nombreSugeridoCopia('Kit 007')).toBe('Kit 008');
    expect(nombreSugeridoCopia('Caja 99')).toBe('Caja 100');
    expect(nombreSugeridoCopia('  Caja   de tutores ')).toBe('Caja de tutores (copia)');
    expect(nombreSugeridoCopia('Caja 2B')).toBe('Caja 2B (copia)');
  });

  it('nombreSugeridoCopia: nunca pasa del largo máximo', () => {
    const largo = 'A'.repeat(MAX_NOMBRE_CAJA);
    expect(nombreSugeridoCopia(largo)).toHaveLength(MAX_NOMBRE_CAJA);
    expect(nombreSugeridoCopia(largo).endsWith(' (copia)')).toBe(true);
    const conNumero = 'B'.repeat(MAX_NOMBRE_CAJA - 1) + '9';
    expect(nombreSugeridoCopia(conNumero)).toHaveLength(MAX_NOMBRE_CAJA);
    expect(nombreSugeridoCopia(conNumero).endsWith('10')).toBe(true);
  });

  it('productosDuplicados: mismo objetivo y orden, stock actual en 0', () => {
    const productos = {
      a: { nombre: 'A', codigoMaestro: 'CA', stockObjetivo: 5, stockActual: 3, orden: 4 },
      b: { nombre: 'B', codigoMaestro: 'CB', stockObjetivo: 2, stockActual: 9, orden: 1 },
      c: { nombre: 'C', stockObjetivo: 1, stockActual: 1 },
    };
    expect(productosDuplicados(productos)).toEqual({
      b: { nombre: 'B', codigoMaestro: 'CB', stockObjetivo: 2, stockActual: 0, orden: 0 },
      a: { nombre: 'A', codigoMaestro: 'CA', stockObjetivo: 5, stockActual: 0, orden: 1 },
      c: { nombre: 'C', codigoMaestro: '', stockObjetivo: 1, stockActual: 0, orden: 2 },
    });
    expect(productosDuplicados({})).toEqual({});
  });

  it('productosDuplicados: una caja sin orden manual conserva el orden por nombre natural', () => {
    const productos = { x: { nombre: 'Tornillo 10', stockObjetivo: 1 }, y: { nombre: 'Tornillo 2', stockObjetivo: 1 } };
    expect(productosDuplicados(productos)).toMatchObject({ y: { orden: 0 }, x: { orden: 1 } });
  });

  it('productosDuplicados: toma nombre y código al día del maestro', () => {
    const r = productosDuplicados({ a: { nombre: 'Viejo', codigoMaestro: 'V', stockObjetivo: 3, stockActual: 2 } }, { a: { nombre: 'Nuevo', codigoMaestro: 'N' } });
    expect(r.a).toEqual({ nombre: 'Nuevo', codigoMaestro: 'N', stockObjetivo: 3, stockActual: 0, orden: 0 });
  });

  it('validarDuplicadoCaja: exige caja y nombre válido, y normaliza el nombre', () => {
    expect(validarDuplicadoCaja({ nombre: 'Caja #2' }).errores[0]).toMatch(/Falta la caja/);
    expect(validarDuplicadoCaja({ cajaId: 'c1', nombre: '   ' }).errores[0]).toMatch(/obligatorio/);
    expect(validarDuplicadoCaja({ cajaId: 'c1', nombre: 'x'.repeat(MAX_NOMBRE_CAJA + 1) }).errores[0]).toMatch(/superar/);
    expect(validarDuplicadoCaja({ cajaId: ' c1 ', nombre: '  Caja   #2 ' })).toEqual({ errores: [], cajaId: 'c1', nombre: 'Caja #2' });
  });
});

describe('cajas: corrección de inventario y reposición', () => {
  const productos = {
    a: { nombre: 'Fijador A', stockObjetivo: 5, stockActual: 5 },
    b: { nombre: 'Fijador B', stockObjetivo: 2, stockActual: 2 },
  };
  // Se contó 0 de A (estaban los 5) y se repusieron 5 de dos lotes.
  const inventario = {
    id: 'inv1',
    lineas: [
      { productoId: 'a', nombre: 'Fijador A', objetivo: 5, actualPrevio: 5, contado: 0, consumo: 5, faltante: 5 },
      { productoId: 'b', nombre: 'Fijador B', objetivo: 2, actualPrevio: 2, contado: 2, consumo: 0, faltante: 0 },
    ],
  };
  const reposiciones = [{
    id: 'r1',
    lineas: [{ productoId: 'a', nombre: 'Fijador A', cantidad: 5, lotes: [
      { lote: 'L1', vencimiento: '2027-01-01', cantidad: 3 },
      { lote: 'L2', vencimiento: null, cantidad: 2 },
    ] }],
  }];
  const k1 = claveLoteReposicion('a', 'L1', '2027-01-01');
  const k2 = claveLoteReposicion('a', 'L2', null);

  it('corrige el conteo y devuelve todo lo repuesto: la caja queda como estaba', () => {
    const r = planCorreccionCaja({ productos, inventario, conteos: { a: 5 }, reposiciones, devoluciones: { r1: { [k1]: 3, [k2]: 2 } } });
    expect(r.errores).toEqual([]);
    expect(r.cambiosConteo).toEqual([{ productoId: 'a', nombre: 'Fijador A', antes: 0, despues: 5 }]);
    expect(r.lineasInventario[0]).toMatchObject({ contado: 5, consumo: 0, faltante: 0, contadoOriginal: 0 });
    expect(r.resumenInventario).toEqual({ consumo: 0, faltante: 0, productosConFaltante: 0 });
    expect(r.totalDevuelto).toBe(5);
    expect(r.productos.a.stockActual).toBe(5); // 5 + (5 − 0) − 5
    expect(r.productos.b.stockActual).toBe(2);
  });

  it('devolución parcial sin corregir conteo; no más de lo repuesto ni stock negativo', () => {
    const ok = planCorreccionCaja({ productos, reposiciones, devoluciones: { r1: { [k2]: 2 } } });
    expect(ok.errores).toEqual([]);
    expect(ok.productos.a.stockActual).toBe(3);
    expect(planCorreccionCaja({ productos, reposiciones, devoluciones: { r1: { [k1]: 4 } } }).errores[0]).toMatch(/más de lo repuesto \(3\)/);
    const yaDevuelto = [{ ...reposiciones[0], lineas: [{ ...reposiciones[0].lineas[0], lotes: [{ lote: 'L1', vencimiento: '2027-01-01', cantidad: 3, devuelto: 2 }] }] }];
    expect(planCorreccionCaja({ productos, reposiciones: yaDevuelto, devoluciones: { r1: { [k1]: 2 } } }).errores[0]).toMatch(/\(1\)/);
    const poco = { a: { ...productos.a, stockActual: 1 } };
    expect(planCorreccionCaja({ productos: poco, reposiciones, devoluciones: { r1: { [k1]: 3 } } }).errores[0]).toMatch(/negativo/);
  });

  it('rechaza reposiciones no elegibles, lotes desconocidos y correcciones vacías', () => {
    expect(planCorreccionCaja({ productos, reposiciones: [], devoluciones: { r1: { [k1]: 1 } } }).errores[0]).toMatch(/ya no se puede corregir/);
    expect(planCorreccionCaja({ productos, reposiciones, devoluciones: { r1: { 'a|X|': 1 } } }).errores[0]).toMatch(/lote/);
    expect(planCorreccionCaja({ productos, inventario, conteos: { a: 0 } }).errores[0]).toMatch(/No hay cambios/);
    expect(planCorreccionCaja({ productos, conteos: { a: 1 } }).errores[0]).toMatch(/no tiene un inventario/);
    expect(planCorreccionCaja({ productos, inventario, conteos: { a: -1 } }).errores[0]).toMatch(/entero/);
  });

  it('valor devuelto: proporcional y el último se lleva el resto exacto', () => {
    expect(valorDevolucionLote({ cantidad: 3, valor: 1000, devolver: 1 })).toBe(333);
    expect(valorDevolucionLote({ cantidad: 3, valor: 1000, devueltoPrevio: 1, valorDevueltoPrevio: 333, devolver: 2 })).toBe(667);
    expect(valorDevolucionLote({ cantidad: 3, valor: 1000, devolver: 0 })).toBe(0);
  });

  it('el retorno desde cajas suma en la cuadratura y devuelve el valor exacto', () => {
    expect(LINEAS_PERIODO.retornoCajas.signo).toBe(1);
    expect(lineaDeMovimiento('RETORNO_CAJA')).toBe('retornoCajas');
    expect(aplicarMovimiento({ disponible: 1, transito: 0 }, { tipo: 'RETORNO_CAJA', cantidad: 2 }).disponible).toBe(3);
    const { costo, valorizado } = aplicarRetornoCaja({ costoPromedio: 100, valorStock: 100 }, { disponible: 1, transito: 0 }, { cantidad: 2, valor: 200, costoSalida: 100 });
    expect(costo).toEqual({ costoPromedio: 100, valorStock: 300 });
    expect(valorizado).toMatchObject({ linea: 'retornoCajas', valor: 200 });
  });
});
