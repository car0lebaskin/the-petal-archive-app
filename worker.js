const key='petal-counter-VERSION', assets=/*ASSETS*/
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('petal-counter-')&&k!==key).map(k=>caches.delete(k))))]))
self.onfetch=e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin||!assets.includes(url.pathname))return
  e.respondWith(caches.open(key).then(c=>c.match(url.pathname)).then(r=>r||fetch(e.request)))
}
