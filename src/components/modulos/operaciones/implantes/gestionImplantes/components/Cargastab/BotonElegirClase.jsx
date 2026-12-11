import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Tag } from 'lucide-react';
import { useDropdownFlotante } from '../../../../../../../hooks/useDropdownFlotante';
import { CLASES_CODIGO } from '../../../../../maestros/shared/codigos/clasesCodigo';

// Acción "Elegir clase" de una línea sin clase. El menú va en un portal: la tabla
// recorta lo que se sale de sus bordes.
export const BotonElegirClase = ({ referencia, deshabilitado = false, onElegir }) => {
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback(() => setAbierto(false), []);
  const { anclaRef, panelRef, estilo } = useDropdownFlotante({ abierto, cerrar, alturaMax: 190 });

  return (
    <span ref={anclaRef} className="inline-flex">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        disabled={deshabilitado}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={`Elegir clase de ${referencia}`}
        title={deshabilitado ? 'Bloqueado: ya imputado' : 'Sin clase: elegir clase'}
        className="text-orange-600 hover:text-orange-800 transition p-1 md:p-0.5 rounded hover:bg-orange-50 dark:hover:bg-orange-950/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
      >
        <Tag size={13} />
      </button>
      {abierto && createPortal(
        <div ref={panelRef} style={estilo} role="menu" aria-label="Clase"
          className="w-36 overflow-y-auto bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700 rounded shadow-lg z-[1000]">
          <div className="px-2.5 py-1 text-pequeno text-tinta-atenuada uppercase border-b border-slate-100 dark:border-gray-700/50">Clase</div>
          {CLASES_CODIGO.map((clase) => (
            <button key={clase} type="button" role="menuitem"
              onClick={() => { setAbierto(false); onElegir(clase); }}
              className="block w-full text-left px-2.5 py-2 md:py-1.5 text-pequeno text-tinta-principal hover:bg-slate-100 dark:hover:bg-gray-700/60">
              {clase}
            </button>
          ))}
        </div>,
        document.body
      )}
    </span>
  );
};

export default BotonElegirClase;
