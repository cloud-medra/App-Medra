// CX de las gestiones: copia a Códigos (con Firestore en memoria) y nombres.
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import { agregarCx, errorNombreCx, idCx, nombreCx, COLECCION_CX } from './nucleo.mjs';

const require = createRequire(import.meta.url);
const { aplicarCx } = require('./servicio');

const crearDb = () => {
  const datos = new Map();
  let lecturas = 0;
  const refDoc = (path) => ({
    path,
    get: async () => { lecturas += 1; return snap(refDoc(path)); },
    collection: (sub) => ({ doc: () => refDoc(`${path}/${sub}/${datos.size}`) }),
  });
  const snap = (ref) => ({ ref, exists: datos.has(ref.path), data: () => datos.get(ref.path) });
  return {
    datos,
    lecturas: () => lecturas,
    doc: refDoc,
    collection: (nombre) => ({
      doc: (id) => refDoc(`${nombre}/${id}`),
      where: (campo, _op, valor) => ({
        get: async () => {
          lecturas += 1;
          const docs = [...datos.keys()]
            .filter((k) => k.startsWith(`${nombre}/`) && k.split('/').length === 2 && datos.get(k)[campo] === valor)
            .map((k) => snap(refDoc(k)));
          return { docs };
        },
      }),
    }),
    runTransaction: async (fn) => fn({
      get: async (ref) => snap(ref),
      update: (ref, d) => datos.set(ref.path, { ...datos.get(ref.path), ...d }),
      set: (ref, d) => datos.set(ref.path, d),
    }),
  };
};

const RUTA = 'implantes_gestiones/2026/mes/12/dia/11/admision/100/empresa/ACME/detalles/uno';
const gestion = (cx, referencias, empresa = 'ACME') => ({
  observacion: cx, empresa, cotizaciones: [{ items: referencias.map((referencia) => ({ referencia, empresaVinculada: empresa })) }],
});

describe('copia de la CX a Códigos', () => {
  let db;
  const guardar = async (antes, despues) => {
    if (despues) db.datos.set(RUTA, despues); else db.datos.delete(RUTA);
    return aplicarCx(db, db.doc(RUTA), antes, despues);
  };
  const cx = (id) => db.datos.get(`maestros_codigos/${id}`).cx;

  beforeEach(async () => {
    db = crearDb();
    for (const nombre of ['LCA', 'INESTABILIDAD DE RODILLA']) db.datos.set(`${COLECCION_CX}/${await idCx(nombre)}`, { nombre });
    db.datos.set('maestros_codigos/a', { referencia: 'REF-1', empresa: 'ACME' });
    db.datos.set('maestros_codigos/b', { referencia: 'REF-2', empresa: 'ACME', cx: 'LCA' });
  });

  it('acumula sin repetir y deja registro', async () => {
    await guardar(null, gestion('lca', ['REF-1', 'REF-2']));
    expect([cx('a'), cx('b')]).toEqual(['LCA', 'LCA']);
    await guardar(gestion('LCA', ['REF-1']), gestion('INESTABILIDAD DE RODILLA', ['REF-1']));
    expect(cx('a')).toBe('LCA, INESTABILIDAD DE RODILLA');
    expect([...db.datos.keys()].filter((k) => k.startsWith('maestros_codigos/a/logs'))).toHaveLength(2);
    expect([...db.datos.keys()].filter((k) => k.startsWith('maestros_codigos/b/logs'))).toHaveLength(0);
  });

  it('un texto que no está en el maestro no llega a Códigos', async () => {
    await guardar(null, gestion('PACIENTE ALÉRGICO', ['REF-1']));
    expect(cx('a')).toBeUndefined();
  });

  it('un guardado que no cambia la CX ni agrega referencias no lee nada', async () => {
    const g = gestion('LCA', ['REF-1']);
    await guardar(g, { ...g, costo: 5 });
    expect(db.lecturas()).toBe(0);
  });

  it('con la misma CX, solo revisa la referencia nueva', async () => {
    db.datos.get('maestros_codigos/b').cx = '';
    await guardar(gestion('LCA', ['REF-1']), gestion('LCA', ['REF-1', 'REF-2']));
    expect([cx('a'), cx('b')]).toEqual([undefined, 'LCA']);
  });

  it('evento atrasado: copia la CX actual, no la del evento', async () => {
    db.datos.set(RUTA, gestion('INESTABILIDAD DE RODILLA', ['REF-1']));
    await aplicarCx(db, db.doc(RUTA), null, gestion('LCA', ['REF-1']));
    expect(cx('a')).toBe('INESTABILIDAD DE RODILLA');
  });

  it('referencia repetida entre empresas: solo la de la línea; ambigua, ninguna', async () => {
    db.datos.set('maestros_codigos/c', { referencia: 'REF-1', empresa: 'OTRA' });
    await guardar(null, gestion('LCA', ['REF-1']));
    expect([cx('a'), cx('c')]).toEqual(['LCA', undefined]);
    db.datos.get('maestros_codigos/a').cx = '';
    await guardar(null, gestion('LCA', ['REF-1'], 'TERCERA'));
    expect([cx('a'), cx('c')]).toEqual(['', undefined]);
  });

  it('gestión eliminada: no toca nada', async () => {
    expect(await guardar(gestion('LCA', ['REF-1']), null)).toEqual({ cambio: false });
  });
});

describe('nombres', () => {
  it('mayúsculas, sin comas y del largo permitido', () => {
    expect(nombreCx('  rotura  manguito ')).toBe('ROTURA MANGUITO');
    expect(errorNombreCx('LCA')).toBeNull();
    expect(errorNombreCx('LCA, MENISCO')).toMatch(/comas/);
    expect(errorNombreCx('P')).toBeTruthy();
    expect(errorNombreCx('X'.repeat(81))).toBeTruthy();
  });

  it('la misma CX con y sin tilde tiene el mismo ID', async () => {
    expect(await idCx('Fijación')).toBe(await idCx('FIJACION'));
  });

  it('agregarCx descarta rellenos y no repite', () => {
    expect(agregarCx('P', 'LCA')).toBe('LCA');
    expect(agregarCx('lca,menisco', 'HOMBRO')).toBe('LCA, MENISCO, HOMBRO');
    expect(agregarCx('HOMBRO, lca', 'LCA')).toBeNull();
    expect(agregarCx('LX HOMBRO; LCA', 'LCA')).toBeNull();
    expect(agregarCx('LX HOMBRO; LCA', 'MENISCO')).toBe('LX HOMBRO, LCA, MENISCO');
  });
});
