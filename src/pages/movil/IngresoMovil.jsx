import { useMemo, useState } from 'react';
import { Trash2, Save, CheckCircle2, Plus } from 'lucide-react';
import { useCatalogo } from '../../hooks/useCatalogo';
import { useModal } from '../../context/ModalContext';
import { useGranularPermission } from '../../hooks/useGranularPermission';
import { TIPOS_DOCUMENTO_INGRESO, MAX_LINEAS_DOCUMENTO, validarCabecera, validarLinea } from '../../../functions/bodega/nucleo.mjs';
import { identificarLectura, datosLoteDeLectura, datosLoteEnEspera, combinarDatosLote } from '../../components/modulos/bodega/shared/escaneo/identificarLectura';
import { guardarBorrador, confirmarDocumento, mensajeError } from '../../components/modulos/bodega/shared/bodegaApi';
import { agregarLinea, quitarLinea, totalUnidades, erroresLineas, precioSugerido, hoyISO } from '../../components/modulos/bodega/shared/documentos/lineasDocumento';
import SelectorProveedor from '../../components/modulos/bodega/shared/documentos/SelectorProveedor';
import { formatoCantidad } from '../../components/modulos/bodega/shared/catalogosBodega';
import EscanerCamara from './EscanerCamara';
import { Encabezado, Senal, Contador, CAMPO, BOTON_PRIMARIO, BOTON_SECUNDARIO, ETIQUETA } from './comunes';

// Ingreso desde el celular: cabecera del documento del proveedor y
// productos escaneados (lote, vencimiento, cantidad y precio). Mismas
// Functions que Bodega → Ingreso: se guarda como borrador (se puede terminar
// en el computador, en la lista de borradores) o se confirma si está
// completo y el usuario tiene ese permiso.

const RUTA_INGRESO = '/bodega/ingresoBodega';
const cabeceraVacia = () => ({ tipoDocumento: 'GUIA', numero: '', ordenCompra: '', proveedorId: '', fecha: hoyISO(), observacion: '', consignacion: false });

const IngresoMovil = ({ onVolver }) => {
  const { confirmAction } = useModal();
  const { hasPermission } = useGranularPermission();
  const { datos: productos } = useCatalogo('bodegaProductos');
  const porId = useMemo(() => Object.fromEntries(productos.map((p) => [p.id, p])), [productos]);
  const puedeConfirmar = hasPermission(RUTA_INGRESO, 'documento', 'btn_confirmar');
  const [docId, setDocId] = useState(null);
  const [cabecera, setCabecera] = useState(cabeceraVacia);
  const [lineas, setLineas] = useState([]);
  const [pendiente, setPendiente] = useState(null);
  const [espera, setEspera] = useState(null);
  const [senal, setSenal] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cambiar = (campo) => (e) => setCabecera((c) => ({ ...c, [campo]: e?.target ? e.target.value : e }));

  const onLectura = async (texto) => {
    try {
      const r = await identificarLectura(texto, { conProductoEnCurso: Boolean(pendiente?.producto?.manejaLote) });
      if (!r) return;
      if (r.tipo === 'datosLote') {
        const datos = datosLoteDeLectura(r.lectura);
        if (!pendiente) {
          setEspera(datosLoteEnEspera(r.lectura));
          setSenal({ tipo: 'aviso', mensaje: `Lote ${datos.lote || '—'} · vence ${datos.vencimiento || '—'} leído: escanea ahora el código del producto.` });
          return;
        }
        setPendiente((p) => ({ ...p, lote: datos.lote || p.lote, vencimiento: datos.vencimiento || p.vencimiento, codigoLote: r.lectura.codigo }));
        setSenal({ tipo: 'ok', mensaje: `Lote ${datos.lote || '—'} · vence ${datos.vencimiento || '—'}.` });
        return;
      }
      if (r.tipo === 'sinVincular') { setSenal({ tipo: 'error', mensaje: `El código ${r.lectura.codigo} no está vinculado a ningún producto. Vincúlalo en el Maestro de Bodega (computador).` }); return; }
      if (r.producto.activo === false) { setSenal({ tipo: 'error', mensaje: `${r.producto.nombre} está inactivo.` }); return; }
      const datosLote = combinarDatosLote(r.lectura, espera);
      if (espera) setEspera(null);
      setPendiente({
        producto: r.producto, lote: datosLote.lote, vencimiento: datosLote.vencimiento, cantidad: '1',
        precioUnitario: String(precioSugerido(r.producto)), codigoLeido: r.lectura.codigo, codigoLote: datosLote.codigoLote,
      });
      setSenal({ tipo: 'ok', mensaje: `${r.producto.nombre}: completa los datos y agrega.` });
    } catch (e) {
      setSenal({ tipo: 'error', mensaje: mensajeError(e) });
    }
  };

  const agregarPendiente = () => {
    const nueva = { productoId: pendiente.producto.id, producto: pendiente.producto, lote: pendiente.lote, vencimiento: pendiente.vencimiento, cantidad: pendiente.cantidad, codigoLeido: pendiente.codigoLeido, codigoLote: pendiente.codigoLote, precioUnitario: pendiente.precioUnitario };
    const { errores } = validarLinea({ ...nueva, cantidad: Number(nueva.cantidad) }, pendiente.producto);
    if (errores.length) { setSenal({ tipo: 'error', mensaje: errores[0] }); return; }
    if (lineas.length >= MAX_LINEAS_DOCUMENTO) { setSenal({ tipo: 'error', mensaje: `Máximo ${MAX_LINEAS_DOCUMENTO} líneas por documento.` }); return; }
    const r = agregarLinea(lineas, nueva);
    setLineas(r.lineas);
    setSenal({ tipo: 'ok', mensaje: `${r.sumada ? 'Sumado' : 'Agregado'}: ${nueva.cantidad} ${pendiente.producto.nombre}${nueva.lote ? ` lote ${nueva.lote}` : ''}.` });
    setPendiente(null);
  };

  const datosEnvio = () => ({ id: docId, tipo: 'INGRESO', cabecera, lineas: lineas.map(({ key, ...l }) => { void key; return l; }) });

  const guardar = async () => {
    setOcupado(true);
    try {
      const r = await guardarBorrador(datosEnvio());
      setDocId(r.id);
      setSenal(r.duplicado
        ? { tipo: 'aviso', mensaje: 'Borrador guardado. Ojo: ese documento de ese proveedor ya fue ingresado.' }
        : { tipo: 'ok', mensaje: 'Borrador guardado. Puedes terminarlo aquí o en el computador (Bodega → Ingreso → borradores).' });
    } catch (e) {
      setSenal({ tipo: 'error', mensaje: mensajeError(e) });
    } finally {
      setOcupado(false);
    }
  };

  const confirmar = () => {
    const lista = [...validarCabecera('INGRESO', cabecera).errores, ...erroresLineas(lineas, porId)];
    if (!lineas.length) lista.push('Agrega al menos una línea.');
    if (lista.length) { setSenal({ tipo: 'error', mensaje: lista[0] + (lista.length > 1 ? ` (y ${lista.length - 1} más)` : '') }); return; }
    confirmAction('Confirmar ingreso', `Se sumarán ${formatoCantidad(totalUnidades(lineas))} unidad(es) en ${lineas.length} línea(s) al stock de la Bodega General${cabecera.consignacion ? ', EN CONSIGNACIÓN' : ''}. Después no se puede editar. ¿Confirmar?`, async () => {
      setOcupado(true);
      try {
        const r = await confirmarDocumento(datosEnvio());
        setDocId(null);
        setCabecera(cabeceraVacia());
        setLineas([]);
        setSenal({ tipo: 'ok', mensaje: `Ingreso confirmado: ${r.lineas} línea(s), ${formatoCantidad(r.unidades)} unidad(es).` });
      } catch (e) {
        setSenal({ tipo: 'error', mensaje: `No se confirmó: ${mensajeError(e)}` });
      } finally {
        setOcupado(false);
      }
    }, { type: 'primary', confirmText: 'Confirmar' });
  };

  const p = pendiente?.producto;
  return (
    <div className="flex flex-col gap-3">
      <Encabezado titulo="Ingreso" onVolver={onVolver} derecha={docId ? <span className="text-pequeno text-tinta-secundaria">Borrador</span> : null} />
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={ETIQUETA}>Documento</span>
          <select value={cabecera.tipoDocumento} onChange={cambiar('tipoDocumento')} disabled={ocupado} className={CAMPO}>
            {Object.entries(TIPOS_DOCUMENTO_INGRESO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={ETIQUETA}>N° *</span>
          <input value={cabecera.numero} onChange={cambiar('numero')} disabled={ocupado} maxLength={40} inputMode="numeric" className={`${CAMPO} uppercase`} />
        </label>
        <div className="col-span-2 flex flex-col gap-1">
          <span className={ETIQUETA}>Proveedor *</span>
          <SelectorProveedor valor={cabecera.proveedorId} onCambiar={cambiar('proveedorId')} deshabilitado={ocupado} />
        </div>
        <label className="flex flex-col gap-1">
          <span className={ETIQUETA}>Fecha</span>
          <input type="date" value={cabecera.fecha} onChange={cambiar('fecha')} disabled={ocupado} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={ETIQUETA}>Orden de compra</span>
          <input value={cabecera.ordenCompra} onChange={cambiar('ordenCompra')} disabled={ocupado} maxLength={40} className={`${CAMPO} uppercase`} />
        </label>
        <label className="col-span-2 flex items-center gap-2 text-etiqueta text-violet-700 dark:text-violet-300">
          <input type="checkbox" checked={cabecera.consignacion === true} onChange={(e) => setCabecera((c) => ({ ...c, consignacion: e.target.checked }))} disabled={ocupado} /> Entra en consignación (stock del proveedor)
        </label>
      </div>

      <EscanerCamara onLectura={onLectura} deshabilitado={ocupado} />
      <Senal senal={senal} />

      {p && (
        <div className="p-3 rounded-lg border border-[#2383C2] flex flex-col gap-2">
          <span className="text-subtitulo text-tinta-principal">{p.nombre}</span>
          <div className="grid grid-cols-2 gap-2">
            {p.manejaLote !== false && (
              <label className="flex flex-col gap-1">
                <span className={ETIQUETA}>Lote</span>
                <input value={pendiente.lote} onChange={(e) => setPendiente((x) => ({ ...x, lote: e.target.value.toUpperCase() }))} className={CAMPO} />
              </label>
            )}
            {p.manejaVencimiento !== false && (
              <label className="flex flex-col gap-1">
                <span className={ETIQUETA}>Vencimiento</span>
                <input type="date" value={pendiente.vencimiento} onChange={(e) => setPendiente((x) => ({ ...x, vencimiento: e.target.value }))} className={CAMPO} />
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className={ETIQUETA}>Precio neto unitario</span>
              <input value={pendiente.precioUnitario} onChange={(e) => setPendiente((x) => ({ ...x, precioUnitario: e.target.value.replace(/[^\d]/g, '') }))} inputMode="numeric" className={CAMPO} />
            </label>
            <div className="flex flex-col gap-1">
              <span className={ETIQUETA}>Cantidad</span>
              <Contador valor={pendiente.cantidad} onCambio={(v) => setPendiente((x) => ({ ...x, cantidad: v }))} min={1} />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setPendiente(null)} className={BOTON_SECUNDARIO}>Quitar</button>
            <button type="button" onClick={agregarPendiente} className={BOTON_PRIMARIO}><Plus size={18} /> Agregar</button>
          </div>
        </div>
      )}

      {lineas.length > 0 && (
        <div className="flex flex-col">
          <span className={ETIQUETA}>Productos ({lineas.length} · {formatoCantidad(totalUnidades(lineas))} unidades)</span>
          {lineas.map((l) => (
            <div key={l.key} className="py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-etiqueta text-tinta-principal truncate">{porId[l.productoId]?.nombre || l.productoId}</span>
                <span className="block text-pequeno text-tinta-secundaria">Lote {l.lote || 'S/L'}{l.vencimiento ? ` · vence ${l.vencimiento}` : ''}{l.precioUnitario ? ` · $${Number(l.precioUnitario).toLocaleString('es-CL')}` : ''}</span>
              </span>
              <span className="text-numero-tabla">{formatoCantidad(l.cantidad)}</span>
              <button type="button" aria-label="Quitar línea" disabled={ocupado} onClick={() => setLineas((ls) => quitarLinea(ls, l.key))} className="h-9 w-9 rounded-lg flex items-center justify-center text-red-600"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={guardar} disabled={ocupado || (!lineas.length && !cabecera.numero)} className={BOTON_SECUNDARIO}><Save size={18} /> Borrador</button>
        {puedeConfirmar
          ? <button type="button" onClick={confirmar} disabled={ocupado || !lineas.length} className={BOTON_PRIMARIO}><CheckCircle2 size={18} /> Confirmar</button>
          : <span className="text-pequeno text-tinta-secundaria self-center">Confirmar lo hace quien tiene el permiso, desde el computador.</span>}
      </div>
    </div>
  );
};

export default IngresoMovil;
