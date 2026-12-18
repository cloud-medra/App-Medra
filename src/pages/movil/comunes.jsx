import { ArrowLeft } from 'lucide-react';

// Piezas comunes de la app del celular: encabezado de cada flujo, mensaje
// de la última lectura y estilos de campos y botones (grandes, para el dedo).

export const CAMPO = 'h-11 px-2 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-normal text-tinta-principal outline-none focus:border-[#2383C2] disabled:opacity-60';
export const BOTON_PRIMARIO = 'h-12 px-4 rounded-lg bg-[#2383C2] text-white text-subtitulo flex items-center justify-center gap-2 disabled:opacity-50';
export const BOTON_SECUNDARIO = 'h-12 px-4 rounded-lg border border-gray-300 dark:border-gray-600 text-tinta-principal text-subtitulo flex items-center justify-center gap-2 disabled:opacity-50';
export const ETIQUETA = 'text-pequeno uppercase text-tinta-secundaria';

export const Encabezado = ({ titulo, onVolver, derecha = null }) => (
  <div className="flex items-center gap-2 mb-3">
    <button type="button" onClick={onVolver} aria-label="Volver" className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700"><ArrowLeft size={20} /></button>
    <h2 className="text-titulo-seccion text-tinta-principal flex-1">{titulo}</h2>
    {derecha}
  </div>
);

const COLORES = {
  ok: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800',
  error: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-200 dark:border-red-800',
  aviso: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800',
};

// senal: { tipo: 'ok' | 'error' | 'aviso', mensaje }
export const Senal = ({ senal }) => (senal?.mensaje
  ? <p role="status" className={`px-3 py-2 rounded-lg border text-secundario ${COLORES[senal.tipo] || COLORES.aviso}`}>{senal.mensaje}</p>
  : null);

// Cantidad con botones − / + grandes y el número editable.
export const Contador = ({ valor, onCambio, deshabilitado = false, min = 0, max = 99999 }) => {
  const n = Number(valor) || 0;
  return (
    <div className="flex items-center gap-1">
      <button type="button" disabled={deshabilitado || n <= min} onClick={() => onCambio(String(Math.max(min, n - 1)))} className="h-10 w-10 rounded-lg border border-gray-300 dark:border-gray-600 text-subtitulo disabled:opacity-40">−</button>
      <input
        value={valor}
        onChange={(e) => onCambio(e.target.value.replace(/[^\d]/g, ''))}
        inputMode="numeric"
        disabled={deshabilitado}
        className="h-10 w-14 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-center text-numero-tabla"
        aria-label="Cantidad"
      />
      <button type="button" disabled={deshabilitado || n >= max} onClick={() => onCambio(String(Math.min(max, n + 1)))} className="h-10 w-10 rounded-lg border border-gray-300 dark:border-gray-600 text-subtitulo disabled:opacity-40">+</button>
    </div>
  );
};
