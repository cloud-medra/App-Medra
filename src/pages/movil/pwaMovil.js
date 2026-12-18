// Instalación de la app del celular: en /movil se usa su propio manifest
// (public/movil.webmanifest: nombre "Medra Bodega", inicio y alcance /movil)
// y se registra un service worker mínimo (public/sw-movil.js, sin caché),
// que es lo que pide el navegador para ofrecer "Instalar app". El resto del
// sistema sigue con site.webmanifest y sin service worker.

export const prepararAppMovil = () => {
  const enlace = document.querySelector('link[rel="manifest"]');
  const anterior = enlace?.getAttribute('href') || null;
  if (enlace) enlace.setAttribute('href', '/movil.webmanifest');
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw-movil.js', { scope: '/movil' }).catch(() => { /* sin instalación: la app funciona igual */ });
  }
  return () => { if (enlace && anterior) enlace.setAttribute('href', anterior); };
};

// Evento "beforeinstallprompt" (Chrome en Android): se guarda para mostrar
// un botón "Instalar". En iPhone no existe: se instala con Compartir →
// "Agregar a inicio".
export const escucharInstalacion = (alPoderInstalar) => {
  const manejar = (e) => { e.preventDefault(); alPoderInstalar(e); };
  window.addEventListener('beforeinstallprompt', manejar);
  return () => window.removeEventListener('beforeinstallprompt', manejar);
};

export const esAppInstalada = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
export const esIphone = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent);
