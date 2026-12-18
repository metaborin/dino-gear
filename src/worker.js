// This worker is scoped to the new Pages subdirectory, including when installed.
const base = self.registration.scope;
const prefix = 'dino-gear-' + new URL(base).pathname + '-';
const cacheName = prefix + BUILD;
const paths = new Set(FILES.map(path => new URL(path,base).href));
// Posters and lightweight card loops ship with the game. Full-size movies
// for every companion and outfit are loaded on demand or via the family settings.
const expanded=new Set(FILES.filter(f=>/^media\/buddy\d+(?:-(?:silver|gold))?-(idle|equip|roar)\.mp4$/.test(f)));
const movies=new Set([...expanded].map(f=>new URL(f,base).href));
const loading=new Map();
// Copy only byte-identical local media from the previous version. Never
// trust a filename alone, and never delete the previous cache on failure.
async function reuse(file,previous,cache) {
  if (!previous || !MEDIA[file] || !self.crypto?.subtle) return false;
  const url=new URL(file,base).href;
  try {
    const item=await previous.match(url);
    if (!item || item.status!==200) return false;
    const hash=await self.crypto.subtle.digest('SHA-256',await item.clone().arrayBuffer());
    const hex=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    if (hex!==MEDIA[file]) return false;
    await cache.put(url,item);
    return true;
  } catch { return false; }
}
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(cacheName);
    try {
      const last=(await caches.keys()).filter(k=>k.startsWith(prefix) && k!==cacheName).pop();
      const previous=last?await caches.open(last):null;
      // Complete the playable version and preserve previously saved outfit videos.
      for (let n=0; n<FILES.length; n+=6) {
        const batch=FILES.slice(n,n+6);
        const copied=await Promise.all(batch.map(file=>reuse(file,previous,cache)));
        const fresh=batch.filter((file,i)=>!copied[i]&&!expanded.has(file));
        if (fresh.length) await cache.addAll(fresh.map(file=>new Request(new URL(file,base),{cache:'reload'})));
      }
      // Activate a completed update even if an old home tab is still open.
      // The page itself is never reloaded in the middle of an exercise.
      await self.skipWaiting();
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

// Browsers often begin with a 2-byte Range probe. Fetch a full movie once,
// share concurrent requests, then return only the requested slice.
async function movie(cache,url) {
  if (!loading.has(url)) {
    const task=(async()=>{
      const available=await cache.match(url);
      if (available) return available;
      const response=await fetch(new Request(url,{cache:'reload'}));
      if (response.status!==200) throw Error('movie unavailable');
      try { await cache.put(url,response.clone()); }
      catch { /* Limited device storage still permits streaming. */ }
      return response;
    })();
    loading.set(url,task);
    task.then(()=>loading.delete(url),()=>loading.delete(url));
  }
  return (await loading.get(url)).clone();
}
async function prime(files,client) {
  const cache=await caches.open(cacheName);
  const notify=n=>client?.postMessage({kind:'suit-cache',count:n,total:files.length});
  let count=0;
  try {
    for (let i=0;i<files.length;i+=3) {
      await Promise.all(files.slice(i,i+3).map(async file=>{
        const url=new URL(file,base).href;
        await movie(cache,url);
        if (client && !(await cache.match(url))) throw Error('no space');
        count++;
      }));
      notify(count);
    }
  } catch { notify(-1); }
}
self.addEventListener('message',event=>{
  if (event.data?.kind==='save-suits') {
    event.waitUntil(prime([...expanded],event.source));
  } else if (event.data?.kind==='prime-suit' && typeof event.data.stem==='string') {
    const {stem}=event.data;
    const actions=/^buddy\d+$/.test(stem)?['idle','roar']:['equip','idle','roar'];
    const list=actions.map(k=>'media/'+stem+'-'+k+'.mp4');
    if (list.every(file=>expanded.has(file))) event.waitUntil(prime(list));
  }
});

// Reply with byte ranges for iOS and other browsers that probe cached audio/video.
async function fromCache(request,url) {
  const cache=await caches.open(cacheName);
  let cached=await cache.match(url);
  if (!cached && movies.has(url)) {
    try { cached=await movie(cache,url); }
    catch { return new Response(null,{status:503}); }
  }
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
