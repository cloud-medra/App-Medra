// Decoración navideña (header, sidebar y login). Solo se muestra en la
// temporada (1 de diciembre al 6 de enero, ver esTemporadaNavidad): fuera de
// ella los componentes no dibujan nada, así que no hay que quitarlos a mano.
// Todo es decorativo (aria-hidden, sin clics) y las animaciones se apagan con
// prefers-reduced-motion (estilos en index.css, sección "Navidad").

// Diciembre desde el día 1 hasta el 6 de enero (Reyes), inclusive.
export const esTemporadaNavidad = (fecha = new Date()) => {
  const mes = fecha.getMonth();
  const dia = fecha.getDate();
  return mes === 11 || (mes === 0 && dia <= 6);
};

const COLORES_LUCES = ['#E53935', '#FDD835', '#43A047', '#1E88E5', '#FB8C00'];

// Guirnalda de luces que cuelga del borde inferior de un contenedor
// `relative` (el header). Las ampolletas parpadean desfasadas.
export const GuirnaldaLuces = ({ cantidad = 40, className = '' }) => {
  if (!esTemporadaNavidad()) return null;
  return (
    <div aria-hidden="true" className={`navidad-guirnalda pointer-events-none ${className}`}>
      <svg className="absolute inset-x-0 top-0 w-full h-3" preserveAspectRatio="none" viewBox="0 0 100 10">
        <path d="M0 1 Q 2.5 7 5 1 T 10 1 T 15 1 T 20 1 T 25 1 T 30 1 T 35 1 T 40 1 T 45 1 T 50 1 T 55 1 T 60 1 T 65 1 T 70 1 T 75 1 T 80 1 T 85 1 T 90 1 T 95 1 T 100 1"
          fill="none" stroke="#2E7D32" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative flex justify-between px-1">
        {Array.from({ length: cantidad }, (_, i) => (
          <span
            key={i}
            className="navidad-ampolleta"
            style={{
              '--luz': COLORES_LUCES[i % COLORES_LUCES.length],
              animationDelay: `${(i % 5) * 0.35}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
};

// Gorro de Papá Noel para poner sobre una esquina del logo (el padre debe
// ser `relative`).
export const GorroNavidad = ({ className = '' }) => {
  if (!esTemporadaNavidad()) return null;
  return (
    <svg aria-hidden="true" viewBox="0 0 40 32" className={`pointer-events-none ${className}`}>
      <path d="M6 24 C 8 12, 18 2, 30 6 C 34 7, 36 12, 35 16 L 32 15 C 30 10, 24 10, 22 24 Z" fill="#D32F2F" />
      <path d="M22 24 C 23 16, 26 12, 32 15" fill="none" stroke="#B71C1C" strokeWidth="1" />
      <rect x="3" y="22" width="22" height="7" rx="3.5" fill="#FFFFFF" stroke="#E0E0E0" strokeWidth="0.8" />
      <circle cx="35" cy="17" r="4" fill="#FFFFFF" stroke="#E0E0E0" strokeWidth="0.8" />
    </svg>
  );
};

// Copos de nieve cayendo sobre un contenedor `relative overflow-hidden`.
// Las posiciones salen de una fórmula fija (no aleatoria) para que no
// cambien entre renders.
export const Nieve = ({ cantidad = 24, className = '' }) => {
  if (!esTemporadaNavidad()) return null;
  return (
    <div aria-hidden="true" className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {Array.from({ length: cantidad }, (_, i) => {
        const tamano = 3 + ((i * 7) % 5);
        return (
          <span
            key={i}
            className="navidad-copo"
            style={{
              left: `${(i * 37) % 100}%`,
              width: tamano,
              height: tamano,
              animationDuration: `${7 + ((i * 3) % 7)}s`,
              animationDelay: `-${(i * 1.3) % 12}s`,
              '--deriva': `${((i % 3) - 1) * 18}px`,
            }}
          />
        );
      })}
    </div>
  );
};

// Tarjeta de saludo para el sidebar (sobre el período abierto). Colapsado,
// solo muestra el árbol.
export const SaludoNavidad = ({ colapsado = false }) => {
  if (!esTemporadaNavidad()) return null;
  const anioNuevo = new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  if (colapsado) {
    return (
      <div aria-hidden="true" className="flex justify-center py-1 text-xl select-none" title="¡Felices fiestas!">🎄</div>
    );
  }
  return (
    <div className="relative overflow-hidden rounded-xl border border-red-200 dark:border-red-900/60 bg-gradient-to-br from-red-50 to-green-50 dark:from-red-950/40 dark:to-green-950/40 px-3 py-2">
      <Nieve cantidad={10} className="opacity-70 navidad-nieve-suave" />
      <div className="relative flex items-center gap-2">
        <span aria-hidden="true" className="text-xl leading-none">🎄</span>
        <div className="min-w-0">
          <p className="text-etiqueta font-semibold text-red-700 dark:text-red-300 truncate">¡Felices fiestas!</p>
          <p className="text-pequeno text-green-800 dark:text-green-300 truncate">Próspero {anioNuevo}</p>
        </div>
      </div>
    </div>
  );
};
