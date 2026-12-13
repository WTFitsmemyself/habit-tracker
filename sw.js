const CACHE = 'habit-tracker-v10';
const ASSETS = ['./','./index.html','./styles.css','./app.js','./manifest.json','./icon.svg','./icon-180.png'];

self.addEventListener('install',(e)=>{
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate',(e)=>{
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch',(e)=>{
  if(e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if(url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(e.request);

    const networkPromise = fetch(e.request).then((resp)=>{
      if(resp && resp.ok) cache.put(e.request, resp.clone());
      return resp;
    }).catch(()=>null);

    if(cached){
      networkPromise.catch(()=>{});
      return cached;
    }

    const resp = await networkPromise;
    if(resp) return resp;

    if(e.request.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if(shell) return shell;
    }
    return new Response('Offline', { status: 503, headers: {'Content-Type':'text/plain'} });
  })());
});