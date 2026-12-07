import { faltanteCaja, idsOrdenadosCaja, claveLoteReposicion, pendienteDevolverLote } from '../../../../../functions/bodega/nucleo.mjs';

// Productos de la caja en su orden manual (`orden`; los que no lo tienen,
// al final por nombre natural), con su faltante. Lo usan el detalle, el
// modal de edición, inventario, reposición y los exportes.
export const productosDeCaja = (caja) => {
  const productos = caja?.productos || {};
  return idsOrdenadosCaja(productos).map((productoId) => ({ productoId, ...productos[productoId], faltante: faltanteCaja(productos[productoId]) }));
};

// Copia de la lista con el elemento de `desde` movido a la posición `hasta`
// (fuera de rango o sin movimiento: la misma lista).
export const moverElemento = (lista, desde, hasta) => {
  if (desde === hasta || desde < 0 || hasta < 0 || desde >= lista.length || hasta >= lista.length) return lista;
  const copia = [...lista];
  const [elemento] = copia.splice(desde, 1);
  copia.splice(hasta, 0, elemento);
  return copia;
};

// Texto de los lotes usados en una línea repuesta: "L123 (2027-01-01) × 2".
export const textoLotes = (lotes = []) => lotes
  .map((l) => `${l.lote || 'S/L'}${l.vencimiento ? ` (${l.vencimiento})` : ''} × ${l.cantidad}`)
  .join(', ') || '—';

// La caja con el stock actual = lo contado en un inventario recién hecho
// (para abrir "Reponer" sin esperar a releerla).
export const cajaTrasInventario = (caja, lineas = []) => ({
  ...caja,
  productos: Object.fromEntries(Object.entries(caja?.productos || {}).map(([id, p]) => {
    const l = lineas.find((x) => x.productoId === id);
    return [id, l ? { ...p, stockActual: l.contado } : p];
  })),
});

// --- Corregir inventario y reposición (CorregirCajaModal) ---

// Lotes de las reposiciones que aún se pueden devolver, en orden:
// [{ reposicionId, fecha, clave, productoId, nombre, lote, vencimiento, cantidad, devuelto, pendiente }].
export const lotesParaCorregir = (reposiciones = []) => reposiciones.flatMap((r) => (r.lineas || [])
  .flatMap((l) => (l.lotes || []).map((lt) => ({
    reposicionId: r.id, fecha: r.fecha, clave: claveLoteReposicion(l.productoId, lt.lote, lt.vencimiento),
    productoId: l.productoId, nombre: l.nombre, lote: lt.lote || null, vencimiento: lt.vencimiento || null,
    cantidad: Number(lt.cantidad) || 0, devuelto: Number(lt.devuelto) || 0, pendiente: pendienteDevolverLote(lt),
  }))))
  .filter((x) => x.pendiente > 0);

// Unidades a devolver por producto según lo escrito ("Repuesto real" vacío = todo repuesto).
export const devolverPorProducto = (lotes = [], reales = {}) => lotes.reduce((acc, x) => {
  const texto = reales[x.reposicionId]?.[x.clave];
  if (texto === undefined || String(texto).trim() === '') return acc;
  const n = x.pendiente - Number(texto);
  if (Number.isInteger(n) && n > 0) acc[x.productoId] = (acc[x.productoId] || 0) + n;
  return acc;
}, {});

// Contado real de cada producto del último inventario. Decisión del
// 07-12-2026: devolver al corregir significa que esas unidades YA estaban en
// la caja (se contó mal), así que el contado sube solo en lo devuelto y la
// caja no queda con faltante. Si el usuario escribe el contado a mano
// (`editados`), manda lo que escribió.
export const conteosEfectivos = ({ inventario, escritos = {}, editados = new Set(), lotes = [], reales = {} }) => {
  const devueltos = devolverPorProducto(lotes, reales);
  return Object.fromEntries((inventario?.lineas || []).map((l) => [
    l.productoId,
    editados.has(l.productoId) ? escritos[l.productoId] ?? '' : String((Number(l.contado) || 0) + (devueltos[l.productoId] || 0)),
  ]));
};

// Lo que se envía a la Function a partir de lo escrito en la pantalla:
//   conteos: solo los productos cuyo contado cambió (vacío = sin cambio);
//   devoluciones: por lote, registrado − repuesto real (vacío = todo repuesto).
// Los valores inválidos se envían igual para que planCorreccionCaja los informe.
export const enviosCorreccion = ({ inventario, conteos = {}, lotes = [], reales = {} }) => {
  const cambiados = Object.fromEntries((inventario?.lineas || [])
    .filter((l) => conteos[l.productoId] !== undefined && String(conteos[l.productoId]).trim() !== '' && Number(conteos[l.productoId]) !== Number(l.contado))
    .map((l) => [l.productoId, Number(conteos[l.productoId])]));
  const devoluciones = {};
  lotes.forEach((x) => {
    const texto = reales[x.reposicionId]?.[x.clave];
    if (texto === undefined || String(texto).trim() === '') return;
    const devolver = x.pendiente - Number(texto);
    if (devolver === 0) return;
    devoluciones[x.reposicionId] = { ...devoluciones[x.reposicionId], [x.clave]: devolver };
  });
  return { conteos: cambiados, devoluciones, hayCambios: Object.keys(cambiados).length > 0 || Object.keys(devoluciones).length > 0 };
};
