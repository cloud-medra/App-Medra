import { useState, useRef, useEffect, useId, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { useCatalogo } from '../../../../../hooks/useCatalogo';
import { useDropdownFlotante } from '../../../../../hooks/useDropdownFlotante';
import { filtrarSugerencias, normalizarTexto } from './sugerenciasMaestro';

// Campo de texto con sugerencias de un maestro, para Convenio (convenios),
// Previsión (previsiones) y Médico Tratante (prestadores) en la pestaña
// Información de Implantes y Hemodinamia.
//  - Sigue siendo texto libre: lo sincronizado desde Reporte Info no siempre
//    coincide con el maestro y se conserva tal cual. Las sugerencias solo
//    ayudan a escribir; si falta uno, se agrega en Maestros y aparece aquí
//    (Maestros → Convenios/Previsiones/Prestadores actualizan esta copia).
//  - El maestro se lee recién al enfocar el campo (una vez por sesión,
//    compartido con el resto de la app vía catalogosStore).
//  - Flechas para moverse, Enter elige, Escape cierra.
// `onChange` recibe un evento { target: { name, value } } igual que un input.
const CampoMaestroAutocompletar = ({
  catalogo,
  name,
  value,
  onChange,
  disabled = false,
  placeholder = 'Escribe para buscar...',
  mostrarDetalle,
  className = '',
}) => {
  const [usado, setUsado] = useState(false);
  const { datos, cargando } = useCatalogo(catalogo, { habilitado: usado });
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const inputRef = useRef(null);
  const listaRef = useRef(null);
  const listboxId = useId();
  const cerrar = useCallback(() => setAbierto(false), []);
  const { anclaRef, panelRef, estilo } = useDropdownFlotante({ abierto, cerrar, alturaMax: 260, anchoIgual: true });

  const sugerencias = abierto ? filtrarSugerencias(datos, value) : [];
  const valorNormalizado = normalizarTexto(value);

  useEffect(() => {
    if (!abierto) return;
    listaRef.current?.children[activo]?.scrollIntoView({ block: 'nearest' });
  }, [abierto, activo]);

  const emitir = (valor) => onChange({ target: { name, value: valor } });

  const abrir = () => {
    if (disabled) return;
    setUsado(true);
    setActivo(0);
    setAbierto(true);
  };

  const elegir = (registro) => {
    emitir(registro.nombre);
    setAbierto(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (!abierto) {
      if (e.key === 'ArrowDown') { e.preventDefault(); abrir(); }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActivo(i => Math.min(i + 1, sugerencias.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActivo(i => Math.max(i - 1, 0));
        break;
      case 'Enter':
        // preventDefault también evita que Enter envíe un formulario.
        if (sugerencias[activo]) { e.preventDefault(); elegir(sugerencias[activo]); }
        break;
      case 'Escape':
        e.preventDefault();
        setAbierto(false);
        break;
      case 'Tab':
        setAbierto(false);
        break;
      default:
    }
  };

  return (
    <div className="relative w-full" ref={anclaRef}>
      <input
        ref={inputRef}
        type="text"
        name={name}
        value={value ?? ''}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={abierto}
        aria-controls={abierto ? listboxId : undefined}
        aria-activedescendant={abierto && sugerencias[activo] ? `${listboxId}-${activo}` : undefined}
        placeholder={placeholder}
        onFocus={abrir}
        onClick={() => { if (!abierto) abrir(); }}
        onChange={(e) => {
          emitir(e.target.value);
          setActivo(0);
          if (!abierto) abrir();
        }}
        onKeyDown={handleKeyDown}
        className={className}
      />

      {abierto && createPortal(
        <div
          ref={panelRef}
          style={estilo}
          className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-[1000] flex flex-col overflow-hidden"
        >
          <ul id={listboxId} role="listbox" ref={listaRef} className="flex-1 min-h-0 overflow-y-auto text-secundario">
            {cargando ? (
              <li className="px-2 py-2 text-center text-tinta-atenuada text-pequeno">Cargando...</li>
            ) : sugerencias.length > 0 ? (
              sugerencias.map((registro, i) => {
                const seleccionado = normalizarTexto(registro.nombre) === valorNormalizado;
                const detalle = mostrarDetalle?.(registro);
                return (
                  <li
                    key={registro.id}
                    id={`${listboxId}-${i}`}
                    role="option"
                    aria-selected={seleccionado}
                    // mousedown en vez de click: el input no alcanza a perder el foco.
                    onMouseDown={(e) => { e.preventDefault(); elegir(registro); }}
                    onMouseEnter={() => setActivo(i)}
                    className={`px-2 py-2.5 md:py-1.5 flex items-center justify-between cursor-pointer ${
                      i === activo ? 'bg-gray-100 dark:bg-gray-700/60' : ''
                    } ${seleccionado ? 'text-[#2383C2]' : 'text-tinta-principal'}`}
                  >
                    <div className="flex flex-col truncate">
                      <span className="truncate">{registro.nombre}</span>
                      {detalle && <span className="text-pequeno text-tinta-atenuada truncate">{detalle}</span>}
                    </div>
                    {seleccionado && <Check size={12} className="text-[#2383C2] shrink-0 ml-1" />}
                  </li>
                );
              })
            ) : (
              <li className="px-2 py-2 text-center text-tinta-atenuada text-pequeno">
                Sin coincidencias en el maestro: se guardará lo escrito.
              </li>
            )}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
};

export default CampoMaestroAutocompletar;
