import { useEffect, useMemo, useState } from 'react';
import { X, Undo2 } from 'lucide-react';
import { planCorreccionCaja, claveLoteReposicion, pendienteDevolverLote } from '../../../../../functions/bodega/nucleo.mjs';
import { mensajeError } from '../shared/bodegaApi';
import { useDestino } from './destinos';
import { formatoCantidad } from '../shared/catalogosBodega';
import { fechaHora } from '../shared/transito/transitos';
import { BotonRestablecerAnchos } from '../../../ui/BotonRestablecerAnchos';
import { TablaBodega, FilaBodega, FilaAnchoCompleto } from '../shared/TablaBodega';
import { TD_BODEGA as TD, useAnchosTablaBodega } from '../shared/anchosTablaBodega';
import { useReferenciaDe } from '../shared/referencias';
import { lotesParaCorregir, enviosCorreccion, conteosEfectivos } from './cajas';

const COLUMNAS_CONTEO = [
  { key: 'producto', label: 'Producto', ancho: 260, min: 110 },
  { key: 'referencia', label: 'Referencia', ancho: 115, min: 60 },
  { key: 'objetivo', label: 'Objetivo', alinear: 'text-right', ancho: 75, min: 55 },
  { key: 'registrado', label: 'Contado registrado', alinear: 'text-right', ancho: 125, min: 70 },
  { key: 'corregido', label: 'Contado real', alinear: 'text-right', ancho: 110, min: 80 },
];

const COLUMNAS_LOTES = [
  { key: 'reposicion', label: 'Reposición', ancho: 125, min: 80 },
  { key: 'producto', label: 'Producto', ancho: 220, min: 100 },
  { key: 'lote', label: 'Lote', ancho: 140, min: 60 },
  { key: 'repuesto', label: 'Registrado', alinear: 'text-right', ancho: 85, min: 55 },
  { key: 'real', label: 'Repuesto real', alinear: 'text-right', ancho: 110, min: 80 },
  { key: 'devolver', label: 'Vuelve a bodega', alinear: 'text-right', ancho: 115, min: 70 },
];

const INPUT = 'h-6 px-1.5 border border-gray-300 dark:border-gray-600 rounded text-right text-numero-tabla bg-white dark:bg-gray-900 outline-none focus:border-[#2383C2] w-full max-w-24';

// "Corregir": para cuando el inventario de la caja se registró mal (ej. se
// contó 0 y sí estaban) y ya se repuso según ese error. 1) Se corrige lo
// contado en el último inventario. 2) De las reposiciones posteriores a ese
// inventario se indica, por lote, cuánto se repuso de verdad: el resto
// vuelve a la Bodega General, al mismo lote y con el valor con que salió.
// El stock actual de la caja se ajusta en la diferencia (planCorreccionCaja).
const CorregirCajaModal = ({ caja, onCerrar, onHecho }) => {
  const destino = useDestino();
  const tx = destino.texto;
  const [datos, setDatos] = useState(null); // { inventario, reposiciones }
  const [errorCarga, setErrorCarga] = useState('');
  const [escritos, setEscritos] = useState({}); // contado escrito a mano
  const [editados, setEditados] = useState(() => new Set()); // productos con contado escrito a mano
  const [reales, setReales] = useState({}); // { [repoId]: { [clave]: texto } }
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState(null);
  const conteo = useAnchosTablaBodega(COLUMNAS_CONTEO, `bodega.modal.corregir${destino.clave === 'caja' ? 'Caja' : 'Area'}.conteo`);
  const lotesTabla = useAnchosTablaBodega(COLUMNAS_LOTES, `bodega.modal.corregir${destino.clave === 'caja' ? 'Caja' : 'Area'}.lotes`);
  const referenciaDe = useReferenciaDe();

  // Se lee al abrir: el último inventario y las últimas reposiciones (las
  // anteriores a ese inventario no se pueden corregir).
  useEffect(() => {
    let vigente = true;
    Promise.all([destino.api.historial(caja.id, 'inventarios', 1), destino.api.historial(caja.id, 'reposiciones', 10)])
      .then(([invs, reps]) => {
        if (!vigente) return;
        const inventario = invs[0] && invs[0].id === caja.ultimoInventario?.id ? invs[0] : null;
        const desde = inventario?.fecha?.toMillis?.() ?? null;
        const reposiciones = reps.filter((r) => desde === null || (r.fecha?.toMillis?.() ?? 0) >= desde);
        setDatos({ inventario, reposiciones });
        setReales(Object.fromEntries(reposiciones.map((r) => [r.id, Object.fromEntries(
          (r.lineas || []).flatMap((l) => (l.lotes || []).map((lt) => [claveLoteReposicion(l.productoId, lt.lote, lt.vencimiento), String(pendienteDevolverLote(lt))])),
        )])));
      })
      .catch((e) => { if (vigente) setErrorCarga(mensajeError(e, tx('No se pudo leer el historial de la caja.'))); });
    return () => { vigente = false; };
  }, [caja.id, caja.ultimoInventario?.id, destino, tx]);

  const lotes = useMemo(() => lotesParaCorregir(datos?.reposiciones || []), [datos]);
  // Lo devuelto sube solo el contado real (ya estaba en la caja), salvo que se escriba a mano.
  const conteos = useMemo(() => conteosEfectivos({ inventario: datos?.inventario, escritos, editados, lotes, reales }), [datos, escritos, editados, lotes, reales]);
  const envio = useMemo(() => enviosCorreccion({ inventario: datos?.inventario, conteos, lotes, reales }), [datos, conteos, lotes, reales]);
  const plan = useMemo(() => planCorreccionCaja({
    productos: caja.productos || {}, inventario: datos?.inventario || null,
    conteos: envio.conteos, reposiciones: datos?.reposiciones || [], devoluciones: envio.devoluciones,
  }), [caja.productos, datos, envio]);
  const cambiosStock = useMemo(() => Object.entries(plan.productos)
    .map(([id, p]) => ({ id, nombre: p.nombre, antes: Number(caja.productos?.[id]?.stockActual) || 0, despues: Number(p.stockActual) || 0 }))
    .filter((c) => c.antes !== c.despues), [plan.productos, caja.productos]);
  const sinCambios = !envio.hayCambios;

  const confirmar = async () => {
    if (plan.errores.length) { setError(plan.errores.map(tx).join(' ')); return; }
    setGuardando(true);
    setError('');
    try {
      const r = await destino.api.corregir({ [destino.campoId]: caja.id, inventarioId: datos.inventario?.id || null, conteos: envio.conteos, devoluciones: envio.devoluciones });
      setResultado({ ...r, cambiosStock });
      onHecho();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const cargando = !datos && !errorCarga;
  const nadaQueCorregir = datos && !datos.inventario && !lotes.length;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="Corregir inventario y reposición">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 text-normal">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between">
          <h3 className="text-subtitulo flex items-center gap-1.5"><Undo2 size={15} /> {resultado ? 'Corrección registrada' : 'Corregir inventario y reposición'} · {caja.nombre}</h3>
          <button type="button" onClick={onCerrar} disabled={guardando} aria-label="Cerrar" className="p-1 rounded-full text-tinta-atenuada hover:bg-gray-200 dark:hover:bg-gray-700"><X size={16} /></button>
        </div>
        <div className="p-4 overflow-auto flex flex-col gap-4">
          {resultado ? (
            <div className="flex flex-col gap-2">
              <p>
                {resultado.cambiosConteo.length ? `Conteo corregido en ${resultado.cambiosConteo.length} producto(s). ` : ''}
                {resultado.totalDevuelto ? `Volvieron ${formatoCantidad(resultado.totalDevuelto)} u. a la Bodega General.` : ''}
              </p>
              {resultado.cambiosStock.length > 0 && (
                <ul className="text-tinta-secundaria list-disc pl-5">
                  {resultado.cambiosStock.map((c) => <li key={c.id}>{c.nombre}: {tx('stock de la caja')} {formatoCantidad(c.antes)} → {formatoCantidad(c.despues)}</li>)}
                </ul>
              )}
            </div>
          ) : cargando ? (
            <p className="text-tinta-atenuada italic">Cargando…</p>
          ) : errorCarga ? (
            <p className="text-red-600">{errorCarga}</p>
          ) : nadaQueCorregir ? (
            <p className="text-tinta-secundaria italic">{tx('La caja no tiene inventario ni reposiciones que corregir.')}</p>
          ) : (
            <>
              {datos.inventario && (
                <section className="flex flex-col gap-1">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <h4 className="text-etiqueta uppercase text-tinta-secundaria">1. Último inventario · {fechaHora(datos.inventario.fecha)} · {datos.inventario.usuario?.nombre || ''}</h4>
                      <p className="text-secundario text-tinta-secundaria">Cambia lo contado donde te equivocaste. {tx('Lo que devuelvas abajo se suma solo aquí (ya estaba en la caja); puedes cambiarlo a mano.')}</p>
                    </div>
                    <BotonRestablecerAnchos onClick={conteo.restablecerAnchos} personalizados={conteo.personalizados} />
                  </div>
                  <div className="border border-gray-200 dark:border-gray-700 rounded overflow-auto">
                    <TablaBodega columnas={COLUMNAS_CONTEO} anchos={conteo.anchos} onResize={conteo.handleResize}>
                      {(datos.inventario.lineas || []).map((l) => {
                        const referencia = referenciaDe(l.productoId);
                        const cambiado = conteos[l.productoId] !== undefined && conteos[l.productoId] !== '' && Number(conteos[l.productoId]) !== Number(l.contado);
                        return (
                          <FilaBodega key={l.productoId} columnas={COLUMNAS_CONTEO} className={cambiado ? 'bg-amber-50 dark:bg-amber-900/20' : ''} celdas={{
                            producto: <td className={`${TD} text-etiqueta text-tinta-principal`} title={l.nombre}>{l.nombre}</td>,
                            referencia: <td className={`${TD} text-numero-tabla text-tinta-principal`} title={referencia || l.codigoMaestro}>{referencia || '—'}</td>,
                            objetivo: <td className={`${TD} text-right text-numero-tabla`}>{formatoCantidad(l.objetivo)}</td>,
                            registrado: <td className={`${TD} text-right text-numero-tabla`}>{formatoCantidad(l.contado)}</td>,
                            corregido: (
                              <td className={`${TD} !py-0 text-right`}>
                                <input type="number" min="0" step="1" inputMode="numeric" value={conteos[l.productoId] ?? ''}
                                  onChange={(e) => { const v = e.target.value; setEscritos((c) => ({ ...c, [l.productoId]: v })); setEditados((s) => new Set(s).add(l.productoId)); }}
                                  disabled={guardando} aria-label={`Contado real de ${l.nombre}`} className={INPUT} />
                              </td>
                            ),
                          }} />
                        );
                      })}
                    </TablaBodega>
                  </div>
                </section>
              )}

              <section className="flex flex-col gap-1">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <h4 className="text-etiqueta uppercase text-tinta-secundaria">{datos.inventario ? '2. ' : ''}Reposiciones {datos.inventario ? 'después de ese inventario' : 'recientes'}</h4>
                    <p className="text-secundario text-tinta-secundaria">{tx('Indica por lote cuánto pusiste de verdad en la caja. El resto vuelve a la Bodega General, al mismo lote, y se cuenta como que ya estaba en la caja.')}</p>
                  </div>
                  <BotonRestablecerAnchos onClick={lotesTabla.restablecerAnchos} personalizados={lotesTabla.personalizados} />
                </div>
                <div className="border border-gray-200 dark:border-gray-700 rounded overflow-auto">
                  <TablaBodega columnas={COLUMNAS_LOTES} anchos={lotesTabla.anchos} onResize={lotesTabla.handleResize}>
                    {lotes.length === 0 && <FilaAnchoCompleto columnas={COLUMNAS_LOTES}>No hay reposiciones con lotes que devolver.</FilaAnchoCompleto>}
                    {lotes.map((x) => {
                      const texto = reales[x.reposicionId]?.[x.clave] ?? '';
                      const devolver = x.pendiente - (texto === '' ? x.pendiente : Number(texto) || 0);
                      const lote = `${x.lote || 'S/L'}${x.vencimiento ? ` (${x.vencimiento})` : ''}`;
                      return (
                        <FilaBodega key={`${x.reposicionId}#${x.clave}`} columnas={COLUMNAS_LOTES} className={devolver ? 'bg-amber-50 dark:bg-amber-900/20' : ''} celdas={{
                          reposicion: <td className={`${TD} text-numero-tabla text-tinta-secundaria`}>{fechaHora(x.fecha)}</td>,
                          producto: <td className={`${TD} text-etiqueta text-tinta-principal`} title={x.nombre}>{x.nombre}</td>,
                          lote: <td className={`${TD} text-numero-tabla`} title={lote}>{lote}</td>,
                          repuesto: <td className={`${TD} text-right text-numero-tabla`} title={x.devuelto ? `Ya devuelto antes: ${x.devuelto}` : undefined}>{formatoCantidad(x.pendiente)}</td>,
                          real: (
                            <td className={`${TD} !py-0 text-right`}>
                              <input type="number" min="0" max={x.pendiente} step="1" inputMode="numeric" value={texto}
                                onChange={(e) => setReales((r) => ({ ...r, [x.reposicionId]: { ...r[x.reposicionId], [x.clave]: e.target.value } }))}
                                disabled={guardando} aria-label={`Repuesto real de ${x.nombre} lote ${lote}`} className={INPUT} />
                            </td>
                          ),
                          devolver: <td className={`${TD} text-right ${devolver > 0 ? 'text-etiqueta tabular-nums text-amber-700 dark:text-amber-300' : 'text-numero-tabla text-tinta-atenuada'}`}>{devolver > 0 ? formatoCantidad(devolver) : '—'}</td>,
                        }} />
                      );
                    })}
                  </TablaBodega>
                </div>
              </section>

              {!sinCambios && (
                <section className="rounded border border-gray-200 dark:border-gray-700 p-2">
                  <h4 className="text-etiqueta uppercase text-tinta-secundaria mb-1">Resultado</h4>
                  {cambiosStock.length === 0 ? <p className="text-tinta-secundaria">{tx('El stock de la caja no cambia.')}</p> : (
                    <ul className="list-disc pl-5">
                      {cambiosStock.map((c) => <li key={c.id}>{c.nombre}: {tx('stock de la caja')} {formatoCantidad(c.antes)} → <span className="tabular-nums">{formatoCantidad(c.despues)}</span></li>)}
                    </ul>
                  )}
                  {plan.totalDevuelto > 0 && <p className="mt-1">Vuelven {formatoCantidad(plan.totalDevuelto)} u. a la Bodega General.</p>}
                </section>
              )}
            </>
          )}
          {error && <p className="text-red-600">{error}</p>}
          {!resultado && !error && !sinCambios && plan.errores.length > 0 && <p className="text-amber-700 dark:text-amber-300">{tx(plan.errores[0])}</p>}
        </div>
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex flex-wrap justify-end gap-2">
          {resultado ? (
            <button type="button" onClick={onCerrar} className="h-9 px-3 rounded bg-gray-200 dark:bg-gray-700 text-etiqueta">Cerrar</button>
          ) : (
            <>
              <button type="button" onClick={onCerrar} disabled={guardando} className="h-9 px-3 rounded bg-gray-200 dark:bg-gray-700 text-etiqueta">Cancelar</button>
              <button type="button" onClick={confirmar} disabled={guardando || !datos || sinCambios || plan.errores.length > 0} className="h-9 px-4 rounded bg-[#2383C2] text-white text-etiqueta disabled:opacity-50">{guardando ? 'Guardando…' : 'Confirmar corrección'}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CorregirCajaModal;
