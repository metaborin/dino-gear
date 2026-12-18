import assert from 'node:assert/strict';
import test from 'node:test';
import {drawId} from './draw-helper.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {answer} from '../docs/js/math.js';
import {roster,actor,calls} from '../docs/js/islands.js';
import {advance,charge,getCard,newPlayer,setHero,start,submit,typeNumber} from '../docs/js/session.js';
import {key,Notebook,parse} from '../docs/js/storage.js';
import {detail,gallery,growth,heroes,home,rest,results} from '../docs/js/base.js';

function complete(p,day) {
  const date='2026-09-'+String(1+(day-1)%30).padStart(2,'0');
  const m=start(p,date,()=>.73);
  for (let i=0;i<5;i++) {
    for (const d of String(answer(m.current.problem))) typeNumber(m.current,d);
    submit(p,m.id,i,false,date);
    advance(p,()=>.38);
  }
}
function unlocked(n) {
  const p=newPlayer();
  for(let i=1;i<=n;i++) {
    complete(p,i);
    drawId(p,i-1);
  }
  return p;
}

test('an older notebook keeps all progress, defaults to equipped Rex and can later remember card zero',()=>{
  const data=unlocked(4);
  charge(data);data.ally=2;
  complete(data,5);
  const m=start(data);
  typeNumber(m.current,String(answer(m.current.problem))[0]);
  const old=structuredClone(data);
  delete old.hero;
  let serialized=JSON.stringify(old);
  const storage=()=>({
    getItem:k=>{assert.equal(k,key);return serialized;},
    setItem:(k,value)=>{assert.equal(k,key);serialized=value;},
    removeItem:k=>{assert.equal(k,key);serialized=null;}
  });
  const book=new Notebook(storage);
  assert.deepEqual(book.state,data);
  assert.match(home(book.state,true),/jet-idle\.mp4/);
  assert.ok(setHero(book.state,0));
  assert.ok(book.save());
  const restored=new Notebook(storage);
  assert.deepEqual(restored.state,{...data,hero:0,revision:data.revision+1});
  assert.match(home(restored.state,true),/buddy0-idle\.mp4/);
  assert.ok(setHero(restored.state,-1));
  assert.match(home(restored.state,true),/jet-idle\.mp4/);
  restored.reset();
  assert.deepEqual(restored.state,newPlayer());
});

test('only owned cards can lead, with no changes to the selected support or the ticket queue',()=>{
  const p=unlocked(2);
  p.ally=0;
  assert.ok(setHero(p,1));
  complete(p,3);
  const before=structuredClone(p);
  for(const id of [undefined, null, true, '0', NaN, .4, -2, 2, 8, 17, 18, 9999]) {
    assert.equal(setHero(p,id),false);
    assert.deepEqual(p,before);
    assert.deepEqual(parse(JSON.stringify({...p,hero:id})),{...p,hero:-1});
  }
  assert.equal(getCard(p,0).trips,1);
  assert.equal(getCard(p,1).trips,0);
  assert.equal(p.reports[0].ally,0);
  assert.equal(p.queue.length,1);
  charge(p);
  assert.equal(p.hero,1);
  assert.equal(p.gear,1);
  assert.match(growth(p,1,true),/jet-idle\.mp4/);
  assert.match(heroes(p,false),/ジェットレックスを しゅやくにする/);
  assert.equal((heroes(p,false).match(/data-go="hero-/g)||[]).length,3);
  assert.doesNotMatch(detail(p,2,false,true),/<video|data-go="(?:hear|hero-|pair|practice)/);
  assert.equal((gallery(p,0,true).match(/<video/g)||[]).length,2);
  assert.doesNotMatch(gallery(p,1,true),/<video/);
});

test('all 36 stars are available on reveal and in the book, and every screen respects reduced motion',()=>{
  const p=unlocked(36);
  charge(p);
  assert.equal(p.gear,2);
  assert.equal(calls.length,36);
  assert.equal(roster.length,36);
  assert.equal((heroes(p,false).match(/data-go="hero-/g)||[]).length,37);
  for(let id=0;id<36;id++) {
    const film='buddy'+id;
    const {name,cry,file}=actor(p.gear,id);
    assert.equal(name,roster[id][0]);
    assert.equal(file,film);
    assert.ok(cry);
    assert.ok(setHero(p,-1));
    for(const reveal of [true,false]){
      const card=detail(p,id,reveal,true);
      assert.ok(card.includes('data-go="hero-'+id+'"'));
      assert.match(card,/data-go="hear"/);
      assert.ok(card.includes(film+'-idle.mp4'));
      assert.doesNotMatch(detail(p,id,reveal,false),/<video/);
    }
    assert.ok(setHero(p,id));
    const copy=parse(JSON.stringify(p));
    assert.equal(copy.hero,id);
    assert.equal(copy.ally,-1);
    assert.ok(home(copy,true).includes(film+'-idle.mp4'));
    assert.ok(home(copy,false).includes(film+'.webp'));
    assert.ok(rest(copy,true).includes(film+'-idle.mp4'));
    assert.ok(results(copy,copy.reports[0],true).includes(name+'が もういちど'));
    const z=Math.floor(id/6);
    const deck=gallery(copy,z,true);
    assert.ok(deck.includes(film+'-card.mp4'));
    assert.match(deck,/main-badge/);
    assert.equal((deck.match(/<video/g)||[]).length,6);
    assert.doesNotMatch(home(copy,false)+rest(copy,false)+gallery(copy,z,false),/<video/);
    assert.match(heroes(copy,false),/data-go="hero-rex"/);
  }
  p.ally=p.hero;
  assert.match(gallery(p,5,true),/いっしょ ホームの しゅやく/);
  assert.doesNotMatch(home(p,false),/<video/);
  assert.ok(setHero(p,-1));
  assert.match(home(p,true),/solar-idle\.mp4/);
});

test('unique posters, voices, full loops, card loops and roars are packaged for each companion',()=>{
  const hashes=new Set();
  function file(id,ext) {
    const data=readFileSync('docs/media/buddy'+id+ext);
    const digest=createHash('sha256').update(data).digest('hex');
    assert.ok(!hashes.has(digest),id+ext);
    hashes.add(digest);
    return data;
  }
  for(let id=0;id<36;id++) {
    assert.equal(file(id,'.webp').toString('ascii',8,12),'WEBP');
    const mp3=file(id,'.mp3');
    assert.ok(mp3.length>26000 && mp3.length<45000);
    for(const [kind,w,h,sec] of [['idle',1012,506,6],['card',230,230,6],['roar',1012,506,2.5]]){
      const data=file(id,'-'+kind+'.mp4');
      assert.equal(data.toString('ascii',4,8),'ftyp');
      assert.ok(data.indexOf('moov')<data.indexOf('mdat'),'fast start');
      const movie=data.indexOf('mvhd'), codec=data.indexOf('avc1',data.indexOf('stsd'));
      assert.ok(movie>0 && codec>0);
      assert.equal(data.readUInt8(movie+4),0);
      assert.equal(data.readUInt32BE(movie+20)/data.readUInt32BE(movie+16),sec);
      assert.deepEqual([data.readUInt16BE(codec+28),data.readUInt16BE(codec+30)],[w,h]);
    }
  }
  assert.equal(hashes.size,36*5);
});
