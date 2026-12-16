const key='petal-counter-VERSION', assets=/*ASSETS*/
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('petal-counter-')&&k!==key).map(k=>caches.delete(k))))]))
self.onfetch=e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin||!assets.includes(url.pathname))return
  e.respondWith(caches.open(key).then(c=>c.match(url.pathname)).then(r=>r||fetch(e.request)))
}

self.addEventListener("push", event => {
  const update = event.data?.json()
  const title = { start: "New trading day", close: "Day closed", reopen: "Day reopened" }[update?.action]
  if (!title) return
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true })
    for (const page of windows) page.postMessage({ type: "day-change" })
    const date = new Date(update.date + "T12:00:00").toLocaleDateString("en-GB", {day:"numeric", month:"short", year:"numeric"})
    await self.registration.showNotification(title, {
      body: date + " · Family sync",
      tag: "tpa-day-" + update.rev,
    })
  })())
})
self.addEventListener("notificationclick", event => {
  event.notification.close()
  event.waitUntil((async () => {
    const pages = await clients.matchAll({type:"window", includeUncontrolled:true})
    if (!pages.length) return clients.openWindow("/")
    pages[0].postMessage({type:"day-change"})
    return pages[0].focus()
  })())
})
