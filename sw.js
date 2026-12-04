const CACHE = 'fwemu-v102';
const ASSETS = ['./', 'index.html', 'network.html', 'serverroom.html', 'draw.html', 'devices.html', 'styles.css', 'app.js', 'vendors/fortinet.js', 'vendors/paloalto.js', 'vendors/sophos.js', 'vendors/pfsense.js', 'vendors/cisco-asa.js', 'vendors/switches.js', 'vendors/devices.js', 'vendors/devart.js', 'network.js', 'serverroom.js', 'draw.js', 'handson.js', 'handson.html', 'labs.js', 'troubleshoot.js', 'troubleshoot2.js', 'troubleshoot3.js', 'extras.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return; // never cache the AI bridge or other sites
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match('index.html')))
  );
});