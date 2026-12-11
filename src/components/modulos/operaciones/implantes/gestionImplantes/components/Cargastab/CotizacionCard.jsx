import React, { useState, useMemo, useLayoutEffect, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Trash2,
  Pencil,
  Check,
  X,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Package,
  PackagePlus,
  Layers,
  Lock,
  RotateCcw,
  Cable,
  ListPlus
} from 'lucide-react';
import {
  formatearFechaTabla,
  calcularEmpresaNoCoincide,
  calcularCamposFinancieros,
  ESTADO_CARGA_OPTIONS,
  getEstadoCargaStyle,
  camposCambioEstadoCarga,
  ESTADO_SIN_CARGO,
  getEstadoCargaRowStyle,
  CODIGO_SIN_OC,
  VALOR_LOTE_VENCIMIENTO_PAD,
  tieneContenidoPad,
  anchosConExtra,
  codigoParaMostrar,
  normalizarReferencia,
  esIngresoNormal,
  normalizarLote,
  leerLoteDelInput
} from './cargasHelpers';
import { ManijaRedimension } from '../../../../../../ui/ManijaRedimension';
import { useAutocompleteReferencia } from './useAutocompleteReferencia';
import { BotonElegirClase } from './BotonElegirClase';
import { faltaClase } from '../../../../../maestros/shared/codigos/clasesCodigo';
import { PadContenidoRow, crearFilaContenidoPadVacia, construirItemContenidoPadDesdeFila } from './PadContenidoRow';
import { formatearPesos } from '../../../../../../../utils/formatearMoneda';
import ModalConfirmarCarga from '../../../../shared/ModalConfirmarCarga';
import { CLASE_SIN_FLECHAS, SIN_CAMBIO_ACCIDENTAL } from '../../../../../../ui/numeroSinFlechas';
import { esCodigoFibra, textoFibra } from '../../../fibras/fibrasNucleo';
import { esPantallaEscritorio } from '../../../../shared/gestion/fijarColumnas';
import { puedeSolicitarPrecioCargas } from '../../../../../maestros/shared/solicitudesPrecio/solicitudesPrecio';

// Etiqueta de una línea de fibra reutilizable: "2/5 FIB-0007" (el mismo
// número que el uso en Implantes → Fibras → Detalle) o "por registrar" si aún
// no se guarda la gestión. La referencia (lo principal) ya es la de la línea;
// el código interno va en tono suave, solo para distinguir fibras de la misma
// referencia.
const EtiquetaFibra = ({ fibra, referencia }) => (
  <span
    className="flex items-center gap-0.5 text-pequeno px-1 rounded bg-teal-100 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 shrink-0"
    title={fibra.numeroUso ? `Fibra ${textoFibra({ ...fibra, referencia })}: uso ${fibra.numeroUso} de ${fibra.usosTotales}` : 'El uso se registra al guardar la gestión'}
  >
    <Cable size={9} /> {fibra.numeroUso ? `${fibra.numeroUso}/${fibra.usosTotales}` : 'por registrar'}
    <span className="tabular-nums text-teal-500/80 dark:text-teal-500/70">{fibra.codigoInterno}</span>
  </span>
);

// Mismo sistema de columnas redimensionables que usa el CotizacionCard de
// Hemodinamia (Cargastab/CotizacionCard.jsx) — se agrega la columna "Veces
// Costo" que sí muestra este módulo (Hemodinamia no la tiene). Sin
// table-layout: fixed + un ancho mínimo por columna, el navegador podía
// achicar la columna Fecha lo suficiente como para partir "22-09-2026" en
// 3 líneas (el '-' es un punto de corte válido para el wrap de texto).
// `px` (opcional): relleno horizontal de la columna en encabezado y celdas
// (por defecto px-2.5); permite columnas más angostas sin cortar el contenido.
const COLUMNAS_ITEMS = [
  // N° de fila: solo visual (posición en la tabla, no se guarda).
  { key: 'numero', label: 'N°', ancho: 34, min: 28, align: 'center', px: 'px-1' },
  { key: 'id', label: 'ID', ancho: 60, min: 40 },
  { key: 'fecha', label: 'Fecha', ancho: 80, min: 40 },
  { key: 'codigo', label: 'Código', ancho: 70, min: 40 },
  { key: 'cantidad', label: 'Cant.', ancho: 50, min: 36, align: 'center' },
  { key: 'venta', label: 'Venta', ancho: 85, min: 40 },
  { key: 'referencia', label: 'Referencia', ancho: 130, min: 90 },
  { key: 'descriptorAuto', label: 'Desc. Auto', ancho: 130, min: 60 },
  { key: 'clase', label: 'Clase', ancho: 50, min: 32 },
  { key: 'tipo', label: 'Tipo', ancho: 50, min: 32 },
  { key: 'precio', label: 'Precio', ancho: 69, min: 40, px: 'px-1.5' },
  { key: 'vecesCosto', label: 'Veces Costo', ancho: 75, min: 55, align: 'center' },
  { key: 'totalItem', label: 'Total Ítem', ancho: 69, min: 40, px: 'px-1.5' },
  { key: 'lote', label: 'Lote', ancho: 60, min: 40 },
  { key: 'vencimiento', label: 'Vencimiento', ancho: 82, min: 40, px: 'px-2' },
  { key: 'estadoCarga', label: 'Estado Carga', ancho: 100, min: 60 },
  { key: 'acciones', label: 'Acciones', ancho: 110, min: 85, align: 'center' }
];
// Modo lectura (Reporte Info → detalle de la gestión): sin "Acciones".
const COLUMNAS_LECTURA = COLUMNAS_ITEMS.filter(col => col.key !== 'acciones');

// En el celular los botones de Acciones son más grandes (táctiles): la
// columna parte más ancha para que no se recorten.
// Acciones: hasta 5 íconos (contenido PAD, elegir clase, solicitar precio, editar, eliminar).
const ANCHO_ACCIONES_CELULAR = 165;
const anchosItemsPorDefecto = () => {
  const anchos = COLUMNAS_ITEMS.reduce((acc, col) => ({ ...acc, [col.key]: col.ancho }), {});
  return esPantallaEscritorio() ? anchos : { ...anchos, acciones: ANCHO_ACCIONES_CELULAR };
};

// El listado de sugerencias vive dentro de la tabla de ítems, que tiene
// overflow-auto (para poder hacer scroll horizontal/vertical) — eso recorta
// cualquier dropdown posicionado con `absolute` que se salga de sus bordes.
// Se resuelve sacándolo del flujo de la tabla con un portal a document.body,
// posicionado en coordenadas de viewport (position: fixed) en base al
// elemento ancla, recalculadas en cada scroll/resize.
const DropdownReferenciaPortal = ({ anchorRef, portalRef, children }) => {
  const [rect, setRect] = useState(null);

  useLayoutEffect(() => {
    const actualizarPosicion = () => {
      if (anchorRef.current) setRect(anchorRef.current.getBoundingClientRect());
    };
    actualizarPosicion();
    window.addEventListener('scroll', actualizarPosicion, true);
    window.addEventListener('resize', actualizarPosicion);
    return () => {
      window.removeEventListener('scroll', actualizarPosicion, true);
      window.removeEventListener('resize', actualizarPosicion);
    };
  }, [anchorRef]);

  if (!rect) return null;

  return createPortal(
    <div
      ref={portalRef}
      style={{ position: 'fixed', top: rect.bottom + 4, left: rect.left, zIndex: 9999 }}
    >
      {children}
    </div>,
    document.body
  );
};

const BORRADOR_VACIO = {
  referencia: '', codigo: '', precio: '', empresaVinculada: '', tipoVinculado: '', detalle: '', descriptorAuto: '', clase: '',
  cantidad: '', lote: '', vencimiento: ''
};

export const CotizacionCard = ({
  cotizacion,
  bloqueEmpresa,
  gestionId,
  bloqueFecha,
  recargosActivos,
  periodoAbierto,
  onAgregarItem,
  onEliminarItem,
  onEliminarCotizacion,
  onActualizarEstadoItem,
  onEditarItem,
  defaultOpen = false,
  soloLectura = false,
  // Permiso "Agregar Contenido de PAD" (tabla_cotizaciones.formulario_contenido_pad).
  puedeAgregarContenidoPad = true,
  // Códigos duplicados del ingreso normal en el bloque (ver Cargastab): Set
  // de referencias normalizadas que se marcan en rojo; `hayReferenciaNormal`
  // y `onCodigoDuplicado` avisan si al editar una fila se repite el código.
  referenciasDuplicadas,
  hayReferenciaNormal,
  onCodigoDuplicado,
  // "Solicitar actualización de precio" (Maestro Códigos → Solicitud de precios a TI):
  // solo agrega la referencia a esa lista; no cambia la fila, así que no se
  // bloquea con la gestión ya imputada.
  onSolicitarPrecio,
  // Referencias sin clase (vacía, P o N/A): `onSinClase(codigo)` avisa al
  // ingresarlas y `onElegirClase(item, clase)` la completa (ícono en Acciones).
  onSinClase,
  onElegirClase,
  // Solo lectura de verdad (Reporte Info): sin acciones ni edición, el estado
  // de carga como etiqueta, el contenido de cada PAD plegable y la tabla con
  // encabezado fijo y scroll interno. No carga el catálogo de códigos.
  modoLectura = false
}) => {
  const COLUMNAS = modoLectura ? COLUMNAS_LECTURA : COLUMNAS_ITEMS;
  const [abierto, setAbierto] = useState(defaultOpen);
  // Modo lectura: PAD principales con su contenido desplegado.
  const [padsAbiertos, setPadsAbiertos] = useState(() => new Set());
  const alternarPad = (id) => setPadsAbiertos(prev => {
    const s = new Set(prev);
    if (s.has(id)) s.delete(id); else s.add(id);
    return s;
  });
  const [anchos, setAnchos] = useState(anchosItemsPorDefecto);
  // Ancho disponible del contenedor de la tabla (para repartir el espacio
  // sobrante; sin ResizeObserver, p. ej. en pruebas, no se reparte).
  const contenedorTablaRef = useRef(null);
  const [anchoDisponible, setAnchoDisponible] = useState(0);
  useEffect(() => {
    const el = contenedorTablaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(([entrada]) => setAnchoDisponible(Math.floor(entrada.contentRect.width)));
    observador.observe(el);
    return () => observador.disconnect();
  }, [abierto]); // la tabla solo existe con la cotización desplegada
  const anchoBase = COLUMNAS.reduce((suma, col) => suma + (anchos[col.key] ?? col.ancho), 0);
  const anchosVisibles = anchosConExtra(anchos, anchoDisponible - anchoBase - 2);
  const anchoTotalTabla = COLUMNAS.reduce((suma, col) => suma + (anchosVisibles[col.key] ?? col.ancho), 0);
  // Al redimensionar a mano se parte de lo que se ve (con el reparto
  // incluido), así la columna sigue al mouse 1:1.
  const handleResize = useCallback((colKey, nuevoAncho) => {
    setAnchos(prev => {
      const suma = COLUMNAS.reduce((t, col) => t + (prev[col.key] ?? col.ancho), 0);
      const base = anchosConExtra(prev, anchoDisponible - suma - 2);
      return base[colKey] === nuevoAncho ? base : { ...base, [colKey]: nuevoAncho };
    });
  }, [anchoDisponible, COLUMNAS]);
  const [editandoId, setEditandoId] = useState(null);
  const [borrador, setBorrador] = useState(BORRADOR_VACIO);
  const [edicionEsPad, setEdicionEsPad] = useState(false);
  const [edicionEsContenidoPad, setEdicionEsContenidoPad] = useState(false);
  const [edicionEsLoteAdicional, setEdicionEsLoteAdicional] = useState(false);
  // Línea de fibra: solo se edita el precio (para cambiar la fibra, se borra
  // la línea y se agrega otra; el uso anterior queda anulado).
  const [edicionEsFibra, setEdicionEsFibra] = useState(false);
  const [avisoEdicion, setAvisoEdicion] = useState('');

  const [agregandoContenidoDePadId, setAgregandoContenidoDePadId] = useState(null);
  const [filasNuevoContenido, setFilasNuevoContenido] = useState([]);

  const {
    sugerencias, buscando, mostrarSug, setMostrarSug, containerRef, portalRef, skipNext
  } = useAutocompleteReferencia(editandoId ? borrador.referencia : '', !modoLectura, bloqueEmpresa);

  const items = cotizacion.items || [];

  const idMostrado = gestionId || 'P';
  const fechaMostrada = formatearFechaTabla(bloqueFecha);

  // Un ítem puede ser "hijo" de otro por dos vías: contenido de un PAD
  // (padPadreId) o lote adicional de una referencia normal (lotePadreId).
  // Ambas se agrupan igual bajo su principal para el orden visual de la tabla.
  const obtenerPadreId = (it) => it.padPadreId || it.lotePadreId || null;

  const itemsOrdenados = useMemo(() => {
    const principales = items.filter(it => !obtenerPadreId(it));
    const hijosPorPadre = {};
    items.forEach(it => {
      const padreId = obtenerPadreId(it);
      if (padreId) {
        (hijosPorPadre[padreId] ||= []).push(it);
      }
    });
    const resultado = [];
    principales.forEach(p => {
      resultado.push(p);
      (hijosPorPadre[p.id] || []).forEach(c => resultado.push(c));
    });
    Object.keys(hijosPorPadre).forEach(padreId => {
      if (!principales.some(p => p.id === padreId)) {
        resultado.push(...hijosPorPadre[padreId]);
      }
    });
    return resultado;
  }, [items]);

  // Modo lectura: el contenido de un PAD solo se ve con su PAD desplegado.
  const filaVisible = (it) => !(modoLectura && it.padPadreId && !padsAbiertos.has(it.padPadreId));
  // N° de cada fila según la posición en que se ve (1, 2, 3… sin saltos).
  const numeroFila = new Map(itemsOrdenados.filter(filaVisible).map((it, i) => [it.id, i + 1]));
  // Columnas antes de "Total Ítem" (la fila de la suma se alinea con ella).
  const columnasAntesDelTotal = COLUMNAS.findIndex(col => col.key === 'totalItem');

  const totalItems = items.reduce((acc, it) => acc + (Number(it.totalItem) || 0), 0);
  const tieneTotalIngresado = Number(cotizacion.totalCotizacion || 0) > 0;
  const diferencia = Number(cotizacion.totalCotizacion || 0) - totalItems;
  const totalCoincide = !tieneTotalIngresado || Math.abs(diferencia) < 1;
  const hayItemsSinCodigo = items.some(it => it.sinCodigo);
  const hayEmpresaNoCoincide = items.some(it => calcularEmpresaNoCoincide(it, bloqueEmpresa));
  const hayItemsSinRecargo = items.some(it => !it.sinCodigo && !it.padPadreId && !it.recargoEncontrado);

  const iniciarEdicion = (it) => {
    setEditandoId(it.id);
    setEdicionEsPad(!!it.esPad);
    setEdicionEsContenidoPad(!!it.padPadreId);
    setEdicionEsLoteAdicional(!!it.lotePadreId);
    setEdicionEsFibra(!!it.fibra);
    setAvisoEdicion('');
    setBorrador({
      referencia: it.referencia || '',
      codigo: it.codigo || '',
      precio: it.precio ?? '',
      empresaVinculada: it.empresaVinculada || '',
      tipoVinculado: it.tipoVinculado || '',
      detalle: it.detalle || '',
      descriptorAuto: it.descriptorAuto || '',
      clase: it.clase || '',
      cantidad: String(it.cantidad ?? ''),
      lote: (it.lote === 'P' || it.lote === 'Sin lote') ? '' : (it.lote || ''),
      vencimiento: it.vencimiento || ''
    });
  };
  const cancelarEdicion = () => {
    setEditandoId(null);
    setBorrador(BORRADOR_VACIO);
    setMostrarSug(false);
    setEdicionEsPad(false);
    setEdicionEsContenidoPad(false);
    setEdicionEsLoteAdicional(false);
    setEdicionEsFibra(false);
    setAvisoEdicion('');
  };

  const handleReferenciaChange = (value) => {
    setBorrador(prev => ({
      ...prev,
      referencia: value,
      codigo: '',
      precio: '',
      empresaVinculada: '',
      tipoVinculado: '',
      detalle: '',
      descriptorAuto: '',
      clase: ''
    }));
  };

  const handleSeleccionarSugerencia = (sug) => {
    skipNext.current = true;
    // Una fibra reutilizable necesita elegir la fibra física: va por el
    // formulario de nueva línea, no cambiando la referencia de otra.
    if (esCodigoFibra(sug)) {
      setAvisoEdicion('Es una fibra reutilizable: agrégala como línea nueva para elegir la fibra usada.');
      setMostrarSug(false);
      return;
    }
    setAvisoEdicion('');
    onSinClase?.(sug);
    const forzarSinCosto = edicionEsContenidoPad || edicionEsLoteAdicional;
    setBorrador(prev => ({
      ...prev,
      referencia: sug.referencia || prev.referencia,
      codigo: forzarSinCosto ? CODIGO_SIN_OC : (sug.codigo || ''),
      precio: forzarSinCosto ? 0 : (sug.precioNeto ?? 0),
      empresaVinculada: sug.empresa || '',
      tipoVinculado: sug.tipo || '',
      detalle: sug.descriptorEmpresa || sug.descriptorAuto || '',
      descriptorAuto: sug.descriptorAuto || '',
      clase: sug.clase || ''
    }));
    setMostrarSug(false);
  };

  const guardarEdicion = () => {
    const cantidadNum = Number(borrador.cantidad);
    if (!borrador.referencia.trim() || !borrador.cantidad || isNaN(cantidadNum) || cantidadNum <= 0) return;

    if (!edicionEsContenidoPad && !edicionEsLoteAdicional) {
      const precioValido = Number(borrador.precio);
      if (borrador.precio === '' || isNaN(precioValido) || precioValido <= 0) return;
    }

    if (edicionEsContenidoPad) {
      onEditarItem(editandoId, {
        referencia: borrador.referencia.trim(),
        codigo: CODIGO_SIN_OC,
        precio: 0,
        empresaVinculada: borrador.empresaVinculada || '',
        tipoVinculado: borrador.tipoVinculado || 'P',
        detalle: borrador.detalle || 'P',
        descriptorAuto: borrador.descriptorAuto || 'P',
        clase: borrador.clase || 'P',
        cantidad: cantidadNum,
        lote: normalizarLote(borrador.lote) || 'P',
        vencimiento: borrador.vencimiento || '',
        sinCodigo: false,
        vecesCosto: 1,
        recargoEncontrado: true,
        venta: 0,
        totalItem: 0,
        estadoCarga: 'PAD'
      });
      cancelarEdicion();
      return;
    }

    if (edicionEsLoteAdicional) {
      onEditarItem(editandoId, {
        referencia: borrador.referencia.trim(),
        codigo: CODIGO_SIN_OC,
        precio: 0,
        empresaVinculada: borrador.empresaVinculada || '',
        tipoVinculado: borrador.tipoVinculado || 'P',
        detalle: borrador.detalle || 'P',
        descriptorAuto: borrador.descriptorAuto || 'P',
        clase: borrador.clase || 'P',
        cantidad: cantidadNum,
        lote: normalizarLote(borrador.lote) || 'Sin lote',
        vencimiento: borrador.vencimiento || 'Sin fecha',
        sinCodigo: false,
        vecesCosto: 1,
        recargoEncontrado: true,
        venta: 0,
        totalItem: 0
      });
      cancelarEdicion();
      return;
    }

    const { vecesCosto, recargoEncontrado, venta, totalItem } = calcularCamposFinancieros(
      borrador.precio, cantidadNum, recargosActivos
    );

    // Solo si cambió el código: editar otro campo de una fila ya duplicada no vuelve a avisar.
    const original = items.find(it => it.id === editandoId);
    const cambioReferencia = normalizarReferencia(original?.referencia) !== normalizarReferencia(borrador.referencia);
    if (cambioReferencia && hayReferenciaNormal?.(borrador.referencia, editandoId)) onCodigoDuplicado?.(borrador.referencia);

    onEditarItem(editandoId, {
      referencia: borrador.referencia.trim(),
      codigo: borrador.codigo || '',
      precio: Number(borrador.precio) || 0,
      empresaVinculada: borrador.empresaVinculada || '',
      tipoVinculado: borrador.tipoVinculado || 'P',
      detalle: borrador.detalle || 'P',
      descriptorAuto: borrador.descriptorAuto || 'P',
      clase: borrador.clase || 'P',
      cantidad: cantidadNum,
      lote: edicionEsPad ? VALOR_LOTE_VENCIMIENTO_PAD : (normalizarLote(borrador.lote) || 'Sin lote'),
      vencimiento: edicionEsPad ? VALOR_LOTE_VENCIMIENTO_PAD : (borrador.vencimiento || 'Sin fecha'),
      sinCodigo: !borrador.codigo,
      vecesCosto,
      recargoEncontrado,
      venta,
      totalItem
    });
    cancelarEdicion();
  };

  const abrirFormularioContenido = (padPadreId) => {
    if (!puedeAgregarContenidoPad) return;
    setAgregandoContenidoDePadId(padPadreId);
    setFilasNuevoContenido([crearFilaContenidoPadVacia()]);
  };

  const cerrarFormularioContenido = () => {
    setAgregandoContenidoDePadId(null);
    setFilasNuevoContenido([]);
  };

  const guardarNuevoContenido = (itPadre) => {
    if (!periodoAbierto || !puedeAgregarContenidoPad) return;
    const filasValidas = filasNuevoContenido.filter(f => f.referencia.trim() && Number(f.cantidad) > 0);
    if (filasValidas.length === 0) return;

    filasValidas.forEach(fila => {
      onAgregarItem(construirItemContenidoPadDesdeFila(fila, itPadre.id, {
        numCotizacion: cotizacion.numCotizacion,
        totalCotizacion: cotizacion.totalCotizacion,
        periodoAnio: periodoAbierto.anio,
        periodoMes: periodoAbierto.mes
      }));
    });

    cerrarFormularioContenido();
  };

  // Ítems PAD (principal o contenido) quedan fuera de la carga masiva: no
  // exponen un <select> real de Estado Carga (ver render más abajo), su
  // estado se maneja con la lógica propia del flujo PAD. Los que ya están
  // en CARGADO tampoco se tocan (no hay nada que cambiar).
  const itemsElegiblesCargaMasiva = items.filter(it =>
    !it.esPad && !it.padPadreId && !it.sinCodigo && (it.estadoCarga || 'PENDIENTE') !== 'CARGADO' && it.estadoCarga !== ESTADO_SIN_CARGO
  );

  // Cambiar Estado Carga: entrar o salir de SIN CARGO también cambia
  // código, precio y totales (camposCambioEstadoCarga); el resto solo el estado.
  const cambiarEstadoCarga = (it, nuevoEstado) => {
    const campos = camposCambioEstadoCarga(it, nuevoEstado, recargosActivos);
    if (Object.keys(campos).length === 1) onActualizarEstadoItem(it.id, nuevoEstado);
    else onEditarItem(it.id, campos);
  };
  const cantidadElegibles = itemsElegiblesCargaMasiva.length;

  const [mostrarConfirmCargaMasiva, setMostrarConfirmCargaMasiva] = useState(false);

  const marcarTodosComoCargado = () => {
    if (cantidadElegibles === 0) return;
    setMostrarConfirmCargaMasiva(true);
  };

  const confirmarCargaMasiva = () => {
    itemsElegiblesCargaMasiva.forEach(it => onActualizarEstadoItem(it.id, 'CARGADO'));
    setMostrarConfirmCargaMasiva(false);
  };

  return (
    <div className="bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700/80 rounded-lg shadow-xs overflow-hidden">
      <div className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 bg-slate-50/80 dark:bg-gray-800/80">
        <button
          type="button"
          onClick={() => setAbierto(o => !o)}
          className="flex items-center gap-2 flex-grow text-left"
        >
          {abierto ? <ChevronUp size={13} className="text-slate-400" /> : <ChevronDown size={13} className="text-slate-400" />}
          <FileText size={13} className="text-[#2383C2]" />
          <span className="text-etiqueta text-tinta-principal">{cotizacion.numCotizacion}</span>
          <span className="text-pequeno text-tinta-atenuada">({items.length} ítem{items.length !== 1 ? 's' : ''})</span>
        </button>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {hayItemsSinCodigo && (
            <span className="flex items-center gap-1 text-pequeno text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-1.5 py-0.5 rounded">
              <AlertCircle size={10} /> Sin código
            </span>
          )}
          {hayEmpresaNoCoincide && (
            <span className="flex items-center gap-1 text-pequeno text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded">
              <AlertTriangle size={10} /> Empresa no coincide
            </span>
          )}
          {hayItemsSinRecargo && (
            <span className="flex items-center gap-1 text-pequeno text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 px-1.5 py-0.5 rounded">
              <AlertTriangle size={10} /> Sin rango de recargo
            </span>
          )}
          {items.length > 0 && tieneTotalIngresado && !totalCoincide && (
            <span className="flex items-center gap-1 text-pequeno text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 px-1.5 py-0.5 rounded">
              <AlertCircle size={10} /> Total no coincide
            </span>
          )}
          <span className="text-pequeno text-emerald-700 dark:text-emerald-400">
            {tieneTotalIngresado ? `$${formatearPesos(cotizacion.totalCotizacion)}` : 'Sin total'}
          </span>
          {!modoLectura && <button
            type="button"
            onClick={() => onEliminarCotizacion(cotizacion.id)}
            disabled={soloLectura}
            title={soloLectura ? 'Bloqueado: ya imputado' : 'Eliminar cotización completa'}
            className="text-red-500 hover:text-red-700 transition p-1 md:p-0.5 rounded hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <Trash2 size={12} />
          </button>}
        </div>
      </div>

      {abierto && (
        <div className="p-3 space-y-2.5 border-t border-slate-100 dark:border-gray-700/60">
          {items.length > 0 && tieneTotalIngresado && !totalCoincide && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded text-pequeno text-orange-700 dark:text-orange-400">
              <AlertCircle size={12} className="shrink-0" />
              <span>
                La suma de los ítems (${formatearPesos(totalItems)}) no coincide con el Total de la Cotización
                (${formatearPesos(cotizacion.totalCotizacion || 0)}). Diferencia: ${formatearPesos(Math.abs(diferencia))}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {items.length > 0 && tieneTotalIngresado && totalCoincide ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded text-pequeno text-emerald-700 dark:text-emerald-400 w-fit">
                <CheckCircle2 size={11} /> Total cuadrado
              </div>
            ) : <span />}

            {!modoLectura && <button
              type="button"
              onClick={marcarTodosComoCargado}
              disabled={itemsElegiblesCargaMasiva.length === 0 || soloLectura}
              title={soloLectura ? 'Bloqueado: ya imputado' : 'Marca como CARGADO todos los ítems de esta cotización (los ítems PAD no se modifican)'}
              className="flex items-center gap-1 h-9 md:h-6 px-2 text-pequeno text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCircle2 size={11} /> Marcar todos como Cargado
            </button>}
          </div>

          <div ref={contenedorTablaRef} className={`overflow-auto rounded border border-slate-200 dark:border-gray-700 ${modoLectura ? 'max-h-[55vh]' : ''}`}>
            <div className="flex justify-end px-1 py-0.5 bg-slate-50 dark:bg-gray-900/60 border-b border-slate-200 dark:border-gray-700">
              <button
                type="button"
                onClick={() => setAnchos(anchosItemsPorDefecto())}
                title="Restablecer ancho de columnas"
                className="flex items-center gap-1 text-pequeno text-tinta-atenuada hover:text-[#2383C2] transition px-1.5 py-0.5 rounded hover:bg-white dark:hover:bg-gray-800"
              >
                <RotateCcw size={10} /> Restablecer columnas
              </button>
            </div>
            <table
              className="text-left text-pequeno border-collapse [&_td:not([colspan])]:whitespace-nowrap [&_td:not([colspan])]:overflow-hidden [&_td:not([colspan])]:text-ellipsis [&_th]:overflow-hidden"
              style={{ tableLayout: 'fixed', width: anchoTotalTabla, minWidth: anchoTotalTabla }}
            >
              <colgroup>
                {COLUMNAS.map(col => (
                  <col key={col.key} style={{ width: anchosVisibles[col.key] }} />
                ))}
              </colgroup>
              <thead className={`bg-slate-50 dark:bg-gray-900 ${modoLectura ? 'sticky top-0 z-[1]' : ''}`}>
                <tr className="text-tinta-secundaria uppercase text-pequeno">
                  {COLUMNAS.map((col, idx) => (
                    <th
                      key={col.key}
                      title={col.label}
                      className={`relative ${col.px || 'px-2.5'} py-1.5 border-b border-slate-200 dark:border-gray-700 ${idx < COLUMNAS.length - 1 ? 'border-r' : ''} ${col.align === 'center' ? 'text-center' : ''}`}
                    >
                      <span className="block truncate">{col.label}</span>
                      <ManijaRedimension colKey={col.key} anchoActual={anchosVisibles[col.key]} anchoMin={col.min} onResize={handleResize} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {itemsOrdenados.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNAS.length} className="px-3 py-4 text-center text-tinta-atenuada">
                      Sin ítems en esta cotización
                    </td>
                  </tr>
                ) : (
                  itemsOrdenados.map(it => {
                    const empresaNoCoincide = calcularEmpresaNoCoincide(it, bloqueEmpresa);
                    const estilo = getEstadoCargaStyle(it.estadoCarga);
                    const enEdicion = editandoId === it.id;
                    const esPrincipalPad = !!it.esPad;
                    const esContenidoPad = !!it.padPadreId;
                    const esLoteAdicional = !!it.lotePadreId;
                    const esSateliteSinCosto = esContenidoPad || esLoteAdicional;
                    const esDuplicado = !modoLectura && esIngresoNormal(it) && !!referenciasDuplicadas?.has(normalizarReferencia(it.referencia));
                    const sinContenidoAun = esPrincipalPad && !tieneContenidoPad(items, it.id);
                    const mostrandoFormularioContenido = agregandoContenidoDePadId === it.id;
                    if (!filaVisible(it)) return null;
                    const celdaNumero = (
                      <td className="px-1 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-center text-tinta-atenuada text-numero-tabla">
                        {numeroFila.get(it.id)}
                      </td>
                    );
                    const cantidadContenidoPad = esPrincipalPad ? items.filter(x => x.padPadreId === it.id).length : 0;

                    // Preview en vivo de recargo/venta/total mientras se edita el precio
                    // (mismo cálculo que se usa al guardar, ver guardarEdicion).
                    const financierosPreview = (enEdicion && !edicionEsContenidoPad && !edicionEsLoteAdicional)
                      ? calcularCamposFinancieros(borrador.precio, borrador.cantidad, recargosActivos)
                      : null;

                    if (enEdicion) {
                      return (
                        <tr key={it.id} className={`bg-blue-50/60 dark:bg-blue-950/20 ${esContenidoPad ? 'border-l-2 border-fuchsia-400 dark:border-fuchsia-700' : esLoteAdicional ? 'border-l-2 border-sky-400 dark:border-sky-700' : ''}`}>
                          {celdaNumero}
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno text-tinta-secundaria">
                            {idMostrado}
                          </td>
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno text-tinta-secundaria">
                            {fechaMostrada}
                          </td>
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno">
                            {edicionEsContenidoPad ? (
                              <span className="text-fuchsia-600 dark:text-fuchsia-400 italic">{CODIGO_SIN_OC}</span>
                            ) : edicionEsLoteAdicional ? (
                              <span className="text-sky-600 dark:text-sky-400 italic">{CODIGO_SIN_OC}</span>
                            ) : (
                              borrador.codigo || <span className="text-red-500 text-etiqueta">S/C</span>
                            )}
                          </td>

                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-center">
                            <input
                              type="number"
                              {...SIN_CAMBIO_ACCIDENTAL}
                              value={borrador.cantidad}
                              disabled={edicionEsFibra}
                              onChange={e => setBorrador(prev => ({ ...prev, cantidad: e.target.value }))}
                              className={`${CLASE_SIN_FLECHAS} w-full min-w-0 h-9 md:h-6.5 px-1 text-pequeno border border-blue-300 dark:border-blue-700 rounded bg-white dark:bg-gray-900 text-tinta-principal outline-none text-center`}
                            />
                          </td>

                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno text-emerald-700 dark:text-emerald-400">
                            {financierosPreview ? `$${formatearPesos(financierosPreview.venta)}` : <span className="text-tinta-atenuada">—</span>}
                          </td>

                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 relative" ref={containerRef}>
                            <div className="flex items-center gap-1">
                              {esContenidoPad && <span className="text-fuchsia-400 dark:text-fuchsia-600 text-pequeno">↳</span>}
                              {esLoteAdicional && <span className="text-sky-400 dark:text-sky-600 text-pequeno">↳</span>}
                              <input
                                type="text"
                                value={borrador.referencia}
                                readOnly={edicionEsFibra}
                                title={edicionEsFibra ? 'Línea de fibra: para cambiarla, elimínala y agrega otra' : undefined}
                                onChange={e => handleReferenciaChange(e.target.value)}
                                onFocus={() => sugerencias.length > 0 && setMostrarSug(true)}
                                autoComplete="off"
                                autoFocus
                                className="w-full h-9 md:h-6.5 px-1.5 text-pequeno border border-blue-300 dark:border-blue-700 rounded bg-white dark:bg-gray-900 text-tinta-principal outline-none"
                              />
                            </div>
                            {mostrarSug && (
                              <DropdownReferenciaPortal anchorRef={containerRef} portalRef={portalRef}>
                                <div className="w-56 max-h-48 overflow-y-auto bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700 rounded shadow-lg">
                                  {buscando ? (
                                    <div className="px-2.5 py-2 text-pequeno text-tinta-atenuada flex items-center gap-1.5">
                                      <Loader2 size={11} className="animate-spin" /> Buscando...
                                    </div>
                                  ) : sugerencias.length === 0 ? (
                                    <div className="px-2.5 py-2 text-pequeno text-tinta-atenuada">Sin coincidencias</div>
                                  ) : (
                                    sugerencias.map(sug => (
                                      <button
                                        key={sug.id}
                                        type="button"
                                        onClick={() => handleSeleccionarSugerencia(sug)}
                                        className="w-full text-left px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-gray-700/60 border-b border-slate-100 dark:border-gray-700/50 last:border-b-0"
                                      >
                                        <div className="text-pequeno text-tinta-principal truncate">{sug.referencia}</div>
                                        <div className="text-pequeno text-tinta-atenuada flex items-center gap-1.5">
                                          <span className="text-numero-tabla text-emerald-600 dark:text-emerald-400">{sug.codigo || 'S/C'}</span>
                                          <span>·</span>
                                          <span className="truncate">{sug.empresa}</span>
                                        </div>
                                      </button>
                                    ))
                                  )}
                                </div>
                              </DropdownReferenciaPortal>
                            )}
                            {avisoEdicion && (
                              <span className="block text-pequeno text-amber-600 dark:text-amber-400 mt-0.5">{avisoEdicion}</span>
                            )}
                          </td>

                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno text-tinta-secundaria" title={borrador.descriptorAuto}>
                            {borrador.descriptorAuto || 'P'}
                          </td>
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno" title={borrador.clase || 'P'}>{borrador.clase || 'P'}</td>
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno" title={borrador.tipoVinculado || 'P'}>{borrador.tipoVinculado || 'P'}</td>
                          <td className="px-1 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno">
                            {edicionEsContenidoPad ? (
                              <span className="text-fuchsia-600 dark:text-fuchsia-400 italic">$0</span>
                            ) : edicionEsLoteAdicional ? (
                              <span className="text-sky-600 dark:text-sky-400 italic">$0</span>
                            ) : (
                              <input
                                type="number"
                                {...SIN_CAMBIO_ACCIDENTAL}
                                min="0"
                                value={borrador.precio}
                                onChange={e => setBorrador(prev => ({ ...prev, precio: e.target.value }))}
                                className={`${CLASE_SIN_FLECHAS} w-full min-w-0 h-9 md:h-6.5 px-1 text-pequeno border border-blue-300 dark:border-blue-700 rounded bg-white dark:bg-gray-900 text-tinta-principal outline-none`}
                              />
                            )}
                          </td>
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-center text-pequeno">
                            {financierosPreview ? (
                              financierosPreview.recargoEncontrado ? (
                                <span className="text-etiqueta text-tinta-principal">{financierosPreview.vecesCosto}</span>
                              ) : (
                                <span className="text-purple-600 dark:text-purple-400 text-etiqueta" title="No hay rango configurado para este precio">1*</span>
                              )
                            ) : (
                              <span className="text-tinta-atenuada">—</span>
                            )}
                          </td>

                          <td
                            className="px-1.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-pequeno text-emerald-700 dark:text-emerald-400"
                            title={financierosPreview ? `$${formatearPesos(financierosPreview.totalItem)}` : undefined}
                          >
                            {financierosPreview ? `$${formatearPesos(financierosPreview.totalItem)}` : <span className="text-tinta-atenuada">—</span>}
                          </td>

                          <td className="px-1 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60">
                            {edicionEsPad ? (
                              <input
                                type="text"
                                value={VALOR_LOTE_VENCIMIENTO_PAD}
                                disabled
                                className="w-full min-w-0 h-9 md:h-6.5 px-1 text-pequeno border border-slate-200 dark:border-gray-700 rounded bg-slate-100 dark:bg-gray-800 text-tinta-secundaria outline-none"
                              />
                            ) : (
                              <input
                                type="text"
                                value={borrador.lote}
                                disabled={edicionEsFibra}
                                onChange={e => { const lote = leerLoteDelInput(e); setBorrador(prev => ({ ...prev, lote })); }}
                                className="w-full min-w-0 h-9 md:h-6.5 px-1 text-pequeno border border-blue-300 dark:border-blue-700 rounded bg-white dark:bg-gray-900 text-tinta-principal outline-none"
                              />
                            )}
                          </td>

                          {/* px-0: el input de fecha necesita ~78px para mostrar el año completo */}
                          <td className="px-0 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60">
                            {edicionEsPad ? (
                              <input
                                type="text"
                                value={VALOR_LOTE_VENCIMIENTO_PAD}
                                disabled
                                className="w-full min-w-0 h-9 md:h-6.5 px-1 text-pequeno border border-slate-200 dark:border-gray-700 rounded bg-slate-100 dark:bg-gray-800 text-tinta-secundaria outline-none"
                              />
                            ) : (
                              <input
                                type="date"
                                value={borrador.vencimiento}
                                disabled={edicionEsFibra}
                                onChange={e => setBorrador(prev => ({ ...prev, vencimiento: e.target.value }))}
                                className="w-full min-w-0 h-9 md:h-6.5 px-1 text-pequeno border border-blue-300 dark:border-blue-700 rounded bg-white dark:bg-gray-900 text-tinta-principal outline-none"
                              />
                            )}
                          </td>

                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-center text-pequeno">
                            {edicionEsContenidoPad ? (
                              <span className="text-etiqueta text-fuchsia-600 dark:text-fuchsia-400">PAD</span>
                            ) : (
                              <span className="text-tinta-atenuada">—</span>
                            )}
                          </td>

                          <td className="px-2 py-1.5 border-b border-slate-100 dark:border-gray-700/60 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={guardarEdicion}
                                title="Guardar cambios"
                                className="text-emerald-600 hover:text-emerald-800 transition p-1 md:p-0.5 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={cancelarEdicion}
                                title="Cancelar edición"
                                className="text-tinta-atenuada hover:text-tinta-secundaria transition p-1 md:p-0.5 rounded hover:bg-slate-100 dark:hover:bg-gray-700"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <React.Fragment key={it.id}>
                        <tr
                          data-duplicado={esDuplicado || undefined}
                          className={`border-l-2 transition ${esDuplicado
                            ? 'border-red-500 bg-red-100/80 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/50'
                            : `border-transparent hover:border-[#2383C2] ${it.sinCodigo
                            ? 'bg-red-50/70 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30'
                            : esContenidoPad
                              ? 'bg-fuchsia-50/30 dark:bg-fuchsia-950/10 hover:bg-fuchsia-50/60 dark:hover:bg-fuchsia-950/20'
                              // Cualquier ítem con <select> real de Estado Carga (normal,
                              // PAD principal o lote adicional) se colorea según su estado.
                              : getEstadoCargaRowStyle(it.estadoCarga)
                            }`}`}
                        >
                          {celdaNumero}
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria">
                            {idMostrado}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria">
                            {fechaMostrada}
                          </td>
                          <td className={`px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 ${esContenidoPad
                            ? 'text-fuchsia-600 dark:text-fuchsia-400 italic'
                            : esLoteAdicional
                              ? 'text-sky-600 dark:text-sky-400 italic'
                              : it.sinCodigo
                                ? 'text-red-600 dark:text-red-400 text-etiqueta'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`} title={codigoParaMostrar(it).sinCargo ? `${codigoParaMostrar(it).codigo} · Sin cargo: no lleva OC` : undefined}>
                            {/* SIN CARGO: el código real del producto (lo guardado sigue siendo "No lleva OC"). */}
                            {codigoParaMostrar(it).codigo || 'S/C'}
                            {codigoParaMostrar(it).sinCargo && (
                              <span className="ml-1 text-pequeno px-1 rounded bg-slate-200 dark:bg-slate-700 text-tinta-secundaria not-italic">Sin cargo, no lleva OC</span>
                            )}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-center text-tinta-secundaria">
                            {it.cantidad}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-principal">
                            ${formatearPesos(it.venta || 0)}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-principal" title={it.referencia}>
                            <span className="flex items-center gap-1">
                              {esContenidoPad && <span className="text-fuchsia-400 dark:text-fuchsia-600 shrink-0">↳</span>}
                              {esLoteAdicional && <span className="text-sky-400 dark:text-sky-600 shrink-0">↳</span>}
                              <span className={`truncate ${esDuplicado ? 'text-red-700 dark:text-red-400 text-etiqueta' : ''}`}>{it.referencia}</span>
                              {esDuplicado && (
                                <span title="Este código está ingresado en otra fila" className="flex items-center gap-0.5 text-pequeno px-1 rounded bg-red-600 text-white shrink-0">
                                  <AlertTriangle size={9} /> DUPLICADO
                                </span>
                              )}
                              {esPrincipalPad && (
                                <span className="flex items-center gap-0.5 text-pequeno px-1 rounded bg-fuchsia-100 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-400 shrink-0">
                                  <Package size={9} /> PAD
                                </span>
                              )}
                              {modoLectura && esPrincipalPad && cantidadContenidoPad > 0 && (
                                <button
                                  type="button"
                                  onClick={() => alternarPad(it.id)}
                                  aria-expanded={padsAbiertos.has(it.id)}
                                  aria-label={`${padsAbiertos.has(it.id) ? 'Ocultar' : 'Ver'} contenido del PAD ${it.referencia}`}
                                  className="flex items-center gap-0.5 text-pequeno text-fuchsia-600 dark:text-fuchsia-400 hover:underline shrink-0"
                                >
                                  {padsAbiertos.has(it.id) ? <ChevronUp size={9} /> : <ChevronDown size={9} />} Contenido ({cantidadContenidoPad})
                                </button>
                              )}
                              {esLoteAdicional && (
                                <span className="flex items-center gap-0.5 text-pequeno px-1 rounded bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 shrink-0">
                                  <Layers size={9} /> LOTE
                                </span>
                              )}
                              {it.fibra && <EtiquetaFibra fibra={it.fibra} referencia={it.referencia} />}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria" title={it.descriptorAuto}>
                            {it.descriptorAuto || 'P'}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria" title={it.clase || 'P'}>
                            {it.clase || 'P'}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria" title={it.tipoVinculado || 'P'}>
                            {it.tipoVinculado || 'P'}
                          </td>
                          <td className={`px-1.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 ${esContenidoPad ? 'text-fuchsia-500 dark:text-fuchsia-400 italic' : esLoteAdicional ? 'text-sky-500 dark:text-sky-400 italic' : 'text-tinta-secundaria'}`} title={`$${formatearPesos(it.precio || 0)}`}>
                            ${formatearPesos(it.precio || 0)}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-center">
                            {esSateliteSinCosto ? (
                              <span className="text-tinta-atenuada">—</span>
                            ) : it.recargoEncontrado ? (
                              <span className="text-etiqueta text-tinta-principal">{it.vecesCosto}</span>
                            ) : (
                              <span className="text-purple-600 dark:text-purple-400 text-etiqueta" title="No hay rango configurado para este precio">1*</span>
                            )}
                          </td>
                          <td className="px-1.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-emerald-700 dark:text-emerald-400 text-etiqueta" title={`$${formatearPesos(it.totalItem || 0)}`}>
                            ${formatearPesos(it.totalItem || 0)}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria" title={it.lote}>
                            {it.lote}
                          </td>
                          <td className="px-2 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60 text-tinta-secundaria">
                            {esPrincipalPad || esContenidoPad ? (it.vencimiento || 'PAD') : formatearFechaTabla(it.vencimiento)}
                          </td>
                          <td className="px-2.5 py-1.5 border-b border-r border-slate-100 dark:border-gray-700/60">
                            {esContenidoPad ? (
                              <span className="inline-flex items-center gap-1 text-pequeno px-1.5 py-0.5 rounded border bg-fuchsia-50 dark:bg-fuchsia-950/30 border-fuchsia-300 dark:border-fuchsia-800 text-fuchsia-700 dark:text-fuchsia-400">
                                PAD
                              </span>
                            ) : it.sinCodigo ? (
                              <span className="flex items-center gap-1 text-pequeno text-red-600 dark:text-red-400">
                                <AlertCircle size={10} /> Sin código
                              </span>
                            ) : modoLectura ? (
                              <span data-estado-carga={it.estadoCarga || 'PENDIENTE'} className={`inline-flex items-center text-pequeno px-1.5 py-0.5 rounded border ${estilo.bg} ${estilo.border} ${estilo.text}`}>
                                {it.estadoCarga || 'PENDIENTE'}
                              </span>
                            ) : (
                              <div className="flex flex-col gap-0.5">
                                <select
                                  value={it.estadoCarga || 'PENDIENTE'}
                                  onChange={(e) => cambiarEstadoCarga(it, e.target.value)}
                                  disabled={soloLectura}
                                  className={`w-full min-w-0 h-9 md:h-6 px-1.5 text-pequeno rounded border outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${estilo.bg} ${estilo.border} ${estilo.text}`}
                                >
                                  {ESTADO_CARGA_OPTIONS.map(op => (
                                    <option key={op} value={op}>{op}</option>
                                  ))}
                                </select>
                                {empresaNoCoincide && (
                                  <span className="flex items-center gap-0.5 text-pequeno text-amber-600 dark:text-amber-400">
                                    <AlertTriangle size={8} /> Empresa distinta
                                  </span>
                                )}
                                {!it.recargoEncontrado && (
                                  <span className="flex items-center gap-0.5 text-pequeno text-purple-600 dark:text-purple-400">
                                    <AlertTriangle size={8} /> Sin recargo
                                  </span>
                                )}
                              </div>
                            )}
                            {sinContenidoAun && (
                              <span className="flex items-center gap-0.5 text-pequeno text-amber-600 dark:text-amber-400 mt-0.5">
                                <AlertTriangle size={8} /> Contenido pendiente
                              </span>
                            )}
                          </td>
                          {!modoLectura && <td className="px-2.5 py-1.5 border-b border-slate-100 dark:border-gray-700/60 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {esPrincipalPad && puedeAgregarContenidoPad && (
                                <button
                                  type="button"
                                  onClick={() => mostrandoFormularioContenido ? cerrarFormularioContenido() : abrirFormularioContenido(it.id)}
                                  disabled={soloLectura}
                                  title={soloLectura ? 'Bloqueado: ya imputado' : sinContenidoAun ? "Agregar contenido del PAD" : "Agregar más contenido a este PAD"}
                                  className="text-fuchsia-600 hover:text-fuchsia-800 transition p-1 md:p-0.5 rounded hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                >
                                  <PackagePlus size={13} />
                                </button>
                              )}
                              {onElegirClase && faltaClase(it.clase) && (
                                <BotonElegirClase
                                  referencia={it.referencia}
                                  deshabilitado={soloLectura}
                                  onElegir={(clase) => onElegirClase(it, clase)}
                                />
                              )}
                              {onSolicitarPrecio && puedeSolicitarPrecioCargas(it) && (
                                <button
                                  type="button"
                                  onClick={() => onSolicitarPrecio(it)}
                                  title="Solicitar actualización de precio"
                                  aria-label="Solicitar actualización de precio"
                                  className="text-amber-600 hover:text-amber-800 transition p-1 md:p-0.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                >
                                  <ListPlus size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => iniciarEdicion(it)}
                                disabled={soloLectura}
                                title={soloLectura ? 'Bloqueado: ya imputado' : 'Editar ítem'}
                                className="text-blue-600 hover:text-blue-800 transition p-1 md:p-0.5 rounded hover:bg-blue-50 dark:hover:bg-blue-950/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEliminarItem(it.id)}
                                disabled={soloLectura}
                                title={soloLectura ? 'Bloqueado: ya imputado' : it.fibra?.usoId ? 'Eliminar ítem (al guardar se anula el uso de la fibra)' : 'Eliminar ítem'}
                                className="text-red-500 hover:text-red-700 transition p-1 md:p-0.5 rounded hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>}
                        </tr>

                        {mostrandoFormularioContenido && !modoLectura && (
                          <tr className="bg-fuchsia-50/40 dark:bg-fuchsia-950/10">
                            <td colSpan={COLUMNAS.length} className="p-2.5 border-b border-fuchsia-200 dark:border-fuchsia-900">
                              {!periodoAbierto ? (
                                <div className="flex items-center gap-2 px-2.5 py-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded text-pequeno text-red-700 dark:text-red-400">
                                  <Lock size={12} className="shrink-0" />
                                  <span>No hay un período abierto para Implantes en Control Mensual. No se puede agregar contenido ahora.</span>
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-pequeno text-fuchsia-700 dark:text-fuchsia-400 uppercase flex items-center gap-1">
                                      <Package size={12} /> Agregar contenido al PAD "{it.referencia}"
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setFilasNuevoContenido(prev => [...prev, crearFilaContenidoPadVacia()])}
                                      className="text-pequeno text-[#2383C2] hover:underline"
                                    >
                                      + Agregar línea
                                    </button>
                                  </div>

                                  {filasNuevoContenido.map((fila, idx) => (
                                    <PadContenidoRow
                                      key={fila.tempId}
                                      fila={fila}
                                      onChange={(nueva) => setFilasNuevoContenido(prev => prev.map((f, i) => i === idx ? nueva : f))}
                                      onRemove={() => setFilasNuevoContenido(prev => prev.filter((_, i) => i !== idx))}
                                      puedeEliminar={filasNuevoContenido.length > 1}
                                      empresa={bloqueEmpresa}
                                      onSinClase={onSinClase}
                                    />
                                  ))}

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => guardarNuevoContenido(it)}
                                      className="h-9 md:h-7 px-3 bg-[#2383C2] hover:bg-[#1d6fa5] text-white rounded text-pequeno transition"
                                    >
                                      Guardar contenido
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cerrarFormularioContenido}
                                      className="h-9 md:h-7 px-3 text-tinta-secundaria hover:text-tinta-principal text-pequeno transition"
                                    >
                                      Cerrar
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              {items.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 dark:bg-gray-900/60 text-etiqueta">
                    <td colSpan={columnasAntesDelTotal} className="px-2.5 py-1.5 border-t border-r border-slate-200 dark:border-gray-700 text-tinta-secundaria text-right">
                      Suma de ítems:
                    </td>
                    {/* Sin recorte: la suma puede ser más ancha que la columna Total Ítem
                        y se extiende sobre la celda vacía de la derecha. */}
                    <td className={`px-1.5 py-1.5 border-t border-r border-slate-200 dark:border-gray-700 !overflow-visible ${totalCoincide ? 'text-emerald-700 dark:text-emerald-400' : 'text-orange-600 dark:text-orange-400'}`}>
                      ${formatearPesos(totalItems)}
                    </td>
                    <td colSpan={COLUMNAS.length - columnasAntesDelTotal - 1} className="border-t border-slate-200 dark:border-gray-700"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      <ModalConfirmarCarga
        abierto={mostrarConfirmCargaMasiva}
        onCerrar={() => setMostrarConfirmCargaMasiva(false)}
        onConfirmar={confirmarCargaMasiva}
        cantidad={cantidadElegibles}
        detalles={[
          { etiqueta: 'Cotización', valor: cotizacion.numCotizacion },
          { etiqueta: 'Empresa', valor: bloqueEmpresa },
          { etiqueta: 'Fecha', valor: fechaMostrada }
        ]}
        notaExclusiones="ítems PAD, sin código y SIN CARGO"
      />
    </div>
  );
};

export default CotizacionCard;