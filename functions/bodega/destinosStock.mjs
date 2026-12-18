// Destinos de stock con objetivo: Cajas (bodega_cajas) y Stock por área
// (bodega_areas). Los dos funcionan igual (stock objetivo por producto,
// inventario, reposición FEFO desde la Bodega General, corrección e
// historial) y comparten la implementación de functions/bodega/servicio.js
// (crearDestinoStock). Acá está lo que los distingue: colección, candado del
// nombre, tipos de movimiento, campo con el id en los movimientos, permisos
// y los textos que ve el usuario.

import { COL, ACCIONES, idUnico, aplicarRetornoCaja, aplicarRetornoArea } from './nucleo.mjs';

export const MAX_CENTRO_IMPLANTES = 60;

// Textos de la caja pasados a un área. El orden importa: primero las frases
// con artículo ("de la caja" → "del área"), después la palabra suelta.
const REEMPLAZOS_AREA = [
  [/de la caja/g, 'del área'],
  [/De la caja/g, 'Del área'],
  [/una caja/g, 'un área'],
  [/Una caja/g, 'Un área'],
  [/la caja/g, 'el área'],
  [/La caja/g, 'El área'],
  [/cajas/g, 'áreas'],
  [/Cajas/g, 'Áreas'],
  [/caja/g, 'área'],
  [/Caja/g, 'Área'],
];
export const textoArea = (texto) => REEMPLAZOS_AREA.reduce((t, [re, por]) => t.replace(re, por), String(texto ?? ''));

// Campos propios del área: `centroImplantes` es el valor del campo `centro`
// de las gestiones de Implantes (ej. PABELLON) con el que "Revisar cobros"
// filtra las cirugías del área. Vacío = todas las gestiones del rango.
export const validarExtrasArea = (datos = {}) => {
  const centroImplantes = String(datos.centroImplantes ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
  const errores = centroImplantes.length > MAX_CENTRO_IMPLANTES
    ? [`El centro de Implantes no puede superar ${MAX_CENTRO_IMPLANTES} caracteres.`]
    : [];
  return { errores, campos: { centroImplantes } };
};

const sinExtras = () => ({ errores: [], campos: {} });

export const DESTINO_CAJA = Object.freeze({
  clave: 'caja',
  col: COL.cajas,
  idUnico: idUnico.caja,
  campoId: 'cajaId',
  campoNombre: 'cajaNombre',
  tipoSalida: 'REPOSICION_CAJA',
  tipoRetorno: 'RETORNO_CAJA',
  aplicarRetorno: aplicarRetornoCaja,
  acciones: {
    guardar: ACCIONES.guardarCaja,
    ordenar: ACCIONES.ordenarCaja,
    duplicar: ACCIONES.duplicarCaja,
    inventariar: ACCIONES.inventariarCaja,
    reponer: ACCIONES.reponerCaja,
  },
  texto: (t) => t,
  extras: sinExtras,
});

export const DESTINO_AREA = Object.freeze({
  clave: 'area',
  col: COL.areas,
  idUnico: idUnico.area,
  campoId: 'areaId',
  campoNombre: 'areaNombre',
  tipoSalida: 'REPOSICION_AREA',
  tipoRetorno: 'RETORNO_AREA',
  aplicarRetorno: aplicarRetornoArea,
  acciones: {
    guardar: ACCIONES.guardarArea,
    ordenar: ACCIONES.ordenarArea,
    duplicar: null,
    inventariar: ACCIONES.inventariarArea,
    reponer: ACCIONES.reponerArea,
  },
  texto: textoArea,
  extras: validarExtrasArea,
});
