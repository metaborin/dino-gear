import test from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const base='https://example.test/dino-gear/';
const mime={mp4:'video/mp4',mp3:'audio/mpeg',html:'text/html',css:'text/css',js:'text/javascript'};

function worker(fail=false){
  const cacheData=new Map();
  const cache={
    async addAll(items){
      for(const item of items){
        assert.ok(item.url.startsWith(base));
        const path=item.url.slice(base.length);
        if(fail && path==='media/pod.mp4') throw Error('connection lost');
        cacheData.set(item.url,readFileSync('docs/'+path));
      }
    },
    async match(url){
      if(!cacheData.has(url)) return undefined;
      return new Response(cacheData.get(url),{headers:{'Content-Type':mime[url.split('.').pop()]||'image/webp'}});
    }
  };
  const store=new Map([['other-app-v2',null],['dino-gear-/dino-gear/-old',null]]);
  const caches={
    open:async name=>{store.set(name,cache);return cache;},
    keys:async()=>[...store.keys()],
    delete:async name=>store.delete(name)
  };
  const handlers={};
  const self={registration:{scope:base},clients:{claim:async()=>{}},addEventListener:(k,cb)=>{handlers[k]=cb;}};
  vm.runInNewContext(readFileSync('docs/sw.js','utf8'),{
    self,caches,URL,Request,Response,fetch:()=>{throw Error('offline');}
  });
  const run=async(type,url,headers)=>{
    let result;
    const set=p=>{result=p;};
    handlers[type]({waitUntil:set,respondWith:set,request:url?new Request(url,{headers}):undefined});
    return result;
  };
  return {cacheData,store,run};
}

test('installation contains every asset and never removes a different app',async()=>{
  const {run,store,cacheData}=worker();
  await run('install');await run('activate');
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
  const {run,store}=worker(true);
  await assert.rejects(run('install'),/connection lost/);
  assert.equal(store.size,2);
  assert.ok(store.has('dino-gear-/dino-gear/-old'));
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
