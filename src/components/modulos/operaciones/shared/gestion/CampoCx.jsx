import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Check, Plus } from 'lucide-react';
import { useCatalogo } from '../../../../../hooks/useCatalogo';
import { useDropdownFlotante } from '../../../../../hooks/useDropdownFlotante';
import { useUser } from '../../../../../context/UserContext';
import { useToast } from '../../../../../context/ToastContext';
import { errorNombreCx, mismaCx, nombreCx } from '../../../../../../functions/cx/nucleo.mjs';
import { agregarCxMaestro } from '../../../maestros/cxMaestros/accionesCx';
import { filtrarSugerencias } from './sugerenciasMaestro';

// Campo CX de una gestión de Implantes: solo acepta valores del Maestro CX. Si lo
// escrito no está, avisa y ofrece ingresarlo ahí mismo.
//  - Lo escrito que no está en el listado queda PENDIENTE: no se emite (el valor
//    guardado sigue siendo el anterior) y se informa con `onPendiente(texto)`, para
//    que la pantalla no guarde sin resolverlo ('' = nada pendiente).
//  - Un valor anterior que no esté en el maestro (texto libre antiguo) se conserva
//    mientras no se edite.
//  - El maestro se lee recién al enfocar el campo (una vez por sesión).
const CampoCx = ({ id, value, onChange, onPendiente, inputRef, disabled = false, className = '' }) => {
  const [usado, setUsado] = useState(false);
  const { datos, cargando, error } = useCatalogo('cx', { habilitado: usado });
  // Texto a medio escribir; null = se muestra `value`.
  const [texto, setTexto] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const [agregando, setAgregando] = useState(false);
  const { userData } = useUser();
  const { showToast } = useToast();
  const refPropia = useRef(null);
  const ref = inputRef || refPropia;
  const listaRef = useRef(null);
  const listboxId = useId();
  const cerrar = useCallback(() => setAbierto(false), []);
  const { anclaRef, panelRef, estilo } = useDropdownFlotante({ abierto, cerrar, alturaMax: 260, anchoIgual: true });

  const pendiente = texto !== null ? nombreCx(texto) : '';
  const coincidente = pendiente ? datos.find((r) => mismaCx(r.nombre, pendiente)) : null;

  const onPendienteRef = useRef(onPendiente);
  useEffect(() => { onPendienteRef.current = onPendiente; });
  useEffect(() => { onPendienteRef.current?.(pendiente); }, [pendiente]);
  useEffect(() => () => onPendienteRef.current?.(''), []);

  // El valor cambió desde fuera (formulario limpiado, otra gestión): lo escrito ya no aplica.
  const [valorPrevio, setValorPrevio] = useState(value);
  if (valorPrevio !== value) {
    setValorPrevio(value);
    setTexto(null);
  }

  // Sin escribir nada se ofrece el listado completo, no solo el valor actual.
  const sugerencias = abierto ? filtrarSugerencias(datos, texto ?? '') : [];
  const errorNombre = pendiente ? errorNombreCx(pendiente) : null;
  const ofrecerAgregar = Boolean(abierto && pendiente && !coincidente && !errorNombre && !cargando && !error);
  const totalOpciones = sugerencias.length + (ofrecerAgregar ? 1 : 0);

  useEffect(() => {
    if (abierto) listaRef.current?.children[activo]?.scrollIntoView?.({ block: 'nearest' });
  }, [abierto, activo]);

  const abrir = () => {
    if (disabled) return;
    setUsado(true);
    setActivo(0);
    setAbierto(true);
  };

  const elegir = (nombre) => {
    setTexto(null);
    setAbierto(false);
    onChange(nombre);
  };

  const agregar = async () => {
    if (agregando || !pendiente) return;
    setAgregando(true);
    try {
      const { nombre, nueva } = await agregarCxMaestro(pendiente, userData);
      showToast(nueva ? `CX "${nombre}" ingresada al listado.` : `La CX "${nombre}" ya estaba en el listado.`, 'success');
      elegir(nombre);
    } catch (err) {
      console.error('Error al ingresar la CX:', err);
      showToast(`No se pudo ingresar la CX: ${err.message}`, 'error');
    } finally {
      setAgregando(false);
    }
  };

  const handleChange = (e) => {
    const escrito = e.target.value.toUpperCase();
    setActivo(0);
    if (!abierto) abrir();
    if (nombreCx(escrito) === '') {
      setTexto(null);
      onChange('');
      return;
    }
    setTexto(escrito);
  };

  // Al salir: si lo escrito es exactamente una CX del listado, queda elegida.
  const handleBlur = () => {
    if (coincidente) elegir(coincidente.nombre);
    else setAbierto(false);
  };

  const handleKeyDown = (e) => {
    if (!abierto) {
      // Con una CX sin resolver, Enter no envía el formulario: muestra las opciones.
      if (e.key === 'ArrowDown' || (e.key === 'Enter' && pendiente)) { e.preventDefault(); abrir(); }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActivo((i) => Math.max(0, Math.min(i + 1, totalOpciones - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // tampoco envía el formulario
      if (sugerencias[activo]) elegir(sugerencias[activo].nombre);
      else if (ofrecerAgregar) agregar();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setTexto(null);
      setAbierto(false);
    }
  };

  return (
    <div className="relative w-full" ref={anclaRef}>
      <input
        ref={ref}
        id={id}
        type="text"
        aria-label="CX"
        value={texto ?? value ?? ''}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={abierto}
        aria-controls={abierto ? listboxId : undefined}
        aria-activedescendant={abierto && totalOpciones > 0 ? `${listboxId}-${activo}` : undefined}
        placeholder="Buscar CX..."
        onFocus={abrir}
        onClick={() => { if (!abierto) abrir(); }}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={className}
      />

      {pendiente && !coincidente && !cargando && !abierto && (
        <span role="alert" className="text-pequeno text-amber-600 dark:text-amber-400 flex flex-wrap items-center gap-x-1.5 mt-0.5">
          <AlertCircle size={10} /> {errorNombre || 'No existe en el listado.'}
          {!errorNombre && (
            <button type="button" onClick={agregar} disabled={agregando} className="text-[#2383C2] hover:underline disabled:opacity-50">Ingresarla</button>
          )}
          <button type="button" onClick={() => setTexto(null)} className="text-tinta-secundaria hover:underline">Descartar</button>
        </span>
      )}

      {abierto && createPortal(
        <div ref={panelRef} style={estilo}
          className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-[1000] flex flex-col overflow-hidden">
          <ul id={listboxId} role="listbox" ref={listaRef} className="flex-1 min-h-0 overflow-y-auto text-secundario">
            {sugerencias.map((r, i) => {
              const elegida = mismaCx(r.nombre, value);
              return (
                <li key={r.id} id={`${listboxId}-${i}`} role="option" aria-selected={elegida}
                  // mousedown en vez de click: el input no alcanza a perder el foco.
                  onMouseDown={(e) => { e.preventDefault(); elegir(r.nombre); }}
                  onMouseEnter={() => setActivo(i)}
                  className={`px-2 py-2.5 md:py-1.5 flex items-center justify-between cursor-pointer ${i === activo ? 'bg-gray-100 dark:bg-gray-700/60' : ''} ${elegida ? 'text-[#2383C2]' : 'text-tinta-principal'}`}>
                  <span className="truncate">{r.nombre}</span>
                  {elegida && <Check size={12} className="shrink-0 ml-1" />}
                </li>
              );
            })}
            {ofrecerAgregar && (
              <li id={`${listboxId}-${sugerencias.length}`} role="option" aria-selected={false}
                onMouseDown={(e) => { e.preventDefault(); agregar(); }}
                onMouseEnter={() => setActivo(sugerencias.length)}
                className={`px-2 py-2.5 md:py-1.5 cursor-pointer border-t border-gray-100 dark:border-gray-700 ${activo === sugerencias.length ? 'bg-gray-100 dark:bg-gray-700/60' : ''}`}>
                {sugerencias.length === 0 && <span className="block text-pequeno text-amber-600 dark:text-amber-400">No existe en el listado</span>}
                <span className="flex items-center gap-1 text-[#2383C2]"><Plus size={12} className="shrink-0" /> Ingresar &quot;{pendiente}&quot;</span>
              </li>
            )}
            {cargando && <li className="px-2 py-2 text-center text-tinta-atenuada text-pequeno">Cargando...</li>}
            {error && <li className="px-2 py-2 text-center text-red-500 text-pequeno">No se pudo cargar el listado.</li>}
            {!cargando && !error && totalOpciones === 0 && (
              <li className="px-2 py-2 text-center text-tinta-atenuada text-pequeno">{errorNombre || 'Escribe la CX para ingresarla.'}</li>
            )}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
};

export default CampoCx;
