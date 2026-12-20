import assert from 'node:assert/strict';
import test from 'node:test';
import {drawId} from './draw-helper.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {answer} from '../docs/js/math.js';
import {actor,roster,suits} from '../docs/js/islands.js';
import {
  advance,canShowForm,charge,cores,equipped,getCard,level,newPlayer,setHero,
  start,submit,trainee,typeNumber,wear
} from '../docs/js/session.js';
import {parents} from '../docs/js/parents.js';
import {howto} from '../docs/js/path.js';
import {parse,Notebook,SaveSlots,slots} from '../docs/js/storage.js';
import {detail,gallery,growth,heroes,home,rest,team,results} from '../docs/js/base.js';

const day=i=>'2026-12-'+String(1+(i-1)%31).padStart(2,'0');
function finish(p,d,model=false){
  const m=start(p,day(d),()=>.26);
  for(let i=0;i<5;i++){
    if (!model) for(const n of String(answer(m.current.problem)))typeNumber(m.current,n);
    submit(p,m.id,i,model,day(d));
    if (i===4) assert.equal(submit(p,m.id,i,model,day(d)),undefined);
    advance(p,()=>.42);
  }
  return p.reports[0];
}
function make(n=2) {
  const p=newPlayer();
  for(let i=1;i<=n;i++){finish(p,i);drawId(p,i-1);}
  return p;
}
const copy=p=>parse(JSON.stringify(p));

test('each completed set trains the current pair on the same date, without double credit for a shared role',()=>{
  let p=make(3);
  p.ally=1;
  setHero(p,0);
  const r=finish(p,4,true);
  assert.deepEqual(r.trained,[0,1]);
  assert.equal(cores(p),4);
  assert.equal(cores(p.cards[0]),1);
  assert.equal(cores(p.cards[1]),1);
  assert.deepEqual(p.cards.map(c=>c.trips),[0,1,0]);
  const view=results(p,r,true);
  assert.match(view,/トリケラ ＋１/);
  assert.match(view,/スピノ ＋１/);
  assert.match(view,/data-go="growth-0"/);
  setHero(p,2);
  p.ally=0;
  assert.deepEqual(finish(p,4).trained,[2,0]);
  assert.deepEqual(p.cards.map(c=>c.power),[2,1,1]);
  p.ally=2;
  assert.deepEqual(finish(p,5).trained,[2]);
  assert.deepEqual(p.cards.map(c=>c.power),[2,1,2]);
  p=copy(p);
  for(let i=6;i<=13;i++)finish(p,i);
  assert.equal(cores(p.cards[2]),10);
  assert.deepEqual(p.reports[0].trained,[2]);
  assert.equal(cores(p),14);
  assert.equal(p.cards[2].trips,9);
});

test('a pre-evolution save credits old support trips without taking any tickets, equipment or unfinished work',()=>{
  const old=make(5);
  old.ally=0;
  setHero(old,2);
  old.gear=1;old.used=4;
  finish(old,6);
  start(old);
  const previous=structuredClone(old);
  previous.version=1;
  delete previous.power;delete previous.paused;delete previous.repeats;
  const days=[0,2,3,6,40];
  previous.cards.forEach((c,i)=>{
    c.trips=days[i];delete c.used;delete c.power;delete c.gear;
  });
  const p=copy(previous);
  assert.deepEqual(p.cards.map(c=>c.power),[0,2,3,6,6]);
  for(const field of ['days','active','queue','ally','hero','gear','used','reports','settings'])
    assert.deepEqual(p[field],previous[field]);
  assert.deepEqual(charge(p.cards[4]),[1,2]);
  assert.deepEqual(charge(p.cards[2]),[1]);
  assert.equal(cores(p.cards[4]),0);
  assert.equal(equipped(p,2),1);
  assert.equal(equipped(p,4),2);
  assert.deepEqual(charge(copy(p).cards[4]),[]);
  assert.deepEqual(copy(p),p);
  assert.deepEqual(p.ally,0);
  assert.equal(cores(p),2);
  assert.equal(p.version,3);
});

test('spending saves before the film, survives reopening the app, and cannot be duplicated in a second tab',()=>{
  const p=make(2);
  setHero(p,0);
  p.ally=0;
  for(let i=3;i<=5;i++)finish(p,i);
  let raw=JSON.stringify(p);
  const store=()=>({getItem:()=>raw,setItem:(_,s)=>raw=s,removeItem:()=>raw=null});
  const a=new Notebook(store),b=new Notebook(store);
  assert.equal(a.state.cards[0].power,3);
  assert.deepEqual(charge(a.state.cards[0]),[1]);
  assert.ok(a.save());
  assert.equal(b.save(),false);
  assert.equal(equipped(b.state,0),1);
  const again=new Notebook(store);
  assert.match(home(again.state,true),/buddy0-silver-idle/);
  assert.deepEqual(charge(again.state.cards[0]),[]);
  assert.equal(again.state.cards[0].trips,3);
  assert.equal(cores(again.state),5);
  assert.equal(again.state.gear,0);
  for(let i=6;i<=8;i++)finish(again.state,i);
  assert.deepEqual(charge(again.state.cards[0]),[2]);
  assert.ok(again.save());
  assert.equal(equipped(new Notebook(store).state,0),2);
});

test('72 separately named suits can be worn and removed on all surfaces without losing a single unlocked form',()=>{
  const p=make(36);
  assert.equal(suits.length,roster.length);
  const names=new Set();
  charge(p);
  for(const id of roster.keys()){
    const card=trainee(p,id);
    assert.equal(card,getCard(p,id));
    assert.equal(level(card),0);
    assert.equal(wear(p,id,1),false);
    setHero(p,id);p.ally=id;
    const zone=Math.floor(id/6);
    for(const phase of [1,2]){
      const pose=actor(p.gear,id,phase);
      assert.ok(!names.has(pose.name));names.add(pose.name);
      // Holding enough cores is still a secret until the child evolves this card.
      card.power=phase*3;
      assert.equal(canShowForm(p,id,phase),false);
      for(const animated of [true,false]){
        const locked=growth(p,phase,animated,false,id);
        assert.equal(locked,growth(p,card.gear,animated,false,id));
        assert.equal(locked.match(/disabled class="choice secret-form/g).length,3-phase);
        assert.match(locked,/しんか する！/);
        for(let next=phase;next<=2;next++){
          const hidden=actor(0,id,next);
          for(const text of [hidden.file,hidden.name,hidden.ability,'data-go="form-'+next+'"']){
            assert.ok(!locked.includes(text),id+' / '+phase+' / '+text);
          }
        }
      }
      assert.deepEqual(charge(card),[phase]);
      assert.ok(canShowForm(p,id,phase));
      assert.equal(equipped(p,id),phase);
      assert.equal(cores(card),0);
      assert.equal(equipped(p,-1),2);
      assert.equal(wear(p,id,phase+1),false);
      assert.ok(home(p,true).includes(pose.file+'-idle.mp4'));
      assert.ok(home(p,true).includes(pose.file+'-card.mp4'));
      assert.ok(rest(p,true).includes(pose.file+'-idle.mp4'));
      assert.ok(detail(p,id,false,true).includes(pose.file+'-idle.mp4'));
      assert.ok(gallery(p,zone,true).includes(pose.file+'-card.mp4'));
      assert.ok(heroes(p,false).includes(pose.file+'.webp'));
      assert.ok(team(p,id).includes(pose.file+'.webp'));
      assert.match(growth(p,phase,true,false,id),/data-go="replayEquip"/);
      assert.doesNotMatch(growth(p,phase,false,true,id),/<video|data-go="replayEquip"/);
      assert.ok(wear(p,id,0));
      assert.equal(level(card),phase);
      assert.equal(cores(card),0);
      assert.ok(wear(p,id,phase));
      assert.deepEqual(copy(p),p);
    }
  }
  assert.equal(names.size,72);
  assert.ok(wear(p,0,1));
  assert.ok(wear(p,1,0));
  assert.deepEqual(p.cards.map(c=>c.gear),[1,0,...Array(34).fill(2)]);
  assert.equal(p.gear,2);
});
test('a Rex reveal needs inserted cores, supports both stages in one go, and survives changing back',()=>{
  for(const power of [0,1,2,3,4,5,6,7,12]){
    const p=newPlayer();
    p.power=power;
    const page=()=>parents(p,'',0,2);
    const future=/ジェットレックス|ソーラーレックス|media\/(jet|solar)|preview-roar-[12]|preview-equip-[12]/;
    const before=structuredClone(p);
    for(const choice of [0,1,2,42,NaN,-1]){
      const frame=growth(p,choice,true);
      assert.doesNotMatch(frame+howto(p)+page(),future);
      assert.match(frame,/media\/rex-idle\.mp4/);
      assert.doesNotMatch(frame,/data-go="(form-[12]|wear|replayEquip)"/);
    }
    assert.deepEqual(p,before);
    const expected=power>=6?[1,2]:power>=3?[1]:[];
    assert.deepEqual(charge(p),expected);
    assert.equal(wear(p,-1,0),true);
    const reopened=copy(p);
    assert.equal(reopened.gear,0);
    for(const tier of [1,2]){
      const known=expected.includes(tier),form=actor(tier);
      assert.equal(canShowForm(reopened,-1,tier),known);
      const workshop=growth(reopened,tier,true);
      assert.equal(workshop.includes(form.file+'-idle.mp4'),known);
      assert.equal(workshop.includes(form.name),known);
      assert.equal(workshop.includes('data-go="replayEquip"'),known);
      assert.equal(page().includes('data-go="preview-roar-'+tier+'"'),known);
      assert.equal(page().includes('data-go="preview-equip-'+tier+'"'),known);
      assert.equal(page().includes(form.file+'.webp'),known);
    }
    assert.deepEqual(charge(p),[]);
  }
});

test('the family sampler only offers forms unlocked for the selected animal, independently of rank',()=>{
  const p=make(3);
  const selection=(id,requested)=>{
    const page=parents(p,'',id,requested);
    const select=page.match(/<select id="suit"[^>]*>(.*?)<\/select>/s)[1];
    const replay=page.match(/<button [^>]*data-go="trySuit"[^>]*>/)[0];
    return {tiers:Array.from(select.matchAll(/value="(\d+)"/g),m=>Number(m[1])),
      selected:Number(select.match(/value="(\d+)" selected/)[1]),disabled:replay.includes('disabled')};
  };
  const initial={tiers:[0],selected:0,disabled:true};
  for(const card of p.cards)card.power=card.trips=6;
  charge(p.cards[0]);wear(p,0,0);
  p.cards[1].power=3;charge(p.cards[1]);p.cards[1].power=6;
  const saved=structuredClone(p);
  assert.deepEqual(selection(0,2),{tiers:[0,1,2],selected:2,disabled:false});
  assert.deepEqual(selection(1,1),{tiers:[0,1],selected:1,disabled:false});
  assert.deepEqual(selection(1,2),{tiers:[0,1],selected:0,disabled:true});
  assert.deepEqual(selection(2,2),initial);
  assert.deepEqual(selection(35,1),initial);
  assert.equal(canShowForm(p,35,0),true);
  for(const id of [-2,36,0.5,NaN,undefined,'0'])assert.equal(canShowForm(p,id,0),false);
  for(const tier of [-1,0.5,3,NaN,undefined,'1'])assert.equal(canShowForm(p,0,tier),false);
  assert.deepEqual(p,saved);
});

test('neither another adventure nor a duplicate draw can reveal a future form',()=>{
  const data=new Map();
  const shelf=new SaveSlots(()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}));
  for(const slot of slots){
    const book=shelf.open(slot),p=book.state;
    finish(p,1);drawId(p,0);
    p.hero=0;p.ally=0;
    finish(p,2);drawId(p,0);
    assert.equal(cores(p.cards[0]),3);
    assert.equal(canShowForm(p,0,1),false);
    assert.doesNotMatch(detail(p,0,true,true,true),/buddy0-(silver|gold)/);
    if(slot===1)charge(p.cards[0]);
    if(slot===2){finish(p,3);charge(p);}
    assert.ok(book.save());
  }
  for(const slot of [1,2,3,1,3]){
    const p=shelf.open(slot).state;
    const html=home(p,true)+howto(p)+team(p,0)+gallery(p,0,true)+heroes(p,false)+
      growth(p,2,false,false,0)+growth(p,2,true)+parents(p,'',0,1);
    assert.equal(html.includes('buddy0-silver'),slot===1);
    assert.equal(html.includes('preview-equip-1'),slot===2);
    assert.equal(canShowForm(p,0,1),slot===1);
    assert.equal(canShowForm(p,-1,1),slot===2);
    assert.doesNotMatch(html,/buddy0-gold|media\/solar|preview-equip-2/);
  }
});

test('unearned cards and invalid tiers never change the notebook, malformed fields do not break old saves',()=>{
  const p=make();
  const original=structuredClone(p);
  for(const id of [2,17,18,-2,1.2,'0',NaN,undefined]){
    assert.equal(trainee(p,id),undefined);
    assert.equal(wear(p,id,0),false);
  }
  for(const tier of [-1,.5,1,2,3,'0',null,NaN])assert.equal(wear(p,0,tier),false);
  assert.deepEqual(p,original);
  assert.doesNotMatch(detail(p,17,false,true),/data-go="growth|なきごえ/);
  p.cards[0].power=3;p.cards[0].used=6;p.cards[0].gear=2;
  assert.deepEqual(copy(p).cards[0],{...original.cards[0],power:3});
});

test('every new outfit has distinct artwork and decodable H.264 tracks at the intended lengths',()=>{
  const digests=new Set();
  for(const id of roster.keys()) for(const tier of [1,2]) {
    const stem='docs/media/'+actor(0,id,tier).file;
    for(const ext of ['.webp','-card.mp4','-equip.mp4','-roar.mp4','-idle.mp4']){
      const data=readFileSync(stem+ext);
      const hash=createHash('sha256').update(data).digest('hex');
      assert.ok(!digests.has(hash),stem+ext);digests.add(hash);
      if(ext==='.webp'){
        assert.equal(data.toString('ascii',8,12),'WEBP');
        continue;
      }
      const movie=data.indexOf('mvhd'),codec=data.indexOf('avc1',data.indexOf('stsd'));
      assert.ok(movie>0 && codec>0 && data.indexOf('moov')<data.indexOf('mdat'));
      assert.equal(data.readUInt32BE(movie+20)/data.readUInt32BE(movie+16),/idle|card/.test(ext)?6:2.5);
      assert.equal(data.readUInt16BE(codec+28),ext.includes('card')?230:1012);
      assert.equal(data.readUInt16BE(codec+30),ext.includes('card')?230:506);
    }
  }
  assert.equal(digests.size,360);
});
