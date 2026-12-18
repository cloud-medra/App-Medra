import { useMemo, useState } from 'react';
import { X, Trash2, Package } from 'lucide-react';
import { validarCaja, MAX_NOMBRE_CAJA, MAX_DESCRIPCION_CAJA } from '../../../../../functions/bodega/nucleo.mjs';
import { mensajeError } from '../shared/bodegaApi';
import { useDestino } from './destinos';
import BuscadorProducto from '../shared/BuscadorProducto';
import { BotonRestablecerAnchos } from '../../../ui/BotonRestablecerAnchos';
import { TablaBodega, FilaBodega, FilaAnchoCompleto } from '../shared/TablaBodega';
import { TD_BODEGA as TD, useAnchosTablaBodega } from '../shared/anchosTablaBodega';
import { useReferenciaDe } from '../shared/referencias';
import { productosDeCaja } from './cajas';

const INPUT = 'h-9 px-2 border border-gray-300 dark:border-gray-600 rounded text-normal outline-none bg-white dark:bg-gray-900 text-tinta-principal focus:border-[#2383C2] disabled:opacity-60';

// Mismo diseño que el Maestro (TablaBodega): columnas redimensionables.
const COLUMNAS = [
  { key: 'producto', label: 'Producto', ancho: 300, min: 120 },
  { key: 'referencia', label: 'Referencia', ancho: 130, min: 60 },
  { key: 'objetivo', label: 'Stock objetivo', alinear: 'text-right', ancho: 115, min: 80 },
  { key: 'actual', label: 'Stock actual', alinear: 'text-right', ancho: 95, min: 60 },
  { key: 'quitar', label: '', ancho: 36, min: 32 },
];

// Crear o editar una caja: nombre (único), descripción, activa y sus
// productos (del maestro de Bodega) con su stock objetivo. El stock actual
// se muestra pero no se edita (solo cambia por inventario o reposición).
// Sirve también para las áreas (destino en contexto). `extras`: campos
// propios del destino ({ iniciales(caja), Campos }), que van en el guardado.
const FormCajaModal = ({ caja = null, extras = null, onCerrar, onGuardada }) => {
  const destino = useDestino();
  const tx = destino.texto;
  const [nombre, setNombre] = useState(caja?.nombre || '');
  const [valoresExtras, setValoresExtras] = useState(() => extras?.iniciales(caja) || {});
  const [descripcion, setDescripcion] = useState(caja?.descripcion || '');
  const [activa, setActiva] = useState(caja?.activa !== false);
  // En el orden de la caja: al guardar, el servidor toma esta posición como
  // `orden` (los agregados quedan al final).
  const [productos, setProductos] = useState(() => productosDeCaja(caja)
    .map((p) => ({ productoId: p.productoId, nombre: p.nombre, codigoMaestro: p.codigoMaestro, stockObjetivo: String(p.stockObjetivo), stockActual: p.stockActual || 0 })));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const { anchos, handleResize, restablecerAnchos, personalizados } = useAnchosTablaBodega(COLUMNAS, `bodega.modal.${destino.clave}`);
  const referenciaDe = useReferenciaDe();
  const enCaja = useMemo(() => new Set(productos.map((p) => p.productoId)), [productos]);

  const agregar = (p) => setProductos((lista) => [...lista, { productoId: p.id, nombre: p.nombre, codigoMaestro: p.codigoMaestro, stockObjetivo: '1', stockActual: 0 }]);
  const cambiarObjetivo = (productoId, valor) => setProductos((lista) => lista.map((p) => (p.productoId === productoId ? { ...p, stockObjetivo: valor } : p)));
  const quitar = (productoId) => setProductos((lista) => lista.filter((p) => p.productoId !== productoId));

  const guardar = async () => {
    const datos = { id: caja?.id, nombre, descripcion, activa, ...valoresExtras, productos: productos.map((p) => ({ productoId: p.productoId, stockObjetivo: Number(p.stockObjetivo) })) };
    const { errores } = validarCaja(datos);
    if (errores.length) { setError(errores.map(tx).join(' ')); return; }
    setGuardando(true);
    setError('');
    try {
      const r = await destino.api.guardar(datos);
      onGuardada(r.id);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label={tx(caja ? 'Editar caja' : 'Nueva caja')}>
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 text-normal">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between">
          <h3 className="text-subtitulo flex items-center gap-1.5"><Package size={15} /> {caja ? `${tx('Editar caja')} · ${caja.nombre}` : tx('Nueva caja')}</h3>
          <button type="button" onClick={onCerrar} disabled={guardando} aria-label="Cerrar" className="p-1 rounded-full text-tinta-atenuada hover:bg-gray-200 dark:hover:bg-gray-700"><X size={16} /></button>
        </div>
        <div className="p-4 flex flex-col gap-3 overflow-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex flex-col sm:col-span-2">
              <span className="text-pequeno uppercase text-tinta-secundaria">Nombre *</span>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={MAX_NOMBRE_CAJA} disabled={guardando} className={INPUT} placeholder={destino.placeholderNombre} />
            </label>
            <label className="flex items-center gap-1.5 sm:mt-4">
              <input type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} disabled={guardando} /> Activa
            </label>
            <label className="flex flex-col sm:col-span-3">
              <span className="text-pequeno uppercase text-tinta-secundaria">Descripción (opcional)</span>
              <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={MAX_DESCRIPCION_CAJA} disabled={guardando} className={INPUT} />
            </label>
            {extras && <extras.Campos valores={valoresExtras} onCambio={(c) => setValoresExtras((v) => ({ ...v, ...c }))} deshabilitado={guardando} clase={INPUT} />}
          </div>
          <div>
            <span className="text-pequeno uppercase text-tinta-secundaria">Agregar producto del maestro</span>
            <BuscadorProducto onElegir={agregar} deshabilitado={guardando} filtro={(p) => !enCaja.has(p.id)} />
          </div>
          <div className="flex justify-end -mb-2"><BotonRestablecerAnchos onClick={restablecerAnchos} personalizados={personalizados} /></div>
          <div className="border border-gray-200 dark:border-gray-700 rounded overflow-auto">
            <TablaBodega columnas={COLUMNAS} anchos={anchos} onResize={handleResize}>
              {productos.length === 0 && <FilaAnchoCompleto columnas={COLUMNAS} celdaClassName="px-2 py-4 text-center text-tinta-atenuada italic">{tx('Agrega los productos que lleva la caja.')}</FilaAnchoCompleto>}
              {productos.map((p) => {
                const referencia = referenciaDe(p.productoId);
                const celdas = {
                  producto: <td className={`${TD} text-etiqueta text-tinta-principal`} title={p.nombre}>{p.nombre}</td>,
                  referencia: <td className={`${TD} text-numero-tabla text-tinta-principal`} title={referencia ? `${referencia} · ${p.codigoMaestro}` : p.codigoMaestro}>{referencia || '—'}</td>,
                  objetivo: (
                    <td className={`${TD} !py-0 text-right`}>
                      <input type="number" min="0" step="1" inputMode="numeric" value={p.stockObjetivo} onChange={(e) => cambiarObjetivo(p.productoId, e.target.value)} disabled={guardando} aria-label={`Stock objetivo de ${p.nombre}`} className={`${INPUT} !h-6 !px-1.5 w-full max-w-24 text-right text-numero-tabla`} />
                    </td>
                  ),
                  actual: <td className={`${TD} text-right text-numero-tabla text-tinta-secundaria`} title="Solo cambia por inventario o reposición">{p.stockActual}</td>,
                  quitar: (
                    <td className={`${TD} !py-0 text-center`}>
                      <button type="button" onClick={() => quitar(p.productoId)} disabled={guardando} title={tx('Quitar de la caja')} className="p-0.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"><Trash2 size={13} /></button>
                    </td>
                  ),
                };
                return <FilaBodega key={p.productoId} columnas={COLUMNAS} celdas={celdas} />;
              })}
            </TablaBodega>
          </div>
          {error && <p className="text-red-600">{error}</p>}
        </div>
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
          <button type="button" onClick={onCerrar} disabled={guardando} className="h-9 px-3 rounded bg-gray-200 dark:bg-gray-700 text-etiqueta">Cancelar</button>
          <button type="button" onClick={guardar} disabled={guardando} className="h-9 px-4 rounded bg-[#2383C2] text-white text-etiqueta disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
};

export default FormCajaModal;
