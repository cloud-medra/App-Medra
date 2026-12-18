import { createContext, useContext } from 'react';
import { idUnico } from '../../../../../functions/bodega/nucleo.mjs';
import { textoArea } from '../../../../../functions/bodega/destinosStock.mjs';
import {
  leerCajas, leerCaja, leerHistorialCaja, guardarCaja, ordenarCaja, duplicarCaja, inventariarCaja, reponerCaja, corregirCaja,
  leerAreas, leerArea, leerHistorialArea, guardarArea, ordenarArea, inventariarArea, reponerArea, corregirArea,
} from '../shared/bodegaApi';

// Las pantallas de Cajas sirven también para Stock por área (mismo modelo y
// flujo; ver functions/bodega/destinosStock.mjs). Cada una toma de acá su
// ruta de permisos, el campo con el id que espera su Function, sus lecturas
// y llamadas, y `texto`, que pasa los textos de "caja" a "área".
//
// `prefijoAnchos`: clave de los anchos de columna guardados (las cajas
// mantienen la suya).
export const DESTINO_VISTA_CAJA = Object.freeze({
  clave: 'caja',
  path: '/bodega/cajasBodega',
  campoId: 'cajaId',
  idUnico: idUnico.caja,
  prefijoAnchos: 'bodega.caja',
  permiteDuplicar: true,
  texto: (t) => t,
  placeholderNombre: 'Ej. Caja de tutores',
  api: {
    leerTodos: leerCajas, leerUno: leerCaja, historial: leerHistorialCaja,
    guardar: guardarCaja, ordenar: ordenarCaja, duplicar: duplicarCaja,
    inventariar: inventariarCaja, reponer: reponerCaja, corregir: corregirCaja,
  },
});

export const DESTINO_VISTA_AREA = Object.freeze({
  clave: 'area',
  path: '/bodega/areasBodega',
  campoId: 'areaId',
  idUnico: idUnico.area,
  prefijoAnchos: 'bodega.area',
  permiteDuplicar: false,
  texto: textoArea,
  placeholderNombre: 'Ej. Pabellón central',
  api: {
    leerTodos: leerAreas, leerUno: leerArea, historial: leerHistorialArea,
    guardar: guardarArea, ordenar: ordenarArea, duplicar: null,
    inventariar: inventariarArea, reponer: reponerArea, corregir: corregirArea,
  },
});

const DestinoContext = createContext(DESTINO_VISTA_CAJA);
export const DestinoProvider = DestinoContext.Provider;
// Sin proveedor (Cajas de siempre) devuelve el destino de las cajas.
export const useDestino = () => useContext(DestinoContext);
