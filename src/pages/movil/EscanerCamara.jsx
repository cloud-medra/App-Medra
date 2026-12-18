import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Keyboard } from 'lucide-react';

// Lector de códigos de barra con la cámara trasera del celular
// (@zxing/browser, se carga solo al abrir la cámara) y campo para escribir el
// código a mano. Cada lectura va a `onLectura(texto)`, igual que la pistola
// en el computador (la pantalla la pasa por identificarLectura).
//
// La misma lectura repetida dentro de 1,5 s se ignora: la cámara lee el
// mismo código varias veces por segundo mientras está a la vista. Al leer,
// vibra y suena un pitido corto (si el teléfono lo permite).

const PAUSA_MISMO_CODIGO = 1500;

const pitido = () => {
  try {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    const ctx = new Contexto();
    const osc = ctx.createOscillator();
    osc.frequency.value = 1200;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
    osc.onended = () => ctx.close();
  } catch { /* sin audio: no importa */ }
};

const EscanerCamara = ({ onLectura, deshabilitado = false, placeholder = 'Escanea o escribe el código' }) => {
  const videoRef = useRef(null);
  const controlesRef = useRef(null);
  const ultimaRef = useRef({ texto: '', ms: 0 });
  const onLecturaRef = useRef(onLectura);
  const [activa, setActiva] = useState(false);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState('');

  useEffect(() => { onLecturaRef.current = onLectura; }, [onLectura]);
  // La cámara se apaga al deshabilitar (ej. mientras se guarda).
  const encendida = activa && !deshabilitado;

  useEffect(() => {
    if (!encendida) return undefined;
    let cancelado = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelado) return;
        const lector = new BrowserMultiFormatReader();
        const controles = await lector.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          videoRef.current,
          (resultado) => {
            if (!resultado) return;
            const leido = resultado.getText();
            const ahora = Date.now();
            if (leido === ultimaRef.current.texto && ahora - ultimaRef.current.ms < PAUSA_MISMO_CODIGO) return;
            ultimaRef.current = { texto: leido, ms: ahora };
            navigator.vibrate?.(80);
            pitido();
            onLecturaRef.current(leido);
          },
        );
        if (cancelado) controles.stop();
        else controlesRef.current = controles;
      } catch (e) {
        if (cancelado) return;
        setError(e?.name === 'NotAllowedError'
          ? 'No hay permiso para usar la cámara. Actívalo en los ajustes del navegador para este sitio.'
          : 'No se pudo abrir la cámara. Escribe el código a mano.');
        setActiva(false);
      }
    })();
    return () => {
      cancelado = true;
      controlesRef.current?.stop();
      controlesRef.current = null;
    };
  }, [encendida]);

  const enviar = (e) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setTexto('');
    onLectura(t);
  };

  return (
    <div className="flex flex-col gap-2">
      {encendida && (
        <div className="relative rounded-lg overflow-hidden bg-black aspect-[4/3]">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-red-500/80 pointer-events-none" />
        </div>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => { setError(''); setActiva(!encendida); }}
          disabled={deshabilitado}
          className={`h-12 px-4 rounded-lg flex items-center gap-2 text-subtitulo disabled:opacity-50 ${encendida ? 'bg-gray-200 dark:bg-gray-700 text-tinta-principal' : 'bg-[#2383C2] text-white'}`}
        >
          {encendida ? <><CameraOff size={18} /> Cerrar</> : <><Camera size={18} /> Cámara</>}
        </button>
        <form onSubmit={enviar} className="flex-1 flex gap-1">
          <label className="flex-1 flex items-center gap-1 h-12 px-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900">
            <Keyboard size={16} className="text-tinta-atenuada shrink-0" />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              disabled={deshabilitado}
              placeholder={placeholder}
              autoCapitalize="characters"
              autoCorrect="off"
              className="w-full bg-transparent outline-none text-normal text-tinta-principal"
            />
          </label>
          <button type="submit" disabled={deshabilitado || !texto.trim()} className="h-12 px-3 rounded-lg border border-[#2383C2] text-[#2383C2] text-etiqueta disabled:opacity-40">OK</button>
        </form>
      </div>
      {error && <p className="text-secundario text-red-600">{error}</p>}
    </div>
  );
};

export default EscanerCamara;
