import { describe, it, expect } from 'vitest';
import { normalizarTexto, filtrarSugerencias, buscarEmpresaPorDefecto } from './sugerenciasMaestro';

const prestadores = [
  { id: '1', nombre: 'PEREZ SOTO JOSE' },
  { id: '2', nombre: 'José Martínez' },
  { id: '3', nombre: 'ANA ROJAS' },
  { id: '4', nombre: 'JOSE INACTIVO', estado: 'INACTIVO' },
  { id: '5', nombre: 'jose martinez' },
  { id: '6' },
];

describe('normalizarTexto', () => {
  it('quita tildes, pasa a mayúsculas y colapsa espacios', () => {
    expect(normalizarTexto('  José   Pérez ')).toBe('JOSE PEREZ');
    expect(normalizarTexto(null)).toBe('');
  });
});

describe('filtrarSugerencias', () => {
  it('encuentra por parte del nombre, sin tildes ni mayúsculas', () => {
    const ids = filtrarSugerencias(prestadores, 'jose').map((p) => p.id);
    expect(ids).toEqual(['2', '1']);
  });

  it('prioriza los que empiezan con lo escrito', () => {
    expect(filtrarSugerencias(prestadores, 'jose')[0].nombre).toBe('José Martínez');
  });

  it('acepta varias palabras en cualquier orden', () => {
    expect(filtrarSugerencias(prestadores, 'jose perez').map((p) => p.id)).toEqual(['1']);
  });

  it('excluye inactivos, sin nombre y nombres repetidos', () => {
    const ids = filtrarSugerencias(prestadores, '').map((p) => p.id);
    expect(ids).toEqual(['3', '2', '1']);
  });

  it('con "P" (pendiente) muestra todos', () => {
    expect(filtrarSugerencias(prestadores, 'P')).toHaveLength(3);
  });

  it('respeta el límite', () => {
    expect(filtrarSugerencias(prestadores, '', 2)).toHaveLength(2);
  });
});

describe('buscarEmpresaPorDefecto', () => {
  const empresas = [
    { id: 'a', nombre: 'MEDTRONIC' },
    { id: 'b', nombre: 'ITMED SPA' },
    { id: 'c', nombre: 'ITMED' , estado: 'INACTIVO' },
    { id: 'd', nombre: 'ITMED SERVICIOS LIMITADA' },
  ];

  it('encuentra la empresa activa que empieza con el nombre buscado', () => {
    expect(buscarEmpresaPorDefecto(empresas, 'Itmed')?.id).toBe('b');
  });

  it('devuelve null si no está', () => {
    expect(buscarEmpresaPorDefecto(empresas, 'OTRA')).toBeNull();
    expect(buscarEmpresaPorDefecto([], 'ITMED')).toBeNull();
  });
});
