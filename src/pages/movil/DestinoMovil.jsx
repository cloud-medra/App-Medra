import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, PackagePlus } from 'lucide-react';
import { useCatalogo } from '../../hooks/useCatalogo';
import { useModal } from '../../context/ModalContext';
import { resultadoInventarioCaja, planReposicionCaja } from '../../../functions/bodega/nucleo.mjs';
import { DESTINO_VISTA_AREA, DESTINO_VISTA_CAJA } from '../../components/modulos/bodega/cajasBodega/destinos';
import { productosDeCaja } from '../../components/modulos/bodega/cajasBodega/cajas';
import { identificarLectura } from '../../components/modulos/bodega/shared/escaneo/identificarLectura';
import { mensajeError } from '../../components/modulos/bodega/shared/bodegaApi';
import { formatoCantidad } from '../../components/modulos/bodega/shared/catalogosBodega';
import EscanerCamara from './EscanerCamara';
import { Encabezado, Senal, Contador, BOTON_PRIMARIO, BOTON_SECUNDARIO, ETIQUETA } from './comunes';
import { sumarConteo, sinContar } from './movil';

// Inventario y Reponer de un área o una caja desde el celular. Las mismas
// Functions que en el computador (bodegaInventariarArea, bodegaReponerArea y
// las de cajas), con sus validaciones y permisos.
// - Inventario: cada producto escaneado suma 1 a lo contado (o se usan los
//   botones). Hay que contar todos los productos (0 si no hay ninguno).
// - Reponer: propone el faltante (hasta lo que hay en la Bodega General);
//   escanear un producto lo marca. Sale de la Bodega General por FEFO.

const DESTINOS = { area: DESTINO_VISTA_AREA, caja: DESTINO_VISTA_CAJA };

const DestinoMovil = ({ modo: modoInicial, claves, onVolver, puedeReponer }) => {
  const { confirmAction } = useModal();
  const { datos: maestro } = useCatalogo('bodegaProductos');
  const [modo, setModo] = useState(modoInicial);
  const [clave, setClave] = useState(claves[0]);
  const destino = DESTINOS[clave];
  const tx = destino.texto;
  const [lista, setLista] = useState(null);
  const [elegido, setElegido] = useState(null);
  const [conteos, setConteos] = useState({});
  const [cantidades, setCantidades] = useState({});
  const [marcado, setMarcado] = useState(null);
  const [senal, setSenal] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let vigente = true;
    destino.api.leerTodos()
      .then((l) => { if (vigente) setLista(l.filter((x) => x.activa !== false)); })
      .catch((e) => { if (vigente) { setLista([]); setSenal({ tipo: 'error', mensaje: mensajeError(e) }); } });
    return () => { vigente = false; };
  }, [destino]);

  const productos = useMemo(() => productosDeCaja(elegido), [elegido]);
  const disponibles = useMemo(() => Object.fromEntries(maestro.map((p) => [p.id, Number(p.disponible) || 0])), [maestro]);
  const conFaltante = productos.filter((p) => p.faltante > 0);

  const abrir = async (id, nuevoModo = modo) => {
    setOcupado(true);
    setSenal(null);
    setResultado(null);
    try {
      const doc = await destino.api.leerUno(id);
      if (!doc) { setSenal({ tipo: 'error', mensaje: tx('La caja ya no existe.') }); return; }
      setElegido(doc);
      setModo(nuevoModo);
      setConteos({});
      setCantidades(Object.fromEntries(productosDeCaja(doc).filter((p) => p.faltante > 0)
        .map((p) => [p.productoId, String(Math.min(p.faltante, disponibles[p.productoId] ?? p.faltante))])));
    } catch (e) {
      setSenal({ tipo: 'error', mensaje: mensajeError(e) });
    } finally {
      setOcupado(false);
    }
  };

  const onLectura = async (texto) => {
    try {
      const r = await identificarLectura(texto);
      if (!r || r.tipo === 'datosLote') { setSenal({ tipo: 'aviso', mensaje: 'Ese código trae solo lote o vencimiento: escanea el código del producto.' }); return; }
      if (r.tipo === 'sinVincular') { setSenal({ tipo: 'error', mensaje: `El código ${r.lectura.codigo} no está vinculado a ningún producto. Vincúlalo en el Maestro de Bodega (computador).` }); return; }
      const p = elegido.productos?.[r.producto.id];
      if (!p) { setSenal({ tipo: 'error', mensaje: `${r.producto.nombre} no es parte de ${elegido.nombre}.` }); return; }
      setMarcado(r.producto.id);
      if (modo === 'inventario') {
        setConteos((c) => {
          const nuevo = sumarConteo(c, r.producto.id);
          setSenal({ tipo: 'ok', mensaje: `${p.nombre}: ${nuevo[r.producto.id]} contado(s).` });
          return nuevo;
        });
      } else {
        const faltante = productos.find((x) => x.productoId === r.producto.id)?.faltante || 0;
        setSenal(faltante ? { tipo: 'ok', mensaje: `${p.nombre}: faltan ${faltante}; a reponer ${cantidades[r.producto.id] || 0}.` } : { tipo: 'aviso', mensaje: `${p.nombre} está completo: no hay que reponerlo.` });
      }
      document.getElementById(`movil-prod-${r.producto.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (e) {
      setSenal({ tipo: 'error', mensaje: mensajeError(e) });
    }
  };

  const guardarInventario = () => {
    const faltan = sinContar(productos, conteos);
    const { errores } = resultadoInventarioCaja(elegido.productos, conteos);
    if (faltan.length || errores.length) {
      setSenal({ tipo: 'error', mensaje: faltan.length ? `Falta contar ${faltan.length} producto(s): ${faltan.slice(0, 3).map((p) => p.nombre).join(', ')}${faltan.length > 3 ? '…' : ''}. Pon 0 si no hay.` : errores[0] });
      return;
    }
    confirmAction(tx('Guardar inventario de la caja'), `${elegido.nombre}: se registra lo contado como stock actual. ¿Guardar?`, async () => {
      setOcupado(true);
      try {
        const r = await destino.api.inventariar({ [destino.campoId]: elegido.id, conteos: Object.fromEntries(Object.entries(conteos).map(([k, v]) => [k, Number(v)])) });
        const lineas = r?.lineas || resultadoInventarioCaja(elegido.productos, conteos).lineas;
        setResultado({ tipo: 'inventario', lineas });
        setSenal({ tipo: 'ok', mensaje: 'Inventario guardado.' });
      } catch (e) {
        setSenal({ tipo: 'error', mensaje: mensajeError(e) });
      } finally {
        setOcupado(false);
      }
    }, { type: 'primary', confirmText: 'Guardar' });
  };

  const guardarReposicion = () => {
    const envio = Object.fromEntries(Object.entries(cantidades).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));
    const { errores } = planReposicionCaja(elegido.productos, envio, disponibles);
    if (!Object.keys(envio).length) { setSenal({ tipo: 'error', mensaje: 'Indica cuánto repones de al menos un producto.' }); return; }
    if (errores.length) { setSenal({ tipo: 'error', mensaje: tx(errores[0]) }); return; }
    const unidades = Object.values(envio).reduce((n, v) => n + v, 0);
    confirmAction('Reponer desde la Bodega General', `Salen ${formatoCantidad(unidades)} unidad(es) de la Bodega General (vence primero) hacia ${elegido.nombre}. ¿Confirmar?`, async () => {
      setOcupado(true);
      try {
        const r = await destino.api.reponer({ [destino.campoId]: elegido.id, cantidades: envio });
        setResultado({ tipo: 'reposicion', totalRepuesto: r.totalRepuesto ?? unidades, totalPendiente: r.totalPendiente ?? 0 });
        setSenal({ tipo: 'ok', mensaje: 'Reposición registrada.' });
      } catch (e) {
        setSenal({ tipo: 'error', mensaje: mensajeError(e) });
      } finally {
        setOcupado(false);
      }
    }, { type: 'primary', confirmText: 'Reponer' });
  };

  const titulo = modo === 'inventario' ? 'Inventario' : 'Reponer';

  // 1) Elegir área o caja.
  if (!elegido) {
    return (
      <div>
        <Encabezado titulo={titulo} onVolver={onVolver} />
        {claves.length > 1 && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            {claves.map((c) => (
              <button key={c} type="button" onClick={() => { if (c !== clave) { setLista(null); setClave(c); } }} className={`h-10 rounded-lg text-etiqueta border ${c === clave ? 'bg-[#2383C2] text-white border-[#2383C2]' : 'border-gray-300 dark:border-gray-600 text-tinta-principal'}`}>
                {c === 'area' ? 'Áreas' : 'Cajas'}
              </button>
            ))}
          </div>
        )}
        <Senal senal={senal} />
        {!lista && <p className="text-tinta-secundaria">Cargando…</p>}
        {lista && lista.length === 0 && <p className="text-tinta-secundaria italic">{tx('No hay cajas.')}</p>}
        <div className="flex flex-col gap-2 mt-2">
          {(lista || []).map((x) => (
            <button key={x.id} type="button" disabled={ocupado} onClick={() => abrir(x.id)} className="text-left p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-2 disabled:opacity-50">
              <span>
                <span className="block text-subtitulo text-tinta-principal">{x.nombre}</span>
                <span className="block text-secundario text-tinta-secundaria">{x.totalFaltante ? `Faltan ${formatoCantidad(x.totalFaltante)} unidad(es)` : 'Completa'}</span>
              </span>
              <span className={`text-numero-tabla ${(x.completitud ?? 0) >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>{(x.completitud ?? 0).toLocaleString('es-CL')} %</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 3) Resultado.
  if (resultado) {
    const faltantes = resultado.tipo === 'inventario' ? (resultado.lineas || []).filter((l) => l.faltante > 0) : [];
    return (
      <div className="flex flex-col gap-3">
        <Encabezado titulo={`${titulo} · ${elegido.nombre}`} onVolver={() => setElegido(null)} />
        <Senal senal={senal} />
        {resultado.tipo === 'inventario' && (
          faltantes.length === 0
            ? <p className="text-tinta-principal">{tx('La caja quedó completa: no falta nada.')}</p>
            : (
              <div className="flex flex-col gap-1">
                <span className={ETIQUETA}>Faltante para dejarla completa</span>
                {faltantes.map((l) => <div key={l.productoId} className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-700"><span>{l.nombre}</span><span className="text-numero-tabla text-red-600">{formatoCantidad(l.faltante)}</span></div>)}
              </div>
            )
        )}
        {resultado.tipo === 'reposicion' && (
          <p className="text-tinta-principal">Repuesto: <span className="text-numero-tabla">{formatoCantidad(resultado.totalRepuesto)}</span>{resultado.totalPendiente > 0 ? <> · Quedó pendiente: <span className="text-numero-tabla text-red-600">{formatoCantidad(resultado.totalPendiente)}</span></> : ' · Quedó completa.'}</p>
        )}
        {resultado.tipo === 'inventario' && faltantes.length > 0 && puedeReponer(clave) && (
          <button type="button" className={BOTON_PRIMARIO} disabled={ocupado} onClick={() => abrir(elegido.id, 'reponer')}><PackagePlus size={18} /> Reponer ahora</button>
        )}
        <button type="button" className={BOTON_SECUNDARIO} onClick={() => { setElegido(null); setResultado(null); }}>Listo</button>
      </div>
    );
  }

  // 2) Contar o reponer.
  const filas = modo === 'inventario' ? productos : conFaltante;
  return (
    <div className="flex flex-col gap-3">
      <Encabezado titulo={`${titulo} · ${elegido.nombre}`} onVolver={() => setElegido(null)} />
      <EscanerCamara onLectura={onLectura} deshabilitado={ocupado} />
      <Senal senal={senal} />
      {modo === 'reponer' && conFaltante.length === 0 && <p className="text-tinta-secundaria italic">{tx('La caja está completa: no hay nada que reponer.')}</p>}
      {modo === 'inventario' && <p className="text-secundario text-tinta-secundaria">Contados {productos.length - sinContar(productos, conteos).length} de {productos.length}. Escanea cada unidad o usa + y −.</p>}
      <div className="flex flex-col">
        {filas.map((p) => (
          <div key={p.productoId} id={`movil-prod-${p.productoId}`} className={`py-2 px-1 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2 ${marcado === p.productoId ? 'bg-sky-50 dark:bg-sky-950/30' : ''}`}>
            <span className="min-w-0">
              <span className="block text-etiqueta text-tinta-principal truncate">{p.nombre}</span>
              <span className="block text-pequeno text-tinta-secundaria">
                {modo === 'inventario'
                  ? `Objetivo ${formatoCantidad(p.stockObjetivo)} · registrado ${formatoCantidad(p.stockActual || 0)}`
                  : `Falta ${formatoCantidad(p.faltante)} · en bodega ${formatoCantidad(disponibles[p.productoId] ?? 0)}`}
              </span>
            </span>
            {modo === 'inventario'
              ? <Contador valor={conteos[p.productoId] ?? ''} onCambio={(v) => setConteos((c) => ({ ...c, [p.productoId]: v }))} deshabilitado={ocupado} />
              : <Contador valor={cantidades[p.productoId] ?? ''} onCambio={(v) => setCantidades((c) => ({ ...c, [p.productoId]: v }))} deshabilitado={ocupado} max={p.faltante} />}
          </div>
        ))}
      </div>
      {modo === 'inventario' && (
        <button type="button" className={BOTON_PRIMARIO} disabled={ocupado || !productos.length} onClick={guardarInventario}><ClipboardCheck size={18} /> Guardar inventario</button>
      )}
      {modo === 'reponer' && conFaltante.length > 0 && (
        <button type="button" className={BOTON_PRIMARIO} disabled={ocupado} onClick={guardarReposicion}><PackagePlus size={18} /> Reponer</button>
      )}
    </div>
  );
};

export default DestinoMovil;
