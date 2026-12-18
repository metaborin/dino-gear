import test from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import assert from 'node:assert/strict';

const base='https://example.test/dino-gear/';
const mime={mp4:'video/mp4',mp3:'audio/mpeg',html:'text/html',css:'text/css',js:'text/javascript'};

function worker(fail=false,existing=new Map()){
  const fetched=[],copied=[];
  const oldName='dino-gear-/dino-gear/-old';
  const previous={
    async match(url){if (existing.has(url)) return new Response(existing.get(url));}
  };
  const cacheData=new Map();
  const cache={
    async addAll(items){
      for(const item of items){
        assert.ok(item.url.startsWith(base));
        const path=item.url.slice(base.length);
        fetched.push(path);
        if(fail && path==='media/pod.mp4') throw Error('connection lost');
        cacheData.set(item.url,readFileSync('docs/'+path));
      }
    },
    async put(url,res) {
      cacheData.set(url,Buffer.from(await res.arrayBuffer()));
      copied.push(url.slice(base.length));
    },
    async match(url){
      if(!cacheData.has(url)) return undefined;
      return new Response(cacheData.get(url),{headers:{'Content-Type':mime[url.split('.').pop()]||'image/webp'}});
    }
  };
  const store=new Map([['other-app-v2',null],[oldName,previous]]);
  const caches={
    open:async name=>{if(store.has(name))return store.get(name);store.set(name,cache);return cache;},
    keys:async()=>[...store.keys()],
    delete:async name=>store.delete(name)
  };
  const handlers={};
  const activated=[];
  const self={crypto:webcrypto,skipWaiting:async()=>activated.push(cacheData.size),registration:{scope:base},clients:{claim:async()=>{}},addEventListener:(k,cb)=>{handlers[k]=cb;}};
  vm.runInNewContext(readFileSync('docs/sw.js','utf8'),{
    self,caches,URL,Request,Response,fetch:()=>{throw Error('offline');}
  });
  const run=async(type,url,headers)=>{
    let result;
    const set=p=>{result=p;};
    handlers[type]({waitUntil:set,respondWith:set,request:url?new Request(url,{headers}):undefined});
    return result;
  };
  return {cacheData,store,run,activated,fetched,copied};
}

test('installation contains every asset and never removes a different app',async()=>{
  const {run,store,cacheData,activated}=worker();
  await run('install');await run('activate');
  assert.deepEqual(activated,[cacheData.size]);
  assert.ok(store.has('other-app-v2'));
  assert.equal(store.size,2);
  assert.ok(!store.has('dino-gear-/dino-gear/-old'));
  for (const dir of ['media','js']) {
    for(const name of readdirSync('docs/'+dir)) assert.ok(cacheData.has(base+dir+'/'+name),name);
  }
  for(const path of ['index.html','app.webmanifest','icon-192.png','icon-512.png','icon-180.png','world.css','practice.css']) assert.ok(cacheData.has(base+path));
  assert.equal(await (await run('fetch',base+'?from=test')).text(),readFileSync('docs/index.html','utf8'));
  assert.equal(await run('fetch','https://example.test/kyoryu-keisan/'),undefined);
});
test('a broken connection keeps the earlier offline version available',async()=>{
  const {run,store,activated}=worker(true);
  await assert.rejects(run('install'),/connection lost/);
  assert.equal(store.size,2);
  assert.ok(store.has('dino-gear-/dino-gear/-old'));
  assert.deepEqual(activated,[]);
});
test('updates reuse identical assets, fetch a stale movie and ignore other scopes',async()=>{
  const keep='media/rex-idle.mp4',stale='media/buddy17-roar.mp4';
  const data=readFileSync('docs/'+keep);
  const prior=new Map([[base+keep,data],[base+stale,Buffer.from('truncated')],['https://example.test/kyoryu-keisan/'+stale,data]]);
  const {run,cacheData,fetched,copied}=worker(false,prior);
  await run('install');
  assert.deepEqual(copied,[keep]);
  assert.ok(!fetched.includes(keep));
  assert.ok(fetched.includes(stale));
  assert.deepEqual(cacheData.get(base+keep),data);
  assert.deepEqual(cacheData.get(base+stale),readFileSync('docs/'+stale));
  const seek=await run('fetch',base+stale,{Range:'bytes=17-57'});
  assert.equal(seek.status,206);
  assert.deepEqual(Buffer.from(await seek.arrayBuffer()),cacheData.get(base+stale).subarray(17,58));
});
test('video seeks and partial requests work from offline cache',async()=>{
  const {run}=worker();
  await run('install');
  const src=readFileSync('docs/media/rex-idle.mp4');
  const fetchPart=s=>run('fetch',base+'media/rex-idle.mp4',{Range:'bytes='+s});
  for(const [part,start,end] of [['0-1',0,1],['64-215',64,215],['-120',src.length-120,src.length-1],[(src.length-16)+'-',src.length-16,src.length-1]]){
    const r=await fetchPart(part);
    assert.equal(r.status,206);
    assert.equal(r.headers.get('Content-Range'),`bytes ${start}-${end}/${src.length}`);
    assert.equal(r.headers.get('Content-Type'),'video/mp4');
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),src.subarray(start,end+1));
  }
  assert.equal((await fetchPart('99999999-')).status,416);
});
