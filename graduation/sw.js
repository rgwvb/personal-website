// Cache only public, versioned graduation application files. Never intercept API calls.
const CACHE='aeust-graduation-pwa-v18',PREFIX='aeust-graduation-pwa-',ROOT=new URL('./',self.location.href);
const PUBLIC=['','index.html','app.html','privacy.html','manifest.webmanifest','analytics.js','hub-core.js','hub-ui.js','hub.css','theme.css','cloud-core.js','cloud-ui.js','firebase-cloud.js','pwa.js','icons/icon-192.png','icons/icon-512.png','icons/apple-touch.png'];
const urls=new Set(PUBLIC.map(x=>new URL(x,ROOT).href));
const SDK_PREFIX='https://www.gstatic.com/firebasejs/13.5.1/';
const SDK=['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(x=>SDK_PREFIX+x);
function publicKey(req){
 if(req.method!=='GET'||req.headers.has('authorization'))return null;
 const u=new URL(req.url);
 // No arbitrary query or account-specific resources: only known static paths and cache busters.
 if(u.origin===ROOT.origin){
  if([...u.searchParams.keys()].some(k=>!['v','view'].includes(k)))return null;
  u.search='';u.hash='';
  if(urls.has(u.href))return u.href;
 }
 if(req.destination==='script'&&u.href.startsWith(SDK_PREFIX)&&!u.search&&/^[\w.-]+\.js$/.test(u.href.slice(SDK_PREFIX.length)))return u.href;
 return null;
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);
  await cache.addAll(PUBLIC.map(x=>new Request(new URL(x,ROOT),{cache:'reload'})));
  // Optional public SDK resources: failure must not prevent guest offline mode.
  await Promise.allSettled(SDK.map(x=>cache.add(new Request(x,{mode:'cors',cache:'reload'}))));
 })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const key=publicKey(event.request);if(!key)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(event.request);
   if(response.ok&&response.type!=='opaque'&&!response.redirected){try{await cache.put(key,response.clone())}catch{/* Keep the network response even if storage is full. */}}
   if(response.ok)return response;
   return await cache.match(key)||response;
  }catch(e){return await cache.match(key)||Response.error()}
 })());
});
