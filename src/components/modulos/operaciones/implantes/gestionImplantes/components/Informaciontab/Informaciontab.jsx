import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
  FileText,
  Building2,
  User,
  Stethoscope,
  DollarSign,
  Calendar as CalendarIcon,
  Tag,
  ShieldCheck,
  ChevronDown,
  AlertCircle,
  Lock,
  Unlock,
  Loader2
} from 'lucide-react';
import EmpresaSelect from '../EmpresaSelect';
import CampoCx from '../../../../shared/gestion/CampoCx';
import CampoMaestroAutocompletar from '../../../../shared/gestion/CampoMaestroAutocompletar';
import CentroSelect from '../../../../../../ui/CentroSelect';
import { verificarPeriodosBloque } from '../Cargastab/verificacionPeriodoBloque';
import { useGranularPermission } from '../../../../../../../hooks/useGranularPermission';
import { soloDigitos, nombreEnMayusculas, limpiarInputConservandoCursor } from '../../utils/camposPaciente';
import { LADOS } from '../../../../../../../../functions/bodymap/nucleo.mjs';

// Mismo permiso que el candado de Cargas: desbloquear un bloque imputado es
// una sola acción para todo el bloque, no por pestaña.
const PATH_VISTA = '/implantes/gestionImplantes/cargas';

const formatearMiles = (valor) => {
  if (valor === null || valor === undefined || valor === '') return '';
  const num = valor.toString().replace(/\D/g, '');
  if (num === '') return '';
  return new Intl.NumberFormat('es-CL').format(num);
};

// 'AGENDANDO' es un valor legacy equivalente a 'AGENDADO' (mismo color y
// label en todos lados de la app que lo leen) — se normaliza acá solo para
// que el <select> siempre tenga un <option> que matchee su value y nunca
// caiga al primero por defecto (el mismo bug que ya se arregló una vez).
const normalizarEstadoOperativo = (estado) => (estado === 'AGENDANDO' ? 'AGENDADO' : (estado || 'AGENDADO'));

const ESTADO_INFORME_ESTILOS = {
  PENDIENTE: 'border-red-400 dark:border-red-700 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30',
  DISPONIBLE: 'border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
};
const ESTADO_INFORME_ESTILO_DEFAULT = 'border-slate-300 dark:border-gray-600 text-tinta-principal bg-white dark:bg-gray-900';

export const InformacionTab = forwardRef(({
  formData,
  handleGeneralChange,
  handleBloqueChange,
  bloqueActivoIndex,
  erroresFecha,
  onCxPendiente
}, ref) => {
  // Candado de bloqueo: mismo criterio que Cargas (bloque activo SOLICITADO
  // = ya imputado). Se resetea al cambiar de bloque.
  const [desbloqueadoLocal, setDesbloqueadoLocal] = useState(false);
  const [verificandoCandado, setVerificandoCandado] = useState(false);
  const [errorCandado, setErrorCandado] = useState('');
  const { hasPermission } = useGranularPermission();

  const bloqueActivo = formData.bloques[bloqueActivoIndex];
  const bloqueSolicitado = (bloqueActivo?.solicitud || '').toUpperCase() === 'SOLICITADO';
  const bloqueado = bloqueSolicitado && !desbloqueadoLocal;
  // Mismo look que Cargas (fieldset con opacity-60) + fondo gris y cursor en los controles.
  const claseBloqueado = bloqueado
    ? 'opacity-60 [&_input]:bg-slate-100 [&_select]:bg-slate-100 [&_textarea]:bg-slate-100 dark:[&_input]:bg-gray-800 dark:[&_select]:bg-gray-800 dark:[&_textarea]:bg-gray-800 [&_input]:cursor-not-allowed [&_select]:cursor-not-allowed [&_textarea]:cursor-not-allowed'
    : '';

  useEffect(() => {
    setDesbloqueadoLocal(false);
    setErrorCandado('');
  }, [bloqueActivoIndex]);

  useImperativeHandle(ref, () => ({
    estaBloqueDesbloqueado: () => desbloqueadoLocal
  }));

  const handleAbrirCandado = async () => {
    if (!bloqueActivo || verificandoCandado) return;
    setErrorCandado('');
    setVerificandoCandado(true);
    try {
      const items = bloqueActivo.cotizaciones?.[0]?.items || [];
      const resultado = await verificarPeriodosBloque(items, bloqueActivo);
      if (resultado.estado !== 'ABIERTO') {
        setErrorCandado(
          resultado.estado === 'CERRADO'
            ? 'No se puede editar: el período de este bloque ya fue cerrado.'
            : 'No se pudo determinar el período de este bloque — contacta a un administrador.'
        );
        return;
      }
      setDesbloqueadoLocal(true);
    } catch (error) {
      console.error('Error al verificar período para desbloquear candado:', error);
      setErrorCandado('No se pudo verificar el período. Intenta de nuevo.');
    } finally {
      setVerificandoCandado(false);
    }
  };

  return (
    <>
      <div className="sticky top-0 z-20 bg-white dark:bg-gray-800 border-b border-slate-200 dark:border-gray-700 px-3 md:px-4 py-2 shadow-xs">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-pequeno uppercase tracking-wider text-tinta-atenuada">
              Admisión Unificada
            </span>
            <span className="text-tinta-atenuada">/</span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-pequeno bg-blue-50 dark:bg-blue-950/50 text-[#2383C2] dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/40">
              #{formData.gestionId || 'N/A'}
            </span>
          </div>
          <h2 className="text-subtitulo text-tinta-principal">
            Detalle general de implante ({formData.bloques.length} registros vinculados)
          </h2>
          {bloqueSolicitado && hasPermission(PATH_VISTA, 'tabla_cotizaciones', 'accion_desbloquear_candado') && (
            <button
              type="button"
              onClick={bloqueado ? handleAbrirCandado : undefined}
              disabled={!bloqueado || verificandoCandado}
              title={
                bloqueado
                  ? 'Este bloque ya está imputado — click para desbloquear edición'
                  : 'Desbloqueado — edita y presiona "Guardar Todo" para volver a bloquearlo'
              }
              className={`mt-1 flex items-center gap-1 h-9 md:h-6 px-2 rounded text-pequeno transition ${
                bloqueado
                  ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-950/50 cursor-pointer'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 cursor-default'
              } disabled:opacity-60`}
            >
              {verificandoCandado ? <Loader2 size={11} className="animate-spin" /> : bloqueado ? <Lock size={11} /> : <Unlock size={11} />}
              <span>{bloqueado ? 'Imputado' : 'Editando'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 md:p-4 max-w-7xl mx-auto w-full space-y-4">

        {bloqueado && (
          <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-secundario text-amber-700 dark:text-amber-400">
            <Lock size={14} className="shrink-0" />
            <span>
              Este bloque ya fue solicitado e imputado. La información está en solo lectura (excepto Estado de Informe) — presiona el candado para desbloquearla y poder editarla.
            </span>
          </div>
        )}

        {errorCandado && (
          <div className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg text-secundario text-red-700 dark:text-red-400">
            <AlertCircle size={14} className="shrink-0" />
            <span>{errorCandado}</span>
          </div>
        )}

        <div className="bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700/80 rounded-lg shadow-xs overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-gray-800/80 border-b border-slate-200 dark:border-gray-700 flex items-center gap-1.5">
            <User size={13} className="text-[#2383C2]" />
            <h3 className="text-etiqueta text-tinta-principal uppercase tracking-wide">
              Información General del Paciente
            </h3>
          </div>

          <fieldset disabled={bloqueado} className={`min-w-0 ${claseBloqueado}`}>
          <div className="p-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-etiqueta text-tinta-secundaria">ID / Nº Admisión</label>
              <input
                type="text"
                name="gestionId"
                inputMode="numeric"
                value={formData.gestionId}
                // Solo dígitos (también al pegar); se guarda como string.
                onChange={(e) => handleGeneralChange({
                  target: { name: 'gestionId', value: limpiarInputConservandoCursor(e.target, soloDigitos) }
                })}
                className="h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </div>

            <div className="flex flex-col gap-1 md:col-span-2">
              <label className="text-etiqueta text-tinta-secundaria">Nombre Completo del Paciente</label>
              <input
                type="text"
                name="nombre"
                value={formData.nombre}
                // MAYÚSCULAS al escribir o pegar, sin mover el cursor. El
                // trim se hace al guardar (GestionesImplantesDetalleView).
                onChange={(e) => handleGeneralChange({
                  target: { name: 'nombre', value: limpiarInputConservandoCursor(e.target, nombreEnMayusculas) }
                })}
                placeholder="Nombre del paciente"
                className="h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-etiqueta text-tinta-secundaria">Convenio</label>
              <CampoMaestroAutocompletar
                catalogo="convenios"
                name="convenio"
                value={formData.convenio}
                onChange={handleGeneralChange}
                className="w-full h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-etiqueta text-tinta-secundaria flex items-center gap-1">
                <ShieldCheck size={11} className="text-slate-400" /> Previsión
              </label>
              <CampoMaestroAutocompletar
                catalogo="previsiones"
                name="prevision"
                value={formData.prevision}
                onChange={handleGeneralChange}
                className="w-full h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-etiqueta text-tinta-secundaria flex items-center gap-1">
                <Stethoscope size={11} className="text-slate-400" /> Médico Tratante
              </label>
              <CampoMaestroAutocompletar
                catalogo="prestadores"
                name="medico"
                value={formData.medico}
                onChange={handleGeneralChange}
                mostrarDetalle={(p) => p.especialidad}
                className="w-full h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </div>
          </div>
          </fieldset>
        </div>

        {formData.bloques[bloqueActivoIndex] && (
          <div className="bg-white dark:bg-gray-800 border border-blue-200/80 dark:border-blue-800/50 rounded-lg p-3 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-gray-700/60 pb-1.5">
              <span className="text-[#2383C2] dark:text-blue-400 flex items-center gap-1.5 text-etiqueta">
                <Building2 size={13} />
                Empresa y Fecha vinculadas a esta Admisión
              </span>
              <span className="text-pequeno tabular-nums bg-blue-50 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200/50 px-2 py-0.5 rounded">
                Bloque {bloqueActivoIndex + 1} de {formData.bloques.length}
              </span>
            </div>

            <fieldset disabled={bloqueado} className={`min-w-0 ${claseBloqueado}`}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-etiqueta text-tinta-secundaria">Empresa / Proveedor</label>
                <EmpresaSelect
                  value={formData.bloques[bloqueActivoIndex].empresa}
                  onChange={(empresaSeleccionada) =>
                    handleBloqueChange(bloqueActivoIndex, 'empresa', empresaSeleccionada.nombre)
                  }
                  placeholder="Seleccionar empresa..."
                  disabled={bloqueado}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-etiqueta text-tinta-secundaria flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <CalendarIcon size={11} className="text-slate-400" /> Fecha Agenda
                  </span>
                  <span className="text-red-500 text-etiqueta">*</span>
                </label>
                <input
                  type="date"
                  value={formData.bloques[bloqueActivoIndex].fecha}
                  onChange={(e) => handleBloqueChange(bloqueActivoIndex, 'fecha', e.target.value)}
                  className={`h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border rounded bg-white dark:bg-gray-900 text-tinta-principal outline-none transition ${erroresFecha[bloqueActivoIndex]
                    ? 'border-red-500 ring-1 ring-red-500/30 bg-red-50/20'
                    : 'border-slate-300 dark:border-gray-600 focus:ring-1 focus:ring-[#2383C2]'
                    }`}
                />
                {erroresFecha[bloqueActivoIndex] && (
                  <span className="text-pequeno text-red-500 flex items-center gap-0.5">
                    <AlertCircle size={9} /> Requerido
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-etiqueta text-tinta-secundaria">Costo ($)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none text-tinta-atenuada">
                    <DollarSign size={11} />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatearMiles(formData.bloques[bloqueActivoIndex].costo)}
                    onChange={(e) => {
                      const soloNumeros = e.target.value.replace(/\D/g, '');
                      handleBloqueChange(bloqueActivoIndex, 'costo', soloNumeros ? Number(soloNumeros) : 0);
                    }}
                    className="w-full h-9 md:h-6.5 pl-5 pr-2 text-subtitulo md:text-pequeno text-tinta-principal border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 focus:ring-1 focus:ring-[#2383C2] outline-none"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>
            </fieldset>
          </div>
        )}

        <div className="bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700/80 rounded-lg shadow-xs overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-gray-800/80 border-b border-slate-200 dark:border-gray-700 flex items-center gap-1.5">
            <Tag size={13} className="text-[#2383C2]" />
            <h3 className="text-etiqueta text-tinta-principal uppercase tracking-wide">
              Clasificación & Estado Operativo
            </h3>
          </div>

          <div className="p-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <fieldset disabled={bloqueado} className={`min-w-0 flex flex-col gap-1 ${claseBloqueado}`}>
              <label className="text-etiqueta text-tinta-secundaria">Estado Operativo</label>
              <div className="relative">
                <select
                  value={normalizarEstadoOperativo(formData.bloques[bloqueActivoIndex]?.estado)}
                  onChange={(e) => handleBloqueChange(bloqueActivoIndex, 'estado', e.target.value)}
                  disabled={!formData.bloques[bloqueActivoIndex]}
                  className="w-full h-9 md:h-6.5 pl-2 pr-6 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none appearance-none disabled:opacity-50"
                >
                  <option value="AGENDADO">AGENDADO</option>
                  <option value="PENDIENTE">PENDIENTE</option>
                  <option value="REVISAR">REVISAR</option>
                  <option value="S/COTIZACION">S/COTIZACION</option>
                  <option value="CARGADO">CARGADO</option>
                  <option value="INCOMPLETO">INCOMPLETO</option>
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1.5 pointer-events-none text-slate-400" />
              </div>
            </fieldset>

            <div className="flex flex-col gap-1">
              <label className="text-etiqueta text-tinta-secundaria">Estado de Informe</label>
              <div className="relative">
                <select
                  name="informe"
                  value={formData.informe}
                  onChange={handleGeneralChange}
                  className={`w-full h-9 md:h-6.5 pl-2 pr-6 text-titulo-seccion md:text-pequeno border rounded focus:ring-1 focus:ring-[#2383C2] outline-none appearance-none ${ESTADO_INFORME_ESTILOS[formData.informe] || ESTADO_INFORME_ESTILO_DEFAULT}`}
                >
                  <option value="PENDIENTE">PENDIENTE</option>
                  <option value="DISPONIBLE">DISPONIBLE</option>
                  <option value="NO APLICA">NO APLICA</option>
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1.5 pointer-events-none text-slate-400" />
              </div>
            </div>

            <fieldset disabled={bloqueado} className={`min-w-0 flex flex-col gap-1 ${claseBloqueado}`}>
              <label className="text-etiqueta text-tinta-secundaria">Atributo</label>
              <input
                type="text"
                name="atributo"
                value={formData.atributo}
                onChange={handleGeneralChange}
                className="h-9 md:h-6.5 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </fieldset>

            <fieldset disabled={bloqueado} className={`min-w-0 flex flex-col gap-1 ${claseBloqueado}`}>
              <label className="text-etiqueta text-tinta-secundaria">Centro/Unidad</label>
              <CentroSelect
                value={formData.centro}
                onChange={(centroSeleccionado) =>
                  handleGeneralChange({ target: { name: 'centro', value: centroSeleccionado.nombre } })
                }
                placeholder="Seleccionar centro..."
                disabled={bloqueado}
              />
            </fieldset>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700/80 rounded-lg shadow-xs overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-gray-800/80 border-b border-slate-200 dark:border-gray-700 flex items-center gap-1.5">
            <FileText size={13} className="text-[#2383C2]" />
            <h3 className="text-etiqueta text-tinta-principal uppercase tracking-wide">
              Observaciones y Detalles Clínicos
            </h3>
          </div>

          <fieldset disabled={bloqueado} className={`min-w-0 ${claseBloqueado}`}>
          <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-etiqueta text-tinta-secundaria">Descripción / Nota Operatoria</label>
              <textarea
                name="descripcion"
                rows={3}
                value={formData.descripcion}
                onChange={handleGeneralChange}
                placeholder="Ingrese detalles técnicos..."
                className="p-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none resize-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="lado-gestion" className="text-etiqueta text-tinta-secundaria">Lado</label>
              <select
                id="lado-gestion"
                name="lado"
                value={formData.lado || 'no_especificado'}
                onChange={handleGeneralChange}
                className="h-9 md:h-7 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              >
                {LADOS.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select>
              <span className="text-pequeno text-tinta-atenuada">Para el Bodymap: tiene prioridad sobre el lado del Maestro de zonas.</span>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="cx-gestion" className="text-etiqueta text-tinta-secundaria">CX</label>
              <CampoCx
                id="cx-gestion"
                value={formData.observacion}
                onChange={(cx) => handleGeneralChange({ target: { name: 'observacion', value: cx } })}
                onPendiente={onCxPendiente}
                className="w-full h-9 md:h-7 px-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="observacion-gestion" className="text-etiqueta text-tinta-secundaria">Observación</label>
              <textarea
                id="observacion-gestion"
                name="observacionAdicional"
                rows={3}
                value={formData.observacionAdicional || ''}
                onChange={(e) => handleGeneralChange({ target: { name: 'observacionAdicional', value: e.target.value.toUpperCase() } })}
                placeholder="Observaciones adicionales..."
                className="p-2 text-subtitulo md:text-pequeno border border-slate-300 dark:border-gray-600 rounded bg-white dark:bg-gray-900 text-tinta-principal focus:ring-1 focus:ring-[#2383C2] outline-none resize-none"
              />
            </div>
          </div>
          </fieldset>
        </div>

      </div>
    </>
  );
});

export default InformacionTab;