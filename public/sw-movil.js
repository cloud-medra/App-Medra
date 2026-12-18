// Service worker de la app del celular (/movil). Existe para que el
// navegador ofrezca "Instalar app"; no guarda nada en caché: la app siempre
// usa la versión publicada y necesita conexión (escribe con Cloud Functions).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()));
