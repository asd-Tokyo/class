/* Same-origin isolation for the optional multi-thread browser inference.
   Scope: this LexiQuest directory only. No tracking, background downloads or cache interception. */
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const r=await fetch(event.request);
  if(!r||r.type==='opaque'||r.type==='opaqueredirect'||r.status===0)return r;
  const headers=new Headers(r.headers);
  headers.set('Cross-Origin-Opener-Policy','same-origin');headers.set('Cross-Origin-Embedder-Policy','require-corp');
  headers.set('Cross-Origin-Resource-Policy','same-origin');
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers});
 })());
});
