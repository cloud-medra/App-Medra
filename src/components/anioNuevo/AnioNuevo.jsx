// Decoración de Año Nuevo (header, sidebar y login). Solo se muestra en la
// temporada (26 de diciembre al 6 de enero, ver esTemporadaAnioNuevo): fuera
// de ella los componentes no dibujan nada, así que no hay que quitarlos a mano.
// Todo es decorativo (aria-hidden, sin clics) y las animaciones se apagan con
// prefers-reduced-motion (estilos en index.css, sección "Año Nuevo").

// Desde el 26 de diciembre hasta el 6 de enero, inclusive.
export const esTemporadaAnioNuevo = (fecha = new Date()) => {
  const mes = fecha.getMonth();
  const dia = fecha.getDate();
  return (mes === 11 && dia >= 26) || (mes === 0 && dia <= 6);
};

// Año que se celebra: en diciembre el siguiente, en enero el actual.
export const anioCelebrado = (fecha = new Date()) =>
  fecha.getMonth() === 11 ? fecha.getFullYear() + 1 : fecha.getFullYear();

const COLORES_CONFETI = ['#FFD54F', '#FFFFFF', '#F5B301', '#CFD8E6', '#F48FB1'];

// Estrella de cuatro puntas, usada en los destellos y en los colgantes.
const Estrella = ({ className = '', style }) => (
  <svg viewBox="0 0 24 24" className={className} style={style}>
    <path d="M12 0 C12.8 7.6 16.4 11.2 24 12 C16.4 12.8 12.8 16.4 12 24 C11.2 16.4 7.6 12.8 0 12 C7.6 11.2 11.2 7.6 12 0 Z" fill="currentColor" />
  </svg>
);

// Posición (%) y tamaño (px) de los destellos: irregulares a propósito, para
// que no parezcan una fila de ampolletas.
const DESTELLOS = [
  [4, 9], [13, 13], [21, 8], [33, 11], [42, 8], [54, 14], [63, 9], [72, 11], [84, 8], [93, 13],
];
// Colgantes: posición (%), largo del hilo (px), tamaño (px) y forma. Más
// cortos en el centro de cada mitad, donde van el logo y el título.
const COLGANTES = [
  [3, 48, 18, 'estrella'], [7.5, 22, 20, 'esfera'], [12, 12, 13, 'estrella'], [17, 14, 16, 'esfera'],
  [25, 12, 14, 'estrella'], [33, 12, 18, 'esfera'], [40, 40, 16, 'estrella'], [45, 20, 20, 'esfera'],
  [54, 14, 14, 'estrella'], [63, 10, 18, 'esfera'], [73, 14, 15, 'estrella'], [83, 10, 16, 'esfera'],
  [92, 34, 16, 'estrella'], [96.5, 18, 20, 'esfera'],
];

// Cinta dorada en el borde de un contenedor `relative`, con un brillo que la
// recorre y destellos. Con `colgantes` (login) cuelgan de ella estrellas y
// esferas; en el header no, porque taparían el contenido de la pantalla.
export const CintaDorada = ({ colgantes = false, className = '' }) => {
  if (!esTemporadaAnioNuevo()) return null;
  return (
    <div aria-hidden="true" className={`anio-nuevo-cinta pointer-events-none ${className}`}>
      <div className="anio-nuevo-cinta-linea"><span className="anio-nuevo-cinta-brillo" /></div>
      {!colgantes && DESTELLOS.map(([left, tamano], i) => (
        <Estrella
          key={left}
          className="anio-nuevo-destello"
          style={{
            left: `${left}%`,
            width: tamano,
            height: tamano,
            margin: `${-tamano / 2}px 0 0 ${-tamano / 2}px`,
            animationDelay: `-${(i * 1.7) % 4}s`,
          }}
        />
      ))}
      {colgantes && COLGANTES.map(([left, largo, tamano, forma], i) => (
        <span
          key={left}
          className="anio-nuevo-colgante"
          style={{ left: `${left}%`, animationDelay: `-${(i * 1.1) % 5}s` }}
        >
          <span className="anio-nuevo-hilo" style={{ height: largo }} />
          {forma === 'estrella'
            ? <Estrella className="anio-nuevo-estrella" style={{ width: tamano, height: tamano }} />
            : <span className="anio-nuevo-esfera" style={{ width: tamano, height: tamano }} />}
        </span>
      ))}
    </div>
  );
};

// Gorro de fiesta (cono con pompón) para poner sobre una esquina del logo (el
// padre debe ser `relative`).
export const GorroFiesta = ({ className = '' }) => {
  if (!esTemporadaAnioNuevo()) return null;
  return (
    <svg aria-hidden="true" viewBox="0 0 40 32" className={`pointer-events-none ${className}`}>
      <path d="M20 5 L31 28 Q20 32 9 28 Z" fill="#4A6FD4" />
      <path d="M16.2 13 L25.7 17 L27.8 21.3 L14.1 17.3 Z" fill="#F5B301" />
      <path d="M12.2 21.3 L29.8 25.5 L31 28 Q29 28.8 26.5 29.4 L10.6 24.7 Z" fill="#F5B301" />
      <circle cx="20" cy="5" r="4" fill="#FFE08A" stroke="#C49A2C" strokeWidth="0.8" />
    </svg>
  );
};

// Confeti cayendo sobre un contenedor `relative overflow-hidden`. Las
// posiciones salen de una fórmula fija (no aleatoria) para que no cambien
// entre renders.
export const Confeti = ({ cantidad = 24, className = '' }) => {
  if (!esTemporadaAnioNuevo()) return null;
  return (
    <div aria-hidden="true" className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {Array.from({ length: cantidad }, (_, i) => (
        <span
          key={i}
          className="anio-nuevo-confeti"
          style={{
            left: `${(i * 37) % 100}%`,
            width: 4 + (i % 3),
            height: i % 4 === 0 ? 4 + (i % 3) : 8 + (i % 3),
            borderRadius: i % 4 === 0 ? '9999px' : '1px',
            background: COLORES_CONFETI[i % COLORES_CONFETI.length],
            animationDuration: `${7 + ((i * 3) % 7)}s`,
            animationDelay: `-${(i * 1.3) % 12}s`,
            '--deriva': `${((i % 3) - 1) * 18}px`,
            '--giro': `${i % 2 ? 540 : -540}deg`,
          }}
        />
      ))}
    </div>
  );
};

const FUEGOS = [
  { left: '78%', top: '16%', tamano: 130, color: '#FFD54F', retraso: 0 },
  { left: '14%', top: '46%', tamano: 100, color: '#FFFFFF', retraso: 1.3 },
  { left: '88%', top: '58%', tamano: 90, color: '#F8BBD0', retraso: 2.4 },
];
const RAYOS = Array.from({ length: 12 }, (_, i) => i * 30);

// Fuegos artificiales que estallan por turnos sobre un contenedor `relative`.
export const FuegosArtificiales = ({ className = '' }) => {
  if (!esTemporadaAnioNuevo()) return null;
  return (
    <div aria-hidden="true" className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {FUEGOS.map(({ left, top, tamano, color, retraso }) => (
        <svg
          key={left}
          viewBox="-50 -50 100 100"
          className="anio-nuevo-fuego"
          style={{
            left,
            top,
            width: tamano,
            height: tamano,
            margin: `${-tamano / 2}px 0 0 ${-tamano / 2}px`,
            animationDelay: `${retraso}s`,
          }}
        >
          {RAYOS.map((angulo, i) => (
            <g key={angulo} transform={`rotate(${angulo})`}>
              <line x1="0" y1="-16" x2="0" y2={i % 2 ? -32 : -40} stroke={color} strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="0" cy={i % 2 ? -38 : -46} r="1.8" fill={color} />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
};

// Tarjeta de saludo para el sidebar (sobre el período abierto). Colapsado,
// solo muestra el ícono.
export const SaludoAnioNuevo = ({ colapsado = false }) => {
  if (!esTemporadaAnioNuevo()) return null;
  if (colapsado) {
    return (
      <div aria-hidden="true" className="flex justify-center py-1 text-xl select-none" title="¡Feliz Año Nuevo!">🎉</div>
    );
  }
  return (
    <div className="relative overflow-hidden rounded-xl border border-amber-300 dark:border-amber-700/60 bg-gradient-to-br from-amber-50 to-slate-100 dark:from-amber-950/40 dark:to-slate-800/60 px-3 py-2">
      <Confeti cantidad={10} className="opacity-50" />
      <div className="relative flex items-center gap-2">
        <span aria-hidden="true" className="text-xl leading-none">🎉</span>
        <div className="min-w-0">
          <p className="text-etiqueta font-semibold text-amber-800 dark:text-amber-300 truncate">¡Feliz Año Nuevo!</p>
          <p className="text-pequeno text-slate-700 dark:text-slate-300 truncate">Próspero {anioCelebrado()}</p>
        </div>
      </div>
    </div>
  );
};
