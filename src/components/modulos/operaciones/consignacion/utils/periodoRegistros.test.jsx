// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';

const mockGetDocs = vi.fn();
const conteos = { conteoAnios: { 2025: 5, 2026: 9 }, mesesDe: vi.fn() };

vi.mock('../../shared/gestion/usePeriodosConDatos', () => ({ useConteosPeriodosGestiones: () => conteos }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), doc: vi.fn(), writeBatch: vi.fn(), runTransaction: vi.fn(),
  collectionGroup: (_db, nombre) => nombre,
  documentId: () => '__name__',
  where: (...a) => a,
  orderBy: (...a) => a,
  query: (...a) => a,
  getDocs: (q) => mockGetDocs(q)
}));

import { leerRegistrosDelMes, usePeriodoRegistros } from './periodoRegistros';

const SIN_REGISTROS = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21) });
  conteos.mesesDe = vi.fn(async (anio) => (anio === '2026' ? { '09': 116, 11: 200, 12: 300 } : { '03': 5 }));
  mockGetDocs.mockReset().mockResolvedValue({ docs: ['d'] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('usePeriodoRegistros', () => {
  it('muestra solo los meses con registros, aunque no estén cargados', async () => {
    const { result } = renderHook(() => usePeriodoRegistros(SIN_REGISTROS));
    await waitFor(() => expect(result.current.opcionesFechas.meses).toEqual(['09', '11', '12']));
    expect(result.current.opcionesFechas.anios).toEqual(['2026', '2025']);
    expect(result.current.clavePeriodo).toBe('2026|12');
  });

  it('con "Año (Todos)" une los meses de todos los años', async () => {
    const { result } = renderHook(() => usePeriodoRegistros(SIN_REGISTROS));
    act(() => { result.current.setFiltroAnio(''); result.current.setFiltroMes(''); });
    await waitFor(() => expect(result.current.opcionesFechas.meses).toEqual(['03', '09', '11', '12']));
    expect(result.current.clavePeriodo).toBeNull();
    act(() => result.current.setFiltroMes('03'));
    expect(result.current.clavePeriodo).toBe('2025,2026|03');
  });

  it('si el mes elegido no tiene registros en el año, pasa al más reciente que tenga', async () => {
    const { result } = renderHook(() => usePeriodoRegistros(SIN_REGISTROS));
    act(() => result.current.setFiltroAnio('2025'));
    await waitFor(() => expect(result.current.filtroMes).toBe('03'));
  });

  it('si el conteo falla ofrece los 12 meses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    conteos.mesesDe = vi.fn().mockRejectedValue(new Error('x'));
    const { result } = renderHook(() => usePeriodoRegistros(SIN_REGISTROS));
    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(result.current.opcionesFechas.meses).toHaveLength(12);
  });
});

describe('leerRegistrosDelMes', () => {
  it('acota por la carpeta del mes (nombre) y los estados, sin límite de 150', async () => {
    expect(await leerRegistrosDelMes({}, { anios: ['2026'], mes: '09', estados: ['INGRESADO'] })).toEqual(['d']);
    expect(mockGetDocs).toHaveBeenCalledWith(['detalles',
      ['estado', '==', 'INGRESADO'],
      ['__name__', '>=', 'consignacion_registros/2026/mes/septiembre'],
      ['__name__', '<', 'consignacion_registros/2026/mes/septiembre~'],
      ['__name__', 'desc']]);
  });
});
