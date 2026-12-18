import { describe, it, expect } from 'vitest';
import { diaChile, diasEntre, rangosRutaDias, diaDeRutaGestion, eventosDePartida, clavesCruce, cruzarCobros } from './cobros';

// 2026-12-10 12:00 en Chile (UTC-3 en verano).
const ms = (dia, hora = 12) => Date.parse(`${dia}T${String(hora).padStart(2, '0')}:00:00-03:00`);

describe('fechas y rangos', () => {
  it('día en hora de Chile', () => {
    expect(diaChile(ms('2026-12-10', 23))).toBe('2026-12-10');
    expect(diaChile(Date.parse('2026-12-11T01:00:00Z'))).toBe('2026-12-10');
    expect(diaChile({ toMillis: () => ms('2026-12-01') })).toBe('2026-12-01');
  });

  it('días entre dos fechas, incluyendo ambas', () => {
    expect(diasEntre('2026-12-01', '2026-12-01')).toBe(1);
    expect(diasEntre('2026-11-25', '2026-12-05')).toBe(11);
  });

  it('un rango de ruta por mes', () => {
    expect(rangosRutaDias('2026-12-05', '2026-12-18')).toEqual([
      { desde: 'implantes_gestiones/2026/mes/12/dia/05', hasta: 'implantes_gestiones/2026/mes/12/dia/18~' },
    ]);
    expect(rangosRutaDias('2026-12-28', '2027-01-03')).toEqual([
      { desde: 'implantes_gestiones/2026/mes/12/dia/28', hasta: 'implantes_gestiones/2026/mes/12/dia/31~' },
      { desde: 'implantes_gestiones/2027/mes/01/dia/01', hasta: 'implantes_gestiones/2027/mes/01/dia/03~' },
    ]);
    expect(diaDeRutaGestion('implantes_gestiones/2026/mes/12/dia/05/admision/A1/empresa/E/detalles/x')).toBe('2026-12-05');
  });
});

describe('punto de partida', () => {
  it('sugiere la última reposición que dejó el área completa', () => {
    const { eventos, sugeridoId } = eventosDePartida(
      [{ id: 'i1', fecha: ms('2026-12-09') }, { id: 'i2', fecha: ms('2026-12-15') }],
      [{ id: 'r1', fecha: ms('2026-12-10'), totalPendiente: 0 }, { id: 'r2', fecha: ms('2026-12-16'), totalPendiente: 2 }],
    );
    expect(eventos.map((e) => e.id)).toEqual(['rep:r2', 'inv:i2', 'rep:r1', 'inv:i1']);
    expect(sugeridoId).toBe('rep:r1');
  });

  it('sin reposiciones completas, el evento más antiguo', () => {
    expect(eventosDePartida([{ id: 'i1', fecha: ms('2026-12-09') }], []).sugeridoId).toBe('inv:i1');
    expect(eventosDePartida([], []).sugeridoId).toBeNull();
  });
});

describe('cruce con Implantes', () => {
  const area = {
    centroImplantes: 'PABELLON',
    productos: { a21: { nombre: 'Aguja 21G' }, a23: { nombre: 'Aguja 23G' }, x: { nombre: 'Sin vínculo' } },
  };
  const maestro = {
    a21: { maestroCodigo: { codigo: 'C21', referencia: 'REF-21' } },
    a23: { referencia: 'ref-23' },
    x: {},
  };
  const gestion = (dia, admision, items, extra = {}) => ({
    ruta: `implantes_gestiones/${dia.slice(0, 4)}/mes/${dia.slice(5, 7)}/dia/${dia.slice(8)}/admision/${admision}/empresa/E/detalles/${admision}`,
    datos: { fecha: dia, admision, nombre: `Paciente ${admision}`, medico: 'Dr. X', centro: 'PABELLON', cotizaciones: [{ items }], ...extra },
  });

  it('consumo de los inventarios posteriores vs. lo cobrado por código o referencia', () => {
    const r = cruzarCobros({
      area, maestro,
      desdeMs: ms('2026-12-10', 9), hastaMs: ms('2026-12-15', 20),
      inventarios: [
        { fecha: ms('2026-12-09'), lineas: [{ productoId: 'a21', consumo: 9 }] }, // antes de la partida: no cuenta
        { fecha: ms('2026-12-15', 18), lineas: [{ productoId: 'a21', consumo: 2 }, { productoId: 'a23', consumo: 2 }] },
      ],
      gestiones: [
        gestion('2026-12-11', 'A1', [{ codigo: 'C21', cantidad: 1 }, { codigo: '', referencia: 'REF-23', cantidad: 1 }]),
        gestion('2026-12-12', 'A2', [{ codigo: 'OTRO', cantidad: 3 }]),
        gestion('2026-12-13', 'A3', [{ codigo: 'C21', cantidad: 1 }], { centro: 'HEMODINAMIA' }), // otro centro
        gestion('2026-12-14', 'A4', [{ codigo: 'C21', cantidad: 1 }], { active: false }), // eliminada
        gestion('2026-12-16', 'A5', [{ codigo: 'C21', cantidad: 1 }]), // después del término
      ],
    });
    expect(r.desde).toBe('2026-12-10');
    expect(r.hasta).toBe('2026-12-15');
    expect(r.inventariosEnPeriodo).toBe(1);
    expect(r.productos.find((p) => p.productoId === 'a21')).toMatchObject({ consumo: 2, cobrado: 1, diferencia: 1, cruce: 'codigo' });
    expect(r.productos.find((p) => p.productoId === 'a23')).toMatchObject({ consumo: 2, cobrado: 1, diferencia: 1, cruce: 'referencia' });
    expect(r.productos.find((p) => p.productoId === 'x').cruce).toBeNull();
    expect(r.gestiones.map((g) => [g.admision, g.total])).toEqual([['A1', 2], ['A2', 0]]);
    expect(r.totales).toMatchObject({ consumo: 4, cobrado: 2, diferencia: 2, gestiones: 2, gestionesSinCobro: 1, productosSinCruce: 1 });
  });

  it('sin centro en el área, todas las gestiones del rango', () => {
    const r = cruzarCobros({
      area: { ...area, centroImplantes: '' }, maestro, desdeMs: ms('2026-12-10'), hastaMs: ms('2026-12-15'),
      gestiones: [gestion('2026-12-13', 'A3', [{ codigo: 'C21', cantidad: 1 }], { centro: 'HEMODINAMIA' })],
    });
    expect(r.totales.cobrado).toBe(1);
  });

  it('claves del producto', () => {
    expect(clavesCruce({ maestroCodigo: { codigo: ' C1 ' } })).toMatchObject({ codigo: 'C1', por: 'codigo' });
    expect(clavesCruce({ referencia: 'abc' })).toMatchObject({ referencia: 'ABC', por: 'referencia' });
    expect(clavesCruce(undefined).por).toBeNull();
  });
});
