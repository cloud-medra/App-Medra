import { useEffect, useMemo, useState } from 'react';
import { Package, RefreshCw, Plus } from 'lucide-react';
import { useToast } from '../../../../context/ToastContext';
import { useColumnasPermitidas } from '../../../../hooks/useColumnasPermitidas';
import { useGranularPermission } from '../../../../hooks/useGranularPermission';
import { mensajeError } from '../shared/bodegaApi';
import { formatoCantidad } from '../shared/catalogosBodega';
import { fechaHora } from '../shared/transito/transitos';
import DetalleCaja from './DetalleCaja';
import FormCajaModal from './FormCajaModal';
import { BarraCompletitud } from './comunes';
import { DESTINO_VISTA_CAJA, DestinoProvider } from './destinos';
import { BotonRestablecerAnchos } from '../../../ui/BotonRestablecerAnchos';
import { TablaBodega, FilaBodega, FilaAnchoCompleto } from '../shared/TablaBodega';
import { TD_BODEGA as TD, useAnchosTablaBodega } from '../shared/anchosTablaBodega';

const COLUMNAS = [
  { key: 'nombre', label: 'Caja', fija: true, ancho: 260, min: 110 },
  { key: 'productos', label: 'Productos', alinear: 'text-right', ancho: 90, min: 60 },
  { key: 'completitud', label: '% completitud', ancho: 170, min: 110 },
  { key: 'faltante', label: 'Unidades faltantes', alinear: 'text-right', ancho: 125, min: 70 },
  { key: 'ultimoInventario', label: 'Último inventario', ancho: 140, min: 90 },
];

// Cajas (kits): listado con cantidad de productos y % de completitud
// (stock actual vs. objetivo), y el detalle de cada caja. El listado lee
// solo los documentos de las cajas, nunca su historial.
// La misma pantalla es Stock por área (AreasBodega.jsx) con
// destino={DESTINO_VISTA_AREA}: cambian la ruta de permisos, las lecturas,
// las Functions y los textos (destinos.js). `accionesDetalle(caja)` agrega
// botones propios al detalle (el área: Revisar cobros) y `extrasFormulario`
// campos al formulario.
const CajasBodega = ({ destino = DESTINO_VISTA_CAJA, accionesDetalle = null, extrasFormulario = null, icono: Icono = Package }) => {
  const PATH_VISTA = destino.path;
  const tx = destino.texto;
  const { showToast } = useToast();
  const { hasPermission } = useGranularPermission();
  const { columnasVisibles: visiblesBase } = useColumnasPermitidas(PATH_VISTA, 'cajas', COLUMNAS);
  const columnasVisibles = useMemo(() => visiblesBase.map((c) => ({ ...c, label: tx(c.label) })), [visiblesBase, tx]);
  const { anchos, handleResize, restablecerAnchos, personalizados } = useAnchosTablaBodega(columnasVisibles, `${destino.prefijoAnchos}s`);
  const [cajas, setCajas] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [creando, setCreando] = useState(false);
  const [version, setVersion] = useState(0);
  const [verInactivas, setVerInactivas] = useState(false);

  useEffect(() => {
    let vigente = true;
    destino.api.leerTodos()
      .then((lista) => { if (vigente) setCajas(lista); })
      .catch((e) => { if (vigente) { setCajas([]); showToast(mensajeError(e, tx('No se pudieron leer las cajas.')), 'error'); } });
    return () => { vigente = false; };
  }, [version, showToast, destino, tx]);
  const recargar = () => { setCajas(null); setVersion((v) => v + 1); };

  // Tras guardar, inventariar o reponer: relee solo la caja abierta (1 lectura).
  const refrescarAbierta = async (id = abierta?.id) => {
    try {
      const caja = await destino.api.leerUno(id);
      setAbierta(caja);
      if (caja) setCajas((lista) => (lista || []).map((c) => (c.id === caja.id ? caja : c)));
    } catch (e) {
      showToast(mensajeError(e), 'error');
    }
  };

  const visibles = (cajas || []).filter((c) => verInactivas || c.activa !== false);
  // Nombres en uso (activas e inactivas), con la misma clave del candado del servidor.
  const nombresOcupados = useMemo(() => new Set((cajas || []).map((c) => destino.idUnico(c.nombre))), [cajas, destino]);

  return (
    <DestinoProvider value={destino}>
    <div className="w-full h-full flex flex-col bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm overflow-hidden text-secundario">
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80">
        <h2 className="text-titulo-seccion text-tinta-principal flex items-center gap-1.5"><Icono size={14} className="text-[#2383C2]" /> {tx('Cajas')}</h2>
        {!abierta && (
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 text-tinta-secundaria"><input type="checkbox" checked={verInactivas} onChange={(e) => setVerInactivas(e.target.checked)} /> Ver inactivas</label>
            <button type="button" onClick={recargar} className="h-7 px-2 rounded border border-gray-300 dark:border-gray-600 text-etiqueta flex items-center gap-1 text-tinta-secundaria"><RefreshCw size={12} /> Actualizar</button>
            {hasPermission(PATH_VISTA, 'cajas', 'btn_guardar') && (
              <button type="button" onClick={() => setCreando(true)} className="h-7 px-2 rounded bg-[#2383C2] text-white text-etiqueta flex items-center gap-1"><Plus size={12} /> {tx('Nueva caja')}</button>
            )}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-auto p-3">
        {abierta ? (
          <DetalleCaja
            key={abierta.id} // al pasar a otra caja (p. ej. la duplicada) no arrastra historial ni modales
            caja={abierta} onVolver={() => setAbierta(null)} onCambio={() => refrescarAbierta()}
            nombresOcupados={nombresOcupados}
            accionesExtra={accionesDetalle}
            extrasFormulario={extrasFormulario}
            // Igual que al crear: relee el listado y abre la caja nueva.
            onDuplicada={(id) => { recargar(); refrescarAbierta(id); }}
          />
        ) : cajas === null ? (
          <p className="text-tinta-atenuada italic">Cargando…</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-end"><BotonRestablecerAnchos onClick={restablecerAnchos} personalizados={personalizados} /></div>
            <div className="border border-gray-200 dark:border-gray-700 rounded overflow-auto">
              <TablaBodega columnas={columnasVisibles} anchos={anchos} onResize={handleResize}>
                {visibles.length === 0 && <FilaAnchoCompleto columnas={columnasVisibles}>{tx('No hay cajas.')}</FilaAnchoCompleto>}
                {visibles.map((c) => (
                  <FilaBodega key={c.id} columnas={columnasVisibles} className="cursor-pointer" onClick={() => setAbierta(c)} celdas={{
                    nombre: (
                      <td className={`${TD} text-etiqueta text-[#2383C2] underline-offset-2 group-hover:underline`} title={c.nombre}>
                        {c.nombre} {c.activa === false && <span className="ml-1 px-1 rounded bg-gray-200 dark:bg-gray-700 text-pequeno text-tinta-secundaria">INACTIVA</span>}
                      </td>
                    ),
                    productos: <td className={`${TD} text-right text-numero-tabla`}>{c.cantidadProductos || 0}</td>,
                    completitud: <td className={TD}><BarraCompletitud valor={c.completitud} /></td>,
                    faltante: <td className={`${TD} text-right ${c.totalFaltante ? 'text-etiqueta tabular-nums text-red-600 dark:text-red-400' : 'text-numero-tabla'}`}>{formatoCantidad(c.totalFaltante)}</td>,
                    ultimoInventario: <td className={`${TD} text-numero-tabla`}>{c.ultimoInventario?.fecha ? fechaHora(c.ultimoInventario.fecha) : '—'}</td>,
                  }} />
                ))}
              </TablaBodega>
            </div>
          </div>
        )}
      </div>
      {creando && <FormCajaModal extras={extrasFormulario} onCerrar={() => setCreando(false)} onGuardada={(id) => { setCreando(false); recargar(); refrescarAbierta(id); }} />}
    </div>
    </DestinoProvider>
  );
};

export default CajasBodega;
