// App para el celular (/movil): lógica pura de la pantalla (permisos de cada
// opción, conteo por escaneo y regreso a /movil después del login).

// Ruta de la app. El manifest (public/movil.webmanifest) la usa de inicio y
// alcance, y el login vuelve acá si se entró desde ella.
export const RUTA_MOVIL = '/movil';

// El login vuelve a /movil si la URL trae ?volver=movil (lo pone
// ProtectedRoute al pedir sesión desde la app, y el botón Salir de la app).
// Solo se acepta ese valor: nunca una ruta arbitraria venida de la URL.
export const PARAM_VOLVER = 'volver';
export const rutaDeRegreso = (valor) => (valor === 'movil' ? RUTA_MOVIL : null);
export const LOGIN_DESDE_MOVIL = `/?${PARAM_VOLVER}=movil`;

// Opciones de la app y el permiso granular que exige cada una (el mismo que
// pide su Cloud Function, functions/bodega/nucleo.mjs ACCIONES). La pantalla
// de cajas o áreas se elige dentro de Inventario y Reponer.
export const OPCIONES_MOVIL = Object.freeze([
  { id: 'ingreso', etiqueta: 'Ingreso', detalle: 'Recibir productos de un proveedor', permisos: [['/bodega/ingresoBodega', 'documento', 'btn_guardar_borrador']] },
  { id: 'egreso', etiqueta: 'Egreso', detalle: 'Salida a un centro', permisos: [['/bodega/egresoBodega', 'egreso', 'btn_confirmar']] },
  { id: 'inventario', etiqueta: 'Inventario', detalle: 'Contar un área o una caja', permisos: [['/bodega/areasBodega', 'caja', 'btn_inventario'], ['/bodega/cajasBodega', 'caja', 'btn_inventario']] },
  { id: 'reponer', etiqueta: 'Reponer', detalle: 'Completar un área o una caja', permisos: [['/bodega/areasBodega', 'caja', 'btn_reponer'], ['/bodega/cajasBodega', 'caja', 'btn_reponer']] },
]);

// Opciones que puede usar el usuario: alguna de sus permisos alcanza.
export const opcionesPermitidas = (tienePermiso) => OPCIONES_MOVIL.filter((o) => o.permisos.some((p) => tienePermiso(...p)));

// Destinos (área / caja) en que el usuario puede hacer esa acción.
export const destinosPermitidos = (tienePermiso, accion) => [
  ['area', '/bodega/areasBodega'], ['caja', '/bodega/cajasBodega'],
].filter(([, ruta]) => tienePermiso(ruta, 'caja', accion === 'inventario' ? 'btn_inventario' : 'btn_reponer')).map(([clave]) => clave);

// Conteo: { [productoId]: '' | número en texto }. Escanear suma 1; los
// botones suman o restan. Nunca baja de 0.
export const sumarConteo = (conteos, productoId, delta = 1) => {
  const actual = Number(conteos[productoId]) || 0;
  return { ...conteos, [productoId]: String(Math.max(0, actual + delta)) };
};

// Productos aún sin contar (campo vacío).
export const sinContar = (productos, conteos) => productos.filter((p) => conteos[p.productoId] === undefined || conteos[p.productoId] === '');
