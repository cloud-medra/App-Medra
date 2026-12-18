import { normalizarClave, referenciaDeProducto } from '../../../../../functions/bodega/nucleo.mjs';

// "Revisar cobros" de un área (Stock por área): entre una fecha de partida
// (normalmente la última vez que el área quedó completa) y otra de término,
// compara lo que el área consumió (según sus inventarios) con lo que se
// cobró de esos productos en las gestiones de Implantes de esos días, y
// lista las cirugías para encontrar a cuáles no se les informó.
//
// Lógica pura: la pantalla (RevisarCobrosModal.jsx) lee el historial del
// área y las gestiones, y le pasa todo acá.

export const COLECCION_GESTIONES = 'implantes_gestiones';
// Las gestiones se leen por rango de ruta, día por día del rango: como
// mucho un mes y un día, para que la lectura no crezca sin límite.
export const MAX_DIAS_REVISION = 31;

const ZONA = 'America/Santiago';
// Fecha (Date, ms o Timestamp de Firestore) -> 'YYYY-MM-DD' en hora de Chile.
export const diaChile = (fecha) => {
  const ms = typeof fecha === 'number' ? fecha : fecha?.toMillis ? fecha.toMillis() : fecha instanceof Date ? fecha.getTime() : NaN;
  if (!Number.isFinite(ms)) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
};
export const msDe = (fecha) => (typeof fecha === 'number' ? fecha : fecha?.toMillis ? fecha.toMillis() : fecha instanceof Date ? fecha.getTime() : null);

// Días calendario entre dos 'YYYY-MM-DD', contando ambos extremos.
export const diasEntre = (desde, hasta) => {
  const a = Date.UTC(...desde.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  const b = Date.UTC(...hasta.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  return Math.round((b - a) / 86400000) + 1;
};

// Rangos de documentId() para leer las gestiones de los días desde..hasta
// (collectionGroup 'detalles'): uno por mes que toque el rango. La ruta es
// '{col}/{anio}/mes/{MM}/dia/{DD}/...' (getDetallesRef); el '~' cierra el
// último día. Cada documento leído se confirma con `fechaEnRango`.
export const rangosRutaDias = (desde, hasta, coleccion = COLECCION_GESTIONES) => {
  const rangos = [];
  let [anio, mes] = desde.split('-').map(Number);
  const [anioFin, mesFin] = hasta.split('-').map(Number);
  while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
    const mm = String(mes).padStart(2, '0');
    const primero = anio === Number(desde.slice(0, 4)) && mes === Number(desde.slice(5, 7)) ? desde.slice(8, 10) : '01';
    const ultimo = anio === anioFin && mes === mesFin ? hasta.slice(8, 10) : '31';
    rangos.push({ desde: `${coleccion}/${anio}/mes/${mm}/dia/${primero}`, hasta: `${coleccion}/${anio}/mes/${mm}/dia/${ultimo}~` });
    mes += 1;
    if (mes > 12) { mes = 1; anio += 1; }
  }
  return rangos;
};

// Día de la gestión según su ruta (el que usó getDetallesRef al guardarla).
export const diaDeRutaGestion = (ruta, coleccion = COLECCION_GESTIONES) => {
  const p = String(ruta || '').split('/');
  return p[0] === coleccion && p[2] === 'mes' && p[4] === 'dia' ? `${p[1]}-${p[3]}-${p[5]}` : null;
};
export const fechaEnRango = (dia, desde, hasta) => Boolean(dia) && dia >= desde && dia <= hasta;

// Puntos de partida posibles: inventarios y reposiciones del historial, más
// recientes primero. Se sugiere la última reposición que dejó el área
// completa (sin pendiente); si no hay, el evento más antiguo leído.
export const eventosDePartida = (inventarios = [], reposiciones = []) => {
  const eventos = [
    ...inventarios.map((i) => ({ id: `inv:${i.id}`, tipo: 'INVENTARIO', ms: msDe(i.fecha), usuario: i.usuario?.nombre || '', faltante: i.resumen?.faltante ?? null })),
    ...reposiciones.map((r) => ({ id: `rep:${r.id}`, tipo: 'REPOSICION', ms: msDe(r.fecha), usuario: r.usuario?.nombre || '', completa: !(Number(r.totalPendiente) > 0), repuesto: r.totalRepuesto || 0 })),
  ].filter((e) => Number.isFinite(e.ms)).sort((a, b) => b.ms - a.ms);
  const sugerido = eventos.find((e) => e.tipo === 'REPOSICION' && e.completa) || eventos[eventos.length - 1] || null;
  return { eventos, sugeridoId: sugerido?.id || null };
};

// Cómo se reconoce cada producto del área en los ítems de Implantes: por el
// código del maestro clínico vinculado (el mismo que copia Cargas al ítem);
// si el producto no está vinculado, por la referencia (menos seguro:
// una referencia se puede repetir entre empresas).
export const clavesCruce = (producto) => {
  const codigo = String(producto?.maestroCodigo?.codigo || '').trim();
  const referencia = normalizarClave(referenciaDeProducto(producto || {}) || '');
  return { codigo, referencia, por: codigo ? 'codigo' : referencia ? 'referencia' : null };
};

const itemsDe = (gestion) => (Array.isArray(gestion?.cotizaciones?.[0]?.items) ? gestion.cotizaciones[0].items : []);

// Resultado del cruce.
//   area: { productos: { [productoId]: { nombre, codigoMaestro } }, centroImplantes }
//   maestro: { [productoId]: producto de Bodega } (maestroCodigo, referencia)
//   inventarios: historial del área [{ fecha, lineas: [{ productoId, consumo }] }]
//   gestiones: [{ ruta, datos }] leídas del rango (sin filtrar)
//   desdeMs / hastaMs: el período. Consumo = suma del consumo de los
//   inventarios hechos DESPUÉS de la partida y hasta el término (cada uno
//   cuenta lo usado desde el inventario o reposición anterior).
//   Gestiones: las de los días desde..hasta (hora de Chile), activas y del
//   centro del área si tiene uno.
export const cruzarCobros = ({ area, maestro = {}, inventarios = [], gestiones = [], desdeMs, hastaMs }) => {
  const desde = diaChile(desdeMs);
  const hasta = diaChile(hastaMs);
  const centro = normalizarClave(area?.centroImplantes || '');
  const ids = Object.keys(area?.productos || {});

  const claves = Object.fromEntries(ids.map((id) => [id, clavesCruce(maestro[id])]));
  const porCodigo = new Map();
  const porReferencia = new Map();
  ids.forEach((id) => {
    const c = claves[id];
    if (c.por === 'codigo') porCodigo.set(c.codigo, id);
    else if (c.por === 'referencia') porReferencia.set(c.referencia, id);
  });
  const productoDeItem = (item) => {
    const codigo = String(item?.codigo || '').trim();
    if (codigo && porCodigo.has(codigo)) return porCodigo.get(codigo);
    const ref = normalizarClave(item?.referencia || '');
    return ref && porReferencia.has(ref) ? porReferencia.get(ref) : null;
  };

  // Consumo según los inventarios posteriores a la partida.
  const invsPeriodo = inventarios.filter((i) => { const ms = msDe(i.fecha); return ms > desdeMs && ms <= hastaMs; });
  const consumo = Object.fromEntries(ids.map((id) => [id, 0]));
  invsPeriodo.forEach((i) => (i.lineas || []).forEach((l) => { if (l.productoId in consumo) consumo[l.productoId] += Number(l.consumo) || 0; }));

  // Gestiones del período.
  const cobrado = Object.fromEntries(ids.map((id) => [id, 0]));
  const filas = gestiones
    .map(({ ruta, datos }) => ({ ruta, datos, dia: datos?.fecha && /^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) ? datos.fecha : diaDeRutaGestion(ruta) }))
    .filter(({ datos, dia }) => datos && datos.active !== false && fechaEnRango(dia, desde, hasta))
    .filter(({ datos }) => !centro || normalizarClave(datos.centro || '') === centro)
    .map(({ ruta, datos, dia }) => {
      const cobros = {};
      itemsDe(datos).forEach((item) => {
        const id = productoDeItem(item);
        const n = Number(item?.cantidad) || 0;
        if (!id || !n) return;
        cobros[id] = (cobros[id] || 0) + n;
        cobrado[id] += n;
      });
      const total = Object.values(cobros).reduce((n, v) => n + v, 0);
      return {
        ruta, dia, admision: datos.admision || '', paciente: datos.nombre || '', medico: datos.medico || '',
        centro: datos.centro || '', estado: datos.estado || '', solicitud: datos.solicitud || '', cobros, total,
      };
    })
    .sort((a, b) => (a.dia === b.dia ? String(a.admision).localeCompare(String(b.admision)) : a.dia < b.dia ? -1 : 1));

  const productos = ids.map((id) => {
    const p = area.productos[id];
    const c = claves[id];
    return {
      productoId: id, nombre: p.nombre, codigoMaestro: p.codigoMaestro || '', cruce: c.por, codigoClinico: c.codigo,
      consumo: consumo[id], cobrado: cobrado[id], diferencia: consumo[id] - cobrado[id],
    };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));

  return {
    desde, hasta, centro,
    inventariosEnPeriodo: invsPeriodo.length,
    productos,
    gestiones: filas,
    totales: {
      consumo: productos.reduce((n, p) => n + p.consumo, 0),
      cobrado: productos.reduce((n, p) => n + p.cobrado, 0),
      diferencia: productos.reduce((n, p) => n + p.diferencia, 0),
      gestiones: filas.length,
      gestionesSinCobro: filas.filter((g) => g.total === 0).length,
      productosSinCruce: productos.filter((p) => !p.cruce).length,
    },
  };
};
