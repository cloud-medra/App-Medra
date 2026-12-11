import { useMemo, useState } from 'react';
import { Scissors, Plus, Trash2, Search, Pencil, Save, X, RefreshCw } from 'lucide-react';
import { useCatalogo } from '../../../../hooks/useCatalogo';
import { useToast } from '../../../../context/ToastContext';
import { useModal } from '../../../../context/ModalContext';
import { useUser } from '../../../../context/UserContext';
import { useGranularPermission } from '../../../../hooks/useGranularPermission';
import { useColumnasPermitidas } from '../../../../hooks/useColumnasPermitidas';
import { filtrarSugerencias } from '../../operaciones/shared/gestion/sugerenciasMaestro';
import { LARGO_MAXIMO_CX, errorNombreCx, mismaCx } from '../../../../../functions/cx/nucleo.mjs';
import { agregarCxMaestro, renombrarCxMaestro, eliminarCxMaestro } from './accionesCx';

// Maestros → Cirugías (CX): listado que ofrece el campo CX de Implantes →
// Gestiones (donde también se puede agregar una sin venir aquí). Ver
// functions/cx/nucleo.mjs.

const PATH_VISTA = '/maestros/cxMaestros';
const COLUMNAS = [
  { key: 'nombre', label: 'CX', fija: true },
  { key: 'registrador', label: 'Registrado por' },
  { key: 'fecha', label: 'Fecha' },
];
const TH = 'py-1.5 px-2 border-b border-r border-gray-200 dark:border-gray-700';
const TD = 'py-1 px-2 border-b border-r border-gray-200 dark:border-gray-700/70';

const formatearFecha = (fecha) => {
  if (!fecha) return '-';
  const d = fecha.toDate ? fecha.toDate() : new Date(fecha);
  return d.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const CxMaestros = () => {
  const { datos, cargando, refrescar } = useCatalogo('cx');
  const [nombre, setNombre] = useState('');
  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [guardando, setGuardando] = useState(false);
  const { showToast } = useToast();
  const { confirmAction } = useModal();
  const { userData } = useUser();
  const { hasPermission } = useGranularPermission();
  const { columnasVisibles, ver } = useColumnasPermitidas(PATH_VISTA, 'tabla_datos', COLUMNAS);

  const filtradas = useMemo(() => filtrarSugerencias(datos, busqueda, Infinity), [datos, busqueda]);

  const cancelar = () => { setEditando(null); setNombre(''); };

  const guardar = async (e) => {
    e.preventDefault();
    const error = errorNombreCx(nombre);
    if (error) { showToast(error, 'error'); return; }
    if (datos.some((r) => r.id !== editando?.id && mismaCx(r.nombre, nombre))) {
      showToast('Esa CX ya está en el listado.', 'error');
      return;
    }
    setGuardando(true);
    try {
      if (editando) {
        await renombrarCxMaestro(editando, nombre, userData);
        showToast('CX actualizada', 'success');
      } else {
        const { nueva } = await agregarCxMaestro(nombre, userData);
        showToast(nueva ? 'CX agregada' : 'Esa CX ya está en el listado.', nueva ? 'success' : 'info');
      }
      cancelar();
    } catch (err) {
      showToast(`Error al guardar: ${err.message}`, 'error');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = (r) => confirmAction(
    'Eliminar CX',
    `¿Eliminar "${r.nombre}" del listado? Las gestiones y los códigos que ya la tienen la conservan.`,
    async () => {
      try {
        await eliminarCxMaestro(r.id);
        if (editando?.id === r.id) cancelar();
        showToast('CX eliminada', 'info');
      } catch (err) {
        showToast(`Error al eliminar: ${err.message}`, 'error');
      }
    }
  );

  const puedeEnviar = editando
    ? hasPermission(PATH_VISTA, 'formulario_registro', 'btn_actualizar')
    : hasPermission(PATH_VISTA, 'formulario_registro', 'btn_registrar');

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm overflow-hidden text-secundario">
      <div className="px-3 py-2 flex items-center justify-between border-b border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80">
        <h2 className="text-titulo-seccion text-tinta-principal flex items-center gap-1.5">
          <Scissors size={14} className="text-[#2383C2]" /> {editando ? 'Editar CX' : 'Cirugías (CX)'}
        </h2>
        <button type="button" onClick={refrescar} title="Actualizar (traer cambios de otros usuarios)"
          className="p-1 rounded-md text-tinta-secundaria hover:text-[#2383C2] hover:bg-gray-100 dark:hover:bg-gray-700 transition">
          <RefreshCw size={15} />
        </button>
      </div>

      {puedeEnviar && (
        <form onSubmit={guardar} className="px-3 py-2 flex flex-wrap items-end gap-2.5 border-b border-gray-200 dark:border-gray-700 bg-gray-50/30 dark:bg-gray-800/20">
          <div className="w-[280px]">
            <label htmlFor="cx-nombre" className="block text-pequeno text-tinta-secundaria uppercase mb-0.5">Nombre de la CX</label>
            <input id="cx-nombre" required maxLength={LARGO_MAXIMO_CX} value={nombre} placeholder="Ej: MENISCECTOMIA"
              onChange={(e) => setNombre(e.target.value.toUpperCase())}
              className="w-full h-9 md:h-7 px-2 border border-gray-300 dark:border-gray-600 rounded outline-none focus:border-[#2383C2] bg-white dark:bg-gray-900 text-tinta-principal" />
          </div>
          <button type="submit" disabled={guardando}
            className={`h-9 md:h-7 px-3 rounded text-etiqueta flex items-center gap-1.5 text-white transition disabled:opacity-50 ${editando ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#2383C2] hover:bg-[#369BCE]'}`}>
            {editando ? <><Save size={13} /> Actualizar</> : <><Plus size={13} /> Registrar</>}
          </button>
          {editando && (
            <button type="button" onClick={cancelar}
              className="h-9 md:h-7 px-3 bg-gray-200 dark:bg-gray-700 rounded text-etiqueta text-tinta-secundaria flex items-center gap-1.5 hover:bg-gray-300 dark:hover:bg-gray-600 transition">
              <X size={13} /> Cancelar
            </button>
          )}
        </form>
      )}

      <div className="bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 flex justify-between items-center border-b border-gray-200 dark:border-gray-700">
        <div className="relative w-60">
          <Search className="absolute left-2 top-2.5 md:top-1.5 text-gray-400" size={13} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar CX..." aria-label="Buscar CX"
            className="w-full h-9 md:h-7 pl-7 pr-2 border border-gray-300 dark:border-gray-600 rounded outline-none focus:border-[#2383C2] bg-white dark:bg-gray-900 text-tinta-principal" />
        </div>
        <span className="text-pequeno text-tinta-secundaria">{datos.length} CX</span>
      </div>

      <div className="flex-grow overflow-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-gray-100 dark:bg-gray-900 sticky top-0 z-10">
            <tr className="text-tinta-secundaria uppercase text-pequeno">
              <th className={`${TH} w-10 text-center`}>#</th>
              {columnasVisibles.map((c) => <th key={c.key} className={TH}>{c.label}</th>)}
              <th className="py-1.5 px-2 border-b border-gray-200 dark:border-gray-700 text-center w-24">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.length === 0 && (
              <tr>
                <td colSpan={columnasVisibles.length + 2} className="py-6 text-center text-tinta-secundaria">
                  {cargando ? 'Cargando...' : datos.length === 0 ? 'Aún no hay CX registradas.' : 'Sin coincidencias.'}
                </td>
              </tr>
            )}
            {filtradas.map((r, i) => (
              <tr key={r.id} className="border-l-2 border-transparent hover:border-[#2383C2] hover:bg-gray-50/80 dark:hover:bg-gray-700/40 transition-colors">
                <td className={`${TD} text-center text-tinta-secundaria text-numero-tabla`}>{i + 1}</td>
                {ver('nombre') && <td className={`${TD} text-tinta-principal`}>{r.nombre}</td>}
                {ver('registrador') && <td className={`${TD} text-tinta-secundaria`}>{r.registradoPor || '-'}</td>}
                {ver('fecha') && <td className={`${TD} text-tinta-secundaria`}>{formatearFecha(r.fechaRegistro)}</td>}
                <td className="py-1 px-2 border-b border-gray-200 dark:border-gray-700 text-center">
                  <div className="flex justify-center gap-2">
                    {hasPermission(PATH_VISTA, 'tabla_datos', 'action_editar') && (
                      <button type="button" onClick={() => { setEditando(r); setNombre(r.nombre); }} title="Editar" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 transition">
                        <Pencil size={13} />
                      </button>
                    )}
                    {hasPermission(PATH_VISTA, 'tabla_datos', 'action_eliminar') && (
                      <button type="button" onClick={() => eliminar(r)} title="Eliminar" className="text-red-500 dark:text-red-400 hover:text-red-700 transition">
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CxMaestros;
