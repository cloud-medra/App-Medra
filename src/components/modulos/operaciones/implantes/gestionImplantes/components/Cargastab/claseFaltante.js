import { codigosDeReferencia } from '../../../../../../../../functions/cx/nucleo.mjs';
import { faltaClase } from '../../../../../maestros/shared/codigos/clasesCodigo';
import { normalizarReferencia, esClasePad, VALOR_LOTE_VENCIMIENTO_PAD } from './cargasHelpers';

// Lógica pura de "elegir la clase" de una referencia que no la tiene (Cargas).

// Código del maestro de esa línea, o null si no está o hay varios posibles.
// No se busca por `codigo`: el contenido de un PAD guarda "No lleva OC".
export const codigoDeItem = (codigos, item) => {
  const referencia = normalizarReferencia(item?.referencia);
  if (!referencia) return null;
  const mismos = (codigos || []).filter((c) => normalizarReferencia(c.referencia) === referencia);
  const propios = codigosDeReferencia(mismos, item.empresaVinculada);
  return propios.length === 1 ? propios[0] : null;
};

// Líneas que reciben la clase: las de la misma referencia que tampoco la tienen.
// → [{ id, campos }]. Una línea principal que pasa a PAD queda como si se hubiera
// cargado así (lote y vencimiento "PAD"), salvo que tenga lotes repartidos o fibra.
export const cambiosDeClase = (items, item, clase) => {
  const referencia = normalizarReferencia(item.referencia);
  return items
    .filter((it) => it.id === item.id || (normalizarReferencia(it.referencia) === referencia && faltaClase(it.clase)))
    .map((it) => {
      const pasaAPad = esClasePad(clase) && !it.padPadreId && !it.lotePadreId && !it.fibra
        && !items.some((otro) => otro.lotePadreId === it.id);
      return {
        id: it.id,
        campos: pasaAPad
          ? { clase, esPad: true, lote: VALOR_LOTE_VENCIMIENTO_PAD, vencimiento: VALOR_LOTE_VENCIMIENTO_PAD }
          : { clase },
      };
    });
};
