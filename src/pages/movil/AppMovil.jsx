import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, PackagePlus, Download, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useUser } from '../../context/UserContext';
import { useTheme } from '../../context/ThemeContext';
import { useGranularPermission } from '../../hooks/useGranularPermission';
import { cerrarSesion } from '../../utils/cerrarSesion';
import logoMedraClaro from '../../assets/logo/medra-logo-claro.svg';
import logoMedraOscuro from '../../assets/logo/medra-logo-oscuro.svg';
import { opcionesPermitidas, destinosPermitidos, LOGIN_DESDE_MOVIL } from './movil';
import { prepararAppMovil, escucharInstalacion, esAppInstalada, esIphone } from './pwaMovil';
import IngresoMovil from './IngresoMovil';
import EgresoMovil from './EgresoMovil';
import DestinoMovil from './DestinoMovil';

// App del celular (/movil, instalable desde el navegador como "Medra
// Bodega"): Ingreso, Egreso, Inventario y Reponer de áreas y cajas, con la
// cámara como lector de códigos. Usa las mismas Cloud Functions y permisos
// que el computador; cada usuario ve solo las opciones que tiene permitidas.
// No lee datos al abrir: cada flujo lee lo suyo (catálogos en memoria y lo
// que se escanea).

const ICONOS = { ingreso: ArrowDownToLine, egreso: ArrowUpFromLine, inventario: ClipboardCheck, reponer: PackagePlus };

const AppMovil = () => {
  const { userData } = useUser();
  const { oscuro, alternarOscuro } = useTheme();
  const { hasPermission } = useGranularPermission();
  const [vista, setVista] = useState(null);
  const [instalacion, setInstalacion] = useState(null);
  const instalada = esAppInstalada();

  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = 'Medra Bodega';
    const restaurar = prepararAppMovil();
    const dejar = escucharInstalacion(setInstalacion);
    return () => { document.title = tituloAnterior; restaurar(); dejar(); };
  }, []);

  const opciones = useMemo(() => (userData?.tipoUsuario === 'externo' ? [] : opcionesPermitidas(hasPermission)), [userData, hasPermission]);
  const destinos = (accion) => destinosPermitidos(hasPermission, accion);

  const instalar = async () => {
    if (!instalacion) return;
    instalacion.prompt();
    await instalacion.userChoice.catch(() => null);
    setInstalacion(null);
  };

  const salir = async () => {
    try { await cerrarSesion(LOGIN_DESDE_MOVIL); } catch (e) { console.error('Error al cerrar sesión:', e); }
  };

  const volver = () => setVista(null);
  let contenido = null;
  if (vista === 'ingreso') contenido = <IngresoMovil onVolver={volver} />;
  else if (vista === 'egreso') contenido = <EgresoMovil onVolver={volver} />;
  else if (vista === 'inventario' || vista === 'reponer') {
    contenido = <DestinoMovil key={vista} modo={vista} claves={destinos(vista)} onVolver={volver} puedeReponer={(clave) => destinos('reponer').includes(clave)} />;
  }

  return (
    <div className="min-h-[100dvh] bg-gray-50 dark:bg-gray-900 text-normal text-tinta-principal">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-gray-800/95 backdrop-blur border-b border-gray-200 dark:border-gray-700 px-3 h-14 flex items-center justify-between">
        <button type="button" onClick={volver} className="flex items-center gap-2" aria-label="Inicio">
          <img src={oscuro ? logoMedraOscuro : logoMedraClaro} alt="Medra" className="h-7" />
          <span className="text-subtitulo text-[#2383C2]">Bodega</span>
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={alternarOscuro} aria-label={oscuro ? 'Modo claro' : 'Modo oscuro'} className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700">{oscuro ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button type="button" onClick={salir} aria-label="Cerrar sesión" className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700"><LogOut size={18} /></button>
        </div>
      </header>

      <main className="max-w-xl mx-auto p-3 pb-10">
        {contenido || (
          <div className="flex flex-col gap-3">
            <p className="text-secundario text-tinta-secundaria">Hola, {userData?.nombreCompleto || userData?.nombre || ''}. ¿Qué vas a hacer?</p>
            {opciones.length === 0 && (
              <p className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800">
                No tienes permisos de Bodega para usar esta app. Pide que te asignen Ingreso, Egreso, Stock por área o Cajas.
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              {opciones.map((o) => {
                const Icono = ICONOS[o.id];
                return (
                  <button key={o.id} type="button" onClick={() => setVista(o.id)} className="aspect-square rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col items-center justify-center gap-2 p-3 active:scale-[0.98] transition-transform">
                    <span className="h-14 w-14 rounded-full bg-[#2383C2]/10 text-[#2383C2] flex items-center justify-center"><Icono size={28} /></span>
                    <span className="text-titulo-seccion">{o.etiqueta}</span>
                    <span className="text-pequeno text-tinta-secundaria text-center">{o.detalle}</span>
                  </button>
                );
              })}
            </div>
            {!instalada && instalacion && (
              <button type="button" onClick={instalar} className="h-12 rounded-lg border border-[#2383C2] text-[#2383C2] text-subtitulo flex items-center justify-center gap-2"><Download size={18} /> Instalar app en este teléfono</button>
            )}
            {!instalada && !instalacion && esIphone() && (
              <p className="text-pequeno text-tinta-secundaria text-center">Para instalarla en el iPhone: botón Compartir de Safari → “Agregar a inicio”.</p>
            )}
            <a href="/plataforma" className="text-pequeno text-tinta-secundaria flex items-center justify-center gap-1 mt-4"><Monitor size={12} /> Ir a la versión de computador</a>
          </div>
        )}
      </main>
    </div>
  );
};

export default AppMovil;
