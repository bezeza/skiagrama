/* Skiagrama offline cache. Change VERSION on every release. */
const VERSION='skiagrama-0.7.1-8d1ab163';
const SHELL=['./','./index.html','./skiagrama.html','./manifest.webmanifest','./icon-96.png','./icon-180.png','./icon-192.png','./icon-512.png','./icon-512-maskable.png','./pamyatka.html'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting();});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    if(r.mode==='navigate'){e.respondWith(caches.match(r,{ignoreSearch:true}).then(c=>c||fetch(r)).catch(()=>caches.match('./index.html')));return;}
    e.respondWith(caches.match(r).then(c=>c||fetch(r)));return;
  }
});
