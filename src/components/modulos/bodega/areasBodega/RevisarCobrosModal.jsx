import { useEffect, useMemo, useState } from 'react';
import { X, SearchCheck, AlertTriangle } from 'lucide-react';
import { useCatalogo } from '../../../../hooks/useCatalogo';
import { leerHistorialArea, leerHistorialAreaDesde, mensajeError } from '../shared/bodegaApi';
import { exportarExcel } from '../shared/exportar';
import { formatoCantidad } from '../shared/catalogosBodega';
import { fechaHora } from '../shared/transito/transitos';
import { BotonRestablecerAnchos } from '../../../ui/BotonRestablecerAnchos';
import { TablaBodega, FilaBodega, FilaAnchoCompleto } from '../shared/TablaBodega';
import { TD_BODEGA as TD, useAnchosTablaBodega } from '../shared/anchosTablaBodega';
import { eventosDePartida, cruzarCobros, diaChile, diasEntre, MAX_DIAS_REVISION } from './cobros';
import { leerGestionesImplantes } from './leerCobros';

// "Revisar cobros" de un área: desde la última vez que quedó completa (o el
// evento que se elija) hasta una fecha, compara el consumo contado en sus
// inventarios con lo cobrado en las gestiones de Implantes de esos días, y
// lista las cirugías: las que no cobraron nada de estos productos quedan
// marcadas (ahí suele estar el cobro que no se informó). Lógica en cobros.js.
//
// Lecturas: al abrir, los últimos 30 inventarios y 30 reposiciones del área
// (para elegir la partida). Las gestiones solo al presionar "Revisar": una
// consulta por mes del rango, como mucho MAX_DIAS_REVISION días.

const INPUT = 'h-8 px-2 border border-gray-300 dark:border-gray-600 rounded text-normal outline-none bg-white dark:bg-gray-900 text-tinta-principal focus:border-[#2383C2] disabled:opacity-60';

const COLUMNAS_PRODUCTOS = [
  { key: 'producto', label: 'Producto', ancho: 260, min: 120 },
  { key: 'cruce', label: 'Se busca por', ancho: 150, min: 80 },
  { key: 'consumo', label: 'Consumo (inventarios)', alinear: 'text-right', ancho: 150, min: 80 },
  { key: 'cobrado', label: 'Cobrado (Implantes)', alinear: 'text-right', ancho: 140, min: 80 },
  { key: 'diferencia', label: 'Sin cobrar', alinear: 'text-right', ancho: 100, min: 70 },
];

const COLUMNAS_GESTIONES = [
  { key: 'dia', label: 'Fecha', ancho: 95, min: 80 },
  { key: 'admision', label: 'Admisión', ancho: 110, min: 70 },
  { key: 'paciente', label: 'Paciente', ancho: 220, min: 100 },
  { key: 'medico', label: 'Médico', ancho: 180, min: 80 },
  { key: 'centro', label: 'Centro', ancho: 110, min: 70 },
  { key: 'cobrado', label: 'Cobrado de estos productos', ancho: 260, min: 120 },
];

const hoyChile = () => diaChile(Date.now());
const textoEvento = (e) => `${e.tipo === 'REPOSICION' ? (e.completa ? 'Reposición (quedó completa)' : 'Reposición (quedó con faltante)') : 'Inventario'} · ${fechaHora(e.ms)}${e.usuario ? ` · ${e.usuario}` : ''}`;
const textoCruce = (p) => (p.cruce === 'codigo' ? `Código ${p.codigoClinico}` : p.cruce === 'referencia' ? 'Referencia (sin vínculo)' : 'Sin código ni referencia');

const RevisarCobrosModal = ({ area, onCerrar }) => {
  const { datos: productosBodega } = useCatalogo('bodegaProductos');
  const [historial, setHistorial] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [partidaId, setPartidaId] = useState('');
  const [hasta, setHasta] = useState(hoyChile());
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState(null);
  const [soloSinCobro, setSoloSinCobro] = useState(false);
  const tablaProductos = useAnchosTablaBodega(COLUMNAS_PRODUCTOS, 'bodega.area.cobros.productos');
  const tablaGestiones = useAnchosTablaBodega(COLUMNAS_GESTIONES, 'bodega.area.cobros.gestiones');

  useEffect(() => {
    let vigente = true;
    Promise.all([leerHistorialArea(area.id, 'inventarios', 30), leerHistorialArea(area.id, 'reposiciones', 30)])
      .then(([inventarios, reposiciones]) => {
        if (!vigente) return;
        const r = eventosDePartida(inventarios, reposiciones);
        setHistorial(r);
        setPartidaId(r.sugeridoId || '');
      })
      .catch((e) => { if (vigente) setErrorCarga(mensajeError(e, 'No se pudo leer el historial del área.')); });
    return () => { vigente = false; };
  }, [area.id]);

  const partida = historial?.eventos.find((e) => e.id === partidaId) || null;
  const desde = partida ? diaChile(partida.ms) : null;
  const dias = desde && hasta >= desde ? diasEntre(desde, hasta) : 0;
  const errorRango = !partida ? 'Elige desde cuándo revisar.'
    : hasta < desde ? 'La fecha de término es anterior a la partida.'
      : dias > MAX_DIAS_REVISION ? `El rango tiene ${dias} días: como máximo ${MAX_DIAS_REVISION}. Elige una partida más reciente o un término anterior.`
        : '';
  const nombreProducto = useMemo(() => Object.fromEntries(Object.entries(area.productos || {}).map(([id, p]) => [id, p.nombre])), [area.productos]);

  const revisar = async () => {
    if (errorRango) { setError(errorRango); return; }
    setRevisando(true);
    setError('');
    try {
      const hastaMs = hasta === hoyChile() ? Date.now() : Date.parse(`${hasta}T23:59:59-03:00`);
      const [inventarios, gestiones] = await Promise.all([
        leerHistorialAreaDesde(area.id, 'inventarios', new Date(partida.ms)),
        leerGestionesImplantes(desde, hasta),
      ]);
      const maestro = Object.fromEntries((productosBodega || []).filter((p) => p.id in (area.productos || {})).map((p) => [p.id, p]));
      setResultado(cruzarCobros({ area, maestro, inventarios, gestiones, desdeMs: partida.ms, hastaMs }));
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron leer las gestiones de Implantes. ¿Tienes acceso a Implantes?'));
    } finally {
      setRevisando(false);
    }
  };

  const textoCobros = (g) => Object.entries(g.cobros).map(([id, n]) => `${nombreProducto[id] || id} × ${formatoCantidad(n)}`).join(', ');
  const gestionesVisibles = resultado ? (soloSinCobro ? resultado.gestiones.filter((g) => g.total === 0) : resultado.gestiones) : [];

  const exportar = () => exportarExcel(`cobros_area_${area.nombre}`, [
    {
      nombre: 'Productos',
      encabezado: [['Área', area.nombre], ['Centro de Implantes', area.centroImplantes || 'Todos'], ['Desde', textoEvento(partida)], ['Hasta', hasta]],
      columnas: [
        { titulo: 'Producto', valor: (p) => p.nombre },
        { titulo: 'Se busca por', valor: textoCruce },
        { titulo: 'Consumo (inventarios)', valor: (p) => p.consumo },
        { titulo: 'Cobrado (Implantes)', valor: (p) => p.cobrado },
        { titulo: 'Sin cobrar', valor: (p) => p.diferencia },
      ],
      filas: resultado.productos,
    },
    {
      nombre: 'Gestiones',
      columnas: [
        { titulo: 'Fecha', valor: (g) => g.dia },
        { titulo: 'Admisión', valor: (g) => g.admision },
        { titulo: 'Paciente', valor: (g) => g.paciente },
        { titulo: 'Médico', valor: (g) => g.medico },
        { titulo: 'Centro', valor: (g) => g.centro },
        { titulo: 'Unidades cobradas', valor: (g) => g.total },
        { titulo: 'Detalle', valor: (g) => textoCobros(g) || 'Sin cobro de estos productos' },
      ],
      filas: resultado.gestiones,
    },
  ]);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="Revisar cobros del área">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 text-normal">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between">
          <div>
            <h3 className="text-subtitulo flex items-center gap-1.5"><SearchCheck size={15} /> Revisar cobros · {area.nombre}</h3>
            <p className="text-secundario text-tinta-secundaria">Consumo del área según sus inventarios vs. lo cobrado en las gestiones de Implantes{area.centroImplantes ? ` del centro ${area.centroImplantes}` : ' (todos los centros)'}.</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="p-1 rounded-full text-tinta-atenuada hover:bg-gray-200 dark:hover:bg-gray-700"><X size={16} /></button>
        </div>
        <div className="p-4 flex flex-col gap-3 overflow-auto">
          {errorCarga && <p className="text-red-600">{errorCarga}</p>}
          {!errorCarga && !historial && <p className="text-tinta-secundaria">Leyendo el historial del área…</p>}
          {historial && historial.eventos.length === 0 && <p className="text-tinta-secundaria italic">El área todavía no tiene inventarios ni reposiciones: no hay desde dónde revisar.</p>}
          {historial && historial.eventos.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col min-w-[18rem] flex-1">
                <span className="text-pequeno uppercase text-tinta-secundaria">Desde (última vez que quedó completa, sugerido)</span>
                <select value={partidaId} onChange={(e) => { setPartidaId(e.target.value); setResultado(null); }} disabled={revisando} className={INPUT}>
                  {historial.eventos.map((e) => <option key={e.id} value={e.id}>{textoEvento(e)}{e.id === historial.sugeridoId ? ' — sugerido' : ''}</option>)}
                </select>
              </label>
              <label className="flex flex-col">
                <span className="text-pequeno uppercase text-tinta-secundaria">Hasta</span>
                <input type="date" value={hasta} max={hoyChile()} onChange={(e) => { setHasta(e.target.value); setResultado(null); }} disabled={revisando} className={INPUT} />
              </label>
              <button type="button" onClick={revisar} disabled={revisando || Boolean(errorRango)} className="h-8 px-3 rounded bg-[#2383C2] text-white text-etiqueta disabled:opacity-50">
                {revisando ? 'Revisando…' : `Revisar ${dias ? `${dias} día${dias === 1 ? '' : 's'}` : ''}`}
              </button>
            </div>
          )}
          {historial && historial.eventos.length > 0 && errorRango && <p className="text-amber-700 dark:text-amber-300">{errorRango}</p>}
          {error && <p className="text-red-600">{error}</p>}

          {resultado && (
            <>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-secundario">
                <span>Período: <span className="text-numero-tabla">{resultado.desde} → {resultado.hasta}</span></span>
                <span>Inventarios en el período: <span className="text-numero-tabla">{resultado.inventariosEnPeriodo}</span></span>
                <span>Consumo: <span className="text-numero-tabla">{formatoCantidad(resultado.totales.consumo)}</span></span>
                <span>Cobrado: <span className="text-numero-tabla">{formatoCantidad(resultado.totales.cobrado)}</span></span>
                <span className={resultado.totales.diferencia > 0 ? 'text-red-600 text-etiqueta' : ''}>Sin cobrar: <span className="text-numero-tabla">{formatoCantidad(resultado.totales.diferencia)}</span></span>
              </div>
              {resultado.inventariosEnPeriodo === 0 && (
                <p className="text-amber-700 dark:text-amber-300 flex items-center gap-1"><AlertTriangle size={13} /> No hay inventarios después de la partida: el consumo queda en 0. Haz un inventario del área para saber cuánto se usó.</p>
              )}
              {resultado.totales.productosSinCruce > 0 && (
                <p className="text-amber-700 dark:text-amber-300 flex items-center gap-1"><AlertTriangle size={13} /> {resultado.totales.productosSinCruce} producto(s) sin código ni referencia: no se pueden buscar en Implantes. Vincúlalos a Códigos Maestros en el Maestro de Bodega.</p>
              )}

              <div className="flex items-center justify-between">
                <span className="text-etiqueta text-tinta-principal">Por producto</span>
                <div className="flex items-center gap-2">
                  <BotonRestablecerAnchos onClick={tablaProductos.restablecerAnchos} personalizados={tablaProductos.personalizados} />
                  <button type="button" onClick={exportar} className="h-7 px-2 rounded border border-emerald-600 text-emerald-700 dark:text-emerald-300 text-etiqueta">Excel</button>
                </div>
              </div>
              <div className="overflow-auto border border-gray-200 dark:border-gray-700 rounded">
                <TablaBodega columnas={COLUMNAS_PRODUCTOS} anchos={tablaProductos.anchos} onResize={tablaProductos.handleResize}>
                  {resultado.productos.length === 0 && <FilaAnchoCompleto columnas={COLUMNAS_PRODUCTOS}>El área no tiene productos.</FilaAnchoCompleto>}
                  {resultado.productos.map((p) => (
                    <FilaBodega key={p.productoId} columnas={COLUMNAS_PRODUCTOS} celdas={{
                      producto: <td className={`${TD} text-etiqueta text-tinta-principal`}>{p.nombre}</td>,
                      cruce: <td className={`${TD} ${p.cruce === 'codigo' ? 'text-tinta-secundaria' : 'text-amber-700 dark:text-amber-300'}`}>{textoCruce(p)}</td>,
                      consumo: <td className={`${TD} text-right text-numero-tabla`}>{formatoCantidad(p.consumo)}</td>,
                      cobrado: <td className={`${TD} text-right text-numero-tabla`}>{formatoCantidad(p.cobrado)}</td>,
                      diferencia: <td className={`${TD} text-right text-numero-tabla ${p.diferencia > 0 ? 'text-red-600' : p.diferencia < 0 ? 'text-emerald-600' : 'text-tinta-atenuada'}`}>{formatoCantidad(p.diferencia)}</td>,
                    }} />
                  ))}
                </TablaBodega>
              </div>
              <p className="text-pequeno text-tinta-atenuada">Sin cobrar = consumo − cobrado. Negativo: se cobró más de lo que se usó del área (puede venir de otra entrega).</p>

              <div className="flex items-center justify-between">
                <span className="text-etiqueta text-tinta-principal">Gestiones de Implantes del período ({resultado.totales.gestiones}; sin cobro de estos productos: {resultado.totales.gestionesSinCobro})</span>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-secundario"><input type="checkbox" checked={soloSinCobro} onChange={(e) => setSoloSinCobro(e.target.checked)} /> Solo sin cobro</label>
                  <BotonRestablecerAnchos onClick={tablaGestiones.restablecerAnchos} personalizados={tablaGestiones.personalizados} />
                </div>
              </div>
              <div className="overflow-auto border border-gray-200 dark:border-gray-700 rounded max-h-[40vh]">
                <TablaBodega columnas={COLUMNAS_GESTIONES} anchos={tablaGestiones.anchos} onResize={tablaGestiones.handleResize}>
                  {gestionesVisibles.length === 0 && <FilaAnchoCompleto columnas={COLUMNAS_GESTIONES}>No hay gestiones en el período.</FilaAnchoCompleto>}
                  {gestionesVisibles.map((g) => (
                    <FilaBodega key={g.ruta} columnas={COLUMNAS_GESTIONES} className={g.total === 0 ? 'bg-amber-50/70 dark:bg-amber-950/20' : ''} celdas={{
                      dia: <td className={`${TD} text-numero-tabla`}>{g.dia}</td>,
                      admision: <td className={`${TD} text-numero-tabla`}>{g.admision}</td>,
                      paciente: <td className={TD}>{g.paciente}</td>,
                      medico: <td className={TD}>{g.medico}</td>,
                      centro: <td className={TD}>{g.centro}</td>,
                      cobrado: <td className={`${TD} ${g.total === 0 ? 'text-amber-700 dark:text-amber-300 text-etiqueta' : ''}`} title={textoCobros(g)}>{g.total === 0 ? 'Sin cobro de estos productos' : textoCobros(g)}</td>,
                    }} />
                  ))}
                </TablaBodega>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default RevisarCobrosModal;
