// Permite usar la app sin cobertura. Subir VERSION cada vez que se cambie un archivo.
const VERSION = 'calidad-27';
const ARCHIVOS = ['./', 'index.html', 'style.css', 'app.js', 'datos.js', 'catalogo-datos.js', 'reglas.js', 'db.js', 'pdf.js', 'config.js', 'nube.js', 'i18n.js', 'panel.js', 'buscador.js', 'produccion.js', 'elaboracion.js', 'hoja.js', 'personal.js',
  'manifest.webmanifest', 'logo_hg.png', 'logo_sgm.png', 'icono-192.png', 'icono-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
