// Stock por área (bodega_areas) contra una Firestore en memoria: usa la misma
// implementación que las cajas (crearDestinoStock en servicio.js) con
// DESTINO_AREA. También revisa que las cajas sigan escribiendo lo mismo.
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import { crearDb } from '../testutils/firestoreMemoria.mjs';
import { textoArea, validarExtrasArea, DESTINO_AREA, DESTINO_CAJA } from './destinosStock.mjs';
import { TIPOS_MOVIMIENTO, lineaDeMovimiento, LINEAS_PERIODO, ACCIONES } from './nucleo.mjs';

const require = createRequire(import.meta.url);
const servicio = require('./servicio');

const POR = { uid: 'dev', nombre: 'Dev', email: '' };

const inicial = () => ({
  'bodega_productos/ag21': { nombre: 'Aguja 21G', codigoMaestro: 'BOD-1', activo: true, disponible: 20, transito: 0, costoPromedio: 100, valorStock: 2000, conMovimientos: true },
  'bodega_productos/ag23': { nombre: 'Aguja 23G', codigoMaestro: 'BOD-2', activo: true, disponible: 3, transito: 0, costoPromedio: 50, valorStock: 150, conMovimientos: true },
  'bodega_lotes/l21a': { productoId: 'ag21', lote: 'A', vencimiento: null, disponible: 8 },
  'bodega_lotes/l21b': { productoId: 'ag21', lote: 'B', vencimiento: null, disponible: 12 },
  'bodega_lotes/l23': { productoId: 'ag23', lote: 'C', vencimiento: null, disponible: 3 },
  'cierres_periodos/x': { modulo: 'bodega', estado: 'ABIERTO', anio: 2026, mes: 'diciembre' },
  'usuarios/dev': { rol: 'dev', activo: true, nombreCompleto: 'Dev' },
  'usuarios/op': { rol: 'operador', activo: true, permisos: { bodega: ['/bodega/cajasBodega'] }, permisosGranulares: { '/bodega/cajasBodega': {} } },
});

let db; let datos;
const filas = (prefijo) => [...datos.entries()].filter(([r]) => r.startsWith(prefijo)).map(([r, v]) => ({ ruta: r, ...v }));
const area = (id) => datos.get(`bodega_areas/${id}`);

const crearArea = async () => {
  const { id } = await servicio.guardarAreaComo(db, POR, {
    nombre: 'Pabellón 2', centroImplantes: ' pabellon ',
    productos: [{ productoId: 'ag21', stockObjetivo: 5 }, { productoId: 'ag23', stockObjetivo: 5 }],
  });
  return id;
};

beforeEach(() => { ({ db, datos } = crearDb(inicial())); });

describe('textos y configuración', () => {
  it('pasa los textos de caja a área', () => {
    expect(textoArea('La caja ya no existe.')).toBe('El área ya no existe.');
    expect(textoArea('Ya existe una caja llamada "X".')).toBe('Ya existe un área llamada "X".');
    expect(textoArea('El último inventario de la caja ya no existe.')).toBe('El último inventario del área ya no existe.');
    expect(textoArea('Ciérralo antes de reponer cajas.')).toBe('Ciérralo antes de reponer áreas.');
    expect(textoArea('Reposición caja: Pabellón')).toBe('Reposición área: Pabellón');
  });

  it('centro de Implantes en mayúsculas y con largo máximo', () => {
    expect(validarExtrasArea({ centroImplantes: ' pabellon  central ' }).campos).toEqual({ centroImplantes: 'PABELLON CENTRAL' });
    expect(validarExtrasArea({}).campos).toEqual({ centroImplantes: '' });
    expect(validarExtrasArea({ centroImplantes: 'x'.repeat(61) }).errores).toHaveLength(1);
  });

  it('los tipos de movimiento existen y tienen su línea de período', () => {
    [DESTINO_AREA, DESTINO_CAJA].forEach((d) => {
      expect(TIPOS_MOVIMIENTO[d.tipoSalida].disponible).toBe(-1);
      expect(TIPOS_MOVIMIENTO[d.tipoRetorno].disponible).toBe(1);
      expect(LINEAS_PERIODO[lineaDeMovimiento(d.tipoSalida)].signo).toBe(-1);
      expect(LINEAS_PERIODO[lineaDeMovimiento(d.tipoRetorno)].signo).toBe(1);
    });
    expect(lineaDeMovimiento('REPOSICION_AREA')).toBe('salidaAreas');
    expect(ACCIONES.inventariarArea[1]).toBe('/bodega/areasBodega');
  });
});

describe('áreas: flujo completo', () => {
  it('crear: candado del nombre, centro y stock en 0', async () => {
    const id = await crearArea();
    expect(area(id)).toMatchObject({ nombre: 'Pabellón 2', centroImplantes: 'PABELLON', totalObjetivo: 10, totalActual: 0, completitud: 0 });
    expect(filas('bodega_unicos/area__')).toHaveLength(1);
    await expect(servicio.guardarAreaComo(db, POR, { nombre: 'pabellon 2', productos: [] })).rejects.toThrow('Ya existe un área llamada');
  });

  it('reposición con los lotes elegidos: salen esos y ningún otro', async () => {
    const id = await crearArea();
    const repo = await servicio.reponerAreaComo(db, POR, { areaId: id, lotes: { ag21: { l21b: 3, l21a: 1 }, ag23: { l23: 2 } } });
    expect(repo).toMatchObject({ totalRepuesto: 6, totalPendiente: 4 });
    expect(['l21a', 'l21b', 'l23'].map((l) => datos.get(`bodega_lotes/${l}`).disponible)).toEqual([7, 9, 1]);
    expect(datos.get('bodega_productos/ag21')).toMatchObject({ disponible: 16, valorStock: 1600 });
    expect(area(id).productos.ag21.stockActual).toBe(4);
    expect(filas('bodega_movimientos/').filter((m) => m.tipo === 'REPOSICION_AREA').map((m) => [m.loteId, m.cantidad]).sort()).toEqual([['l21a', 1], ['l21b', 3], ['l23', 2]]);
  });

  it('con lotes elegidos rechaza, sin escribir, lo que no alcanza, no existe, es de otro producto, consignado o pasa del faltante', async () => {
    const id = await crearArea();
    datos.set('bodega_lotes/cons', { productoId: 'ag21', lote: 'Z', vencimiento: null, disponible: 9, propietarioId: 'e1' });
    datos.set('bodega_lotes/l21a', { ...datos.get('bodega_lotes/l21a'), disponible: 2 });
    const antes = JSON.stringify([...datos]);
    const con = (lotes) => expect((async () => servicio.reponerAreaComo(db, POR, { areaId: id, lotes }))()).rejects;
    await con({ ag21: { l21a: 3 } }).toThrow('solo quedan 2');
    await con({ ag21: { nada: 1 } }).toThrow('Vuelve a elegir');
    await con({ ag21: { l23: 1 } }).toThrow('Vuelve a elegir');
    await con({ ag21: { cons: 1 } }).toThrow('Vuelve a elegir');
    await con({ ag21: { l21b: 6 } }).toThrow('faltante');
    await con({ ag21: { l21a: 1.5, l21b: 1.5 } }).toThrow('entero');
    await con({ ag21: { l21a: -1, l21b: 3 } }).toThrow('entero');
    await con({}).toThrow('al menos una cantidad');
    expect(JSON.stringify([...datos])).toBe(antes);
  });

  it('inventario, reposición FEFO desde la Bodega General y corrección', async () => {
    const id = await crearArea();
    await servicio.inventariarAreaComo(db, POR, { areaId: id, conteos: { ag21: 0, ag23: 0 } });
    expect(filas(`bodega_areas/${id}/inventarios/`)[0]).toMatchObject({ areaNombre: 'Pabellón 2' });

    const repo = await servicio.reponerAreaComo(db, POR, { areaId: id, cantidades: { ag21: 5, ag23: 3 } });
    expect(repo).toMatchObject({ totalRepuesto: 8, totalPendiente: 2 });
    expect(area(id)).toMatchObject({ totalActual: 8, totalFaltante: 2 });
    expect(datos.get('bodega_productos/ag21').disponible).toBe(15);
    expect(datos.get('bodega_productos/ag23').disponible).toBe(0);

    const movs = filas('bodega_movimientos/');
    expect(movs.every((m) => m.tipo === 'REPOSICION_AREA' && m.areaId === id && m.cajaId === undefined && m.linea === 'salidaAreas')).toBe(true);
    expect(movs[0].observacion).toBe('Reposición área: Pabellón 2');
    expect(movs.reduce((n, m) => n + m.cantidad, 0)).toBe(8);

    // Se contó mal: de lo repuesto de la 23G solo llegaron 2. El que sobra vuelve.
    const repoGuardada = filas(`bodega_areas/${id}/reposiciones/`)[0];
    const lineaAg23 = repoGuardada.lineas.find((l) => l.productoId === 'ag23');
    const clave = `ag23|${lineaAg23.lotes[0].lote}|`;
    const ultimoInv = area(id).ultimoInventario.id;
    await servicio.corregirAreaComo(db, POR, {
      areaId: id, inventarioId: ultimoInv, conteos: {},
      devoluciones: { [repoGuardada.ruta.split('/').pop()]: { [clave]: 1 } },
    });
    const retornos = filas('bodega_movimientos/').filter((m) => m.tipo === 'RETORNO_AREA');
    expect(retornos).toHaveLength(1);
    expect(retornos[0]).toMatchObject({ areaId: id, cantidad: 1, linea: 'retornoAreas', valor: 50 });
    expect(datos.get('bodega_productos/ag23').disponible).toBe(1);
    expect(area(id).productos.ag23.stockActual).toBe(2);
  });

  it('textos del área en los errores', async () => {
    await expect(servicio.inventariarAreaComo(db, POR, { areaId: 'no' })).rejects.toThrow('El área ya no existe.');
    const id = await crearArea();
    await expect(servicio.reponerAreaComo(db, POR, { areaId: id, cantidades: { ag23: 4 } })).rejects.toThrow('la Bodega General solo tiene 3');
  });

  it('el permiso de las cajas no sirve para las áreas', async () => {
    const id = await crearArea();
    await expect(servicio.inventariarArea(db, 'op', { areaId: id, conteos: { ag21: 1, ag23: 1 } })).rejects.toThrow('No tienes permiso');
  });
});

describe('cajas: siguen igual', () => {
  it('mismos campos y textos que antes', async () => {
    const { id } = await servicio.guardarCajaComo(db, POR, { nombre: 'Caja 1', productos: [{ productoId: 'ag21', stockObjetivo: 2 }] });
    expect(area(id)).toBeUndefined();
    expect(datos.get(`bodega_cajas/${id}`)).not.toHaveProperty('centroImplantes');
    await servicio.reponerCajaComo(db, POR, { cajaId: id, cantidades: { ag21: 2 } });
    const m = filas('bodega_movimientos/')[0];
    expect(m).toMatchObject({ tipo: 'REPOSICION_CAJA', cajaId: id, observacion: 'Reposición caja: Caja 1', linea: 'salidaCajas', documentoRef: { tipo: 'REPOSICION_CAJA', cajaId: id } });
    expect(m).not.toHaveProperty('areaId');
    await expect(servicio.inventariarCajaComo(db, POR, { cajaId: 'no' })).rejects.toThrow('La caja ya no existe.');
    expect(typeof servicio.duplicarCaja).toBe('function');
  });
});
