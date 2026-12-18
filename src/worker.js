// This worker is scoped to the new Pages subdirectory, including when installed.
const base = self.registration.scope;
const prefix = 'dino-gear-' + new URL(base).pathname + '-';
const cacheName = prefix + BUILD;
const paths = new Set(FILES.map(path => new URL(path,base).href));
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(cacheName);
    try {
      // Complete the whole version before it can be used offline.
      for (let n=0; n<FILES.length; n+=6) {
        await cache.addAll(FILES.slice(n,n+6).map(file=>new Request(new URL(file,base),{cache:'reload'})));
      }
    } catch (err) {
      await caches.delete(cacheName);
      throw err;
    }
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const former=(await caches.keys()).filter(k=>k.startsWith(prefix) && k!==cacheName);
    await Promise.all(former.map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

// Reply with byte ranges for iOS and other browsers that probe cached audio/video.
async function fromCache(request,url) {
  const cached=await (await caches.open(cacheName)).match(url);
  if (!cached) return fetch(request);
  const range=request.headers.get('range');
  if (!range) return cached;
  const spec=range.match(/^bytes=(\d*)-(\d*)$/i);
  if (!spec || !(spec[1]||spec[2])) return cached;
  const body=await cached.blob();
  const size=body.size;
  const from=spec[1]?Number(spec[1]):Math.max(0,size-Number(spec[2]));
  const to=(spec[1]&&spec[2])?Math.min(size-1,Number(spec[2])):size-1;
  if (from>to) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(body.slice(from,to+1), {
    status:206,headers:{
      'Content-Type':body.type,
      'Content-Length':String(to-from+1),
      'Accept-Ranges':'bytes',
      'Content-Range':'bytes '+from+'-'+to+'/'+size
    }
  });
}
self.addEventListener('fetch',event=>{
  if (event.request.method!=='GET' || !event.request.url.startsWith(base)) return;
  const url=new URL(event.request.url);
  url.search=''; url.hash='';
  const key=url.href===base ? new URL('index.html',base).href : url.href;
  if (paths.has(key)) event.respondWith(fromCache(event.request,key));
});
