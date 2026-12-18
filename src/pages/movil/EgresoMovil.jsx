import { useMemo, useState } from 'react';
import { Trash2, CheckCircle2, Plus } from 'lucide-react';
import { useModal } from '../../context/ModalContext';
import CentroSelect from '../../components/ui/CentroSelect';
import { lotesFEFO, normalizarLote, MAX_LINEAS_EGRESO, MAX_OBSERVACION } from '../../../functions/bodega/nucleo.mjs';
import { identificarLectura, datosLoteDeLectura, datosLoteEnEspera, combinarDatosLote } from '../../components/modulos/bodega/shared/escaneo/identificarLectura';
import { egresar, leerLotesDeProducto, mensajeError } from '../../components/modulos/bodega/shared/bodegaApi';
import { agregarLineaEgreso, reservadoPorLote } from '../../components/modulos/bodega/egresoBodega/lineasEgreso';
import { formatoCantidad } from '../../components/modulos/bodega/shared/catalogosBodega';
import EscanerCamara from './EscanerCamara';
import { Encabezado, Senal, Contador, CAMPO, BOTON_PRIMARIO, BOTON_SECUNDARIO, ETIQUETA } from './comunes';

// Egreso desde el celular: mismo flujo y Function que Bodega → Egreso
// (bodegaEgresar): centro, escanear, lote (el del código o el que vence
// primero) y cantidad; al confirmar sale todo a tránsito del centro.
// Los kits y los códigos sin vincular se hacen en el computador.

const EgresoMovil = ({ onVolver }) => {
  const { confirmAction } = useModal();
  const [centro, setCentro] = useState(null);
  const [solicitante, setSolicitante] = useState('');
  const [observacion, setObservacion] = useState('');
  const [lotesCache, setLotesCache] = useState({});
  const [espera, setEspera] = useState(null);
  const [seleccion, setSeleccion] = useState(null);
  const [lineas, setLineas] = useState([]);
  const [senal, setSenal] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const reservado = useMemo(() => reservadoPorLote(lineas), [lineas]);
  const lotesDisponibles = (lotes) => lotesFEFO(lotes)
    .map((l) => ({ ...l, restante: (l.disponible || 0) - (reservado[l.id] || 0) }))
    .filter((l) => l.restante > 0);

  const elegirLote = (producto, lotes, datosLote) => {
    const disponibles = lotesDisponibles(lotes);
    if (!disponibles.length) { setSeleccion(null); setSenal({ tipo: 'error', mensaje: `${producto.nombre}: sin stock disponible en la Bodega General.` }); return; }
    let lote = disponibles[0];
    let exacto = false;
    if (datosLote.lote || datosLote.vencimiento) {
      const buscado = disponibles.find((l) => (!datosLote.lote || normalizarLote(l.lote) === normalizarLote(datosLote.lote))
        && (!datosLote.vencimiento || l.vencimiento === datosLote.vencimiento));
      if (buscado) { lote = buscado; exacto = true; } else {
        setSenal({ tipo: 'error', mensaje: `El lote ${datosLote.lote || ''} ${datosLote.vencimiento || ''} no tiene stock disponible. Elige otro lote.` });
      }
    }
    setSeleccion({ producto, loteId: lote.id, cantidad: '1', codigoLote: exacto ? (datosLote.codigoLote || '') : '' });
    if (exacto || !(datosLote.lote || datosLote.vencimiento)) {
      setSenal({ tipo: 'ok', mensaje: `${producto.nombre}: lote ${lote.lote || 'S/L'} ${exacto ? '(el del código)' : '(vence primero)'} · quedan ${lote.restante}.` });
    }
  };

  const onLectura = async (texto) => {
    try {
      const r = await identificarLectura(texto, { conProductoEnCurso: Boolean(seleccion?.producto?.manejaLote) });
      if (!r) return;
      if (r.tipo === 'datosLote') {
        const datos = datosLoteDeLectura(r.lectura);
        if (!seleccion) {
          setEspera(datosLoteEnEspera(r.lectura));
          setSenal({ tipo: 'aviso', mensaje: `Lote ${datos.lote || '—'} · vence ${datos.vencimiento || '—'} leído: escanea ahora el código del producto.` });
          return;
        }
        elegirLote(seleccion.producto, lotesCache[seleccion.producto.id] || [], { ...datos, codigoLote: r.lectura.codigo });
        return;
      }
      if (r.tipo === 'sinVincular') { setSenal({ tipo: 'error', mensaje: `El código ${r.lectura.codigo} no está vinculado a ningún producto. Vincúlalo en el Maestro de Bodega (computador).` }); return; }
      if (r.producto.activo === false) { setSenal({ tipo: 'error', mensaje: `${r.producto.nombre} está inactivo.` }); return; }
      const lotes = lotesCache[r.producto.id] || await leerLotesDeProducto(r.producto.id);
      setLotesCache((c) => ({ ...c, [r.producto.id]: lotes }));
      const datosLote = combinarDatosLote(r.lectura, espera);
      if (espera) setEspera(null);
      elegirLote(r.producto, lotes, datosLote);
    } catch (e) {
      setSenal({ tipo: 'error', mensaje: mensajeError(e) });
    }
  };

  const disponiblesSeleccion = seleccion ? lotesDisponibles(lotesCache[seleccion.producto.id] || []) : [];
  const loteSeleccionado = disponiblesSeleccion.find((l) => l.id === seleccion?.loteId);

  const agregar = () => {
    if (!centro?.id) { setSenal({ tipo: 'error', mensaje: 'Elige el centro de destino.' }); return; }
    if (!seleccion || !loteSeleccionado) { setSenal({ tipo: 'error', mensaje: 'Escanea un producto con stock.' }); return; }
    const cantidad = Number(seleccion.cantidad);
    if (!Number.isInteger(cantidad) || cantidad <= 0) { setSenal({ tipo: 'error', mensaje: 'La cantidad debe ser un número entero mayor a cero.' }); return; }
    if (cantidad > loteSeleccionado.restante) { setSenal({ tipo: 'error', mensaje: `Solo quedan ${loteSeleccionado.restante} en el lote ${loteSeleccionado.lote || 'S/L'}.` }); return; }
    if (lineas.length >= MAX_LINEAS_EGRESO) { setSenal({ tipo: 'error', mensaje: `Máximo ${MAX_LINEAS_EGRESO} líneas por salida.` }); return; }
    const r = agregarLineaEgreso(lineas, { producto: seleccion.producto, lote: loteSeleccionado, cantidad, centro, codigoLote: seleccion.codigoLote || '' });
    setLineas(r.lineas);
    setSenal({ tipo: 'ok', mensaje: `${r.sumada ? 'Sumado' : 'Agregado'}: ${cantidad} ${seleccion.producto.nombre} lote ${loteSeleccionado.lote || 'S/L'} → ${centro.nombre}.` });
    setSeleccion(null);
  };

  const confirmar = () => {
    if (!lineas.length) { setSenal({ tipo: 'error', mensaje: 'Agrega al menos un producto.' }); return; }
    const unidades = lineas.reduce((n, l) => n + l.cantidad, 0);
    confirmAction('Confirmar egreso', `Salen ${formatoCantidad(unidades)} unidad(es) en ${lineas.length} línea(s) de la Bodega General a tránsito. ¿Confirmar?`, async () => {
      setOcupado(true);
      try {
        const r = await egresar({ lineas: lineas.map(({ productoId, loteId, cantidad, centroId, codigoLote }) => ({ productoId, loteId, cantidad, centroId, codigoLote })), solicitante, observacion });
        setLineas([]);
        setLotesCache({});
        setObservacion('');
        setSenal({ tipo: 'ok', mensaje: `Egreso confirmado${r?.numero ? `: salida N° ${r.numero}` : ''}.` });
      } catch (e) {
        setSenal({ tipo: 'error', mensaje: mensajeError(e) });
      } finally {
        setOcupado(false);
      }
    }, { type: 'primary', confirmText: 'Confirmar' });
  };

  return (
    <div className="flex flex-col gap-3">
      <Encabezado titulo="Egreso" onVolver={onVolver} />
      <label className="flex flex-col gap-1">
        <span className={ETIQUETA}>Centro de destino *</span>
        <CentroSelect todos value={centro?.id || null} onChange={setCentro} placeholder="Elegir centro…" disabled={ocupado} />
      </label>
      <EscanerCamara onLectura={onLectura} deshabilitado={ocupado} />
      <Senal senal={senal} />

      {seleccion && (
        <div className="p-3 rounded-lg border border-[#2383C2] flex flex-col gap-2">
          <span className="text-subtitulo text-tinta-principal">{seleccion.producto.nombre}</span>
          {disponiblesSeleccion.length > 0 && (
            <label className="flex flex-col gap-1">
              <span className={ETIQUETA}>Lote</span>
              <select value={seleccion.loteId} onChange={(e) => setSeleccion((s) => ({ ...s, loteId: e.target.value, codigoLote: '' }))} className={CAMPO}>
                {disponiblesSeleccion.map((l, i) => (
                  <option key={l.id} value={l.id}>{l.lote || 'S/L'}{l.vencimiento ? ` · vence ${l.vencimiento}` : ''} · quedan {l.restante}{l.propietarioNombre ? ` · consignado ${l.propietarioNombre}` : ''}{i === 0 ? ' (vence primero)' : ''}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center justify-between gap-2">
            <Contador valor={seleccion.cantidad} onCambio={(v) => setSeleccion((s) => ({ ...s, cantidad: v }))} min={1} max={loteSeleccionado?.restante || 1} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setSeleccion(null)} className={BOTON_SECUNDARIO}>Quitar</button>
              <button type="button" onClick={agregar} className={BOTON_PRIMARIO}><Plus size={18} /> Agregar</button>
            </div>
          </div>
        </div>
      )}

      {lineas.length > 0 && (
        <div className="flex flex-col">
          <span className={ETIQUETA}>En esta salida ({lineas.length})</span>
          {lineas.map((l) => (
            <div key={l.key} className="py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-etiqueta text-tinta-principal truncate">{l.productoNombre}</span>
                <span className="block text-pequeno text-tinta-secundaria">Lote {l.lote || 'S/L'} · {l.centroNombre}</span>
              </span>
              <span className="text-numero-tabla">{formatoCantidad(l.cantidad)}</span>
              <button type="button" aria-label="Quitar línea" disabled={ocupado} onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))} className="h-9 w-9 rounded-lg flex items-center justify-center text-red-600"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      )}

      <label className="flex flex-col gap-1">
        <span className={ETIQUETA}>Destino / solicitante</span>
        <input value={solicitante} onChange={(e) => setSolicitante(e.target.value)} maxLength={120} disabled={ocupado} className={CAMPO} placeholder="Ej: Dra. Pérez, Pabellón 3" />
      </label>
      <label className="flex flex-col gap-1">
        <span className={ETIQUETA}>Observación</span>
        <input value={observacion} onChange={(e) => setObservacion(e.target.value)} maxLength={MAX_OBSERVACION} disabled={ocupado} className={CAMPO} />
      </label>
      <button type="button" onClick={confirmar} disabled={ocupado || !lineas.length} className={BOTON_PRIMARIO}><CheckCircle2 size={18} /> {ocupado ? 'Confirmando…' : 'Confirmar egreso'}</button>
    </div>
  );
};

export default EgresoMovil;
