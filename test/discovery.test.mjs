import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {actor,calls,goals,members,rarities,rarity,regionOf,regions,roster,suits,weight,zones} from '../docs/js/islands.js';
import {advance,charge,chooseRegion,cores,draw,drawPool,getCard,guarantee,newPlayer,nextRegion,setHero,stars,startUnit,submit,typeNumber,wear} from '../docs/js/session.js';
import {answer} from '../docs/js/math.js';
import {parse} from '../docs/js/storage.js';
import {detail,gallery,hangar,heroes,home,team} from '../docs/js/base.js';
import {parents} from '../docs/js/parents.js';
import {drawId} from './draw-helper.mjs';

const restore=p=>parse(JSON.stringify(p));
function complete(p,unit=6) {
  const m=startUnit(p,unit,()=>.381);
  for(let i=0;i<5;i++) {
    for(const ch of String(answer(m.current.problem)))typeNumber(m.current,ch);
    submit(p,m.id,i,false,'2026-12-18');
    advance(p,()=>.741);
  }
}
function tickets(n) {
  const p=newPlayer();
  for(let i=0;i<n;i++)complete(p,i%10);
  return p;
}

test('six selectable regions have 36 distinct species and identical per-tier odds at every percent boundary',()=>{
  assert.equal(regions.length,6);
  assert.equal(zones.length,3);
  assert.equal(goals.length,18);
  assert.equal(new Set(roster.map(r=>r[0])).size,36);
  for(const list of [roster,rarity,calls,suits])assert.equal(list.length,36);
  const empty=tickets(1);
  for(const z of regions.keys()){
    const ids=members(z);
    assert.deepEqual(drawPool(empty,z),ids);
    assert.deepEqual(ids.map(id=>rarity[id]).sort(),[0,0,1,1,2,3]);
    for(const f of [0,.5]){
      const hits=[0,0,0,0],individual=Array(6).fill(0);
      for(let n=0;n<100;n++){
        const p=structuredClone(empty);
        const c=draw(p,()=>(n+f)/100,z);
        assert.equal(regionOf(c.id),z);
        hits[rarity[c.id]]++;
        individual[c.id%6]++;
      }
      assert.deepEqual(hits,[56,30,10,4]);
      assert.deepEqual(individual,ids.map(weight));
    }
    assert.equal(draw(structuredClone(empty),()=>1-Number.EPSILON,z).id,ids[5]);
  }
});

test('a guaranteed ticket covers exactly the missing subset in every region, including a lone legend',()=>{
  const ticket=tickets(1);
  for(const z of regions.keys())for(let mask=0;mask<64;mask++){
    const ids=members(z),p=structuredClone(ticket);
    p.cards=ids.filter((_,i)=>mask&(1<<i)).map(id=>({id}));
    p.repeats=2;
    const pending=ids.filter((_,i)=>!(mask&(1<<i)));
    assert.deepEqual(drawPool(p,z),pending);
    if(!pending.length){
      const before=structuredClone(p);
      assert.equal(draw(p,()=>.9,z),undefined);
      assert.deepEqual(p,before);
      assert.notEqual(nextRegion(p,z),z);
      continue;
    }
    const total=pending.reduce((n,id)=>n+weight(id),0);
    let offset=0;
    for(const id of pending) {
      const trial=structuredClone(p);
      assert.equal(draw(trial,()=>offset/total,z).id,id);
      assert.equal(trial.queue.length,0);
      assert.equal(trial.repeats,0);
      offset+=weight(id);
    }
  }
});

test('a published v2 collection retains its stars, unfinished lessons, support, equipped suits and tickets',()=>{
  const old=tickets(23);
  for(let i=0;i<18;i++)drawId(old,i);
  old.hero=17;old.ally=10;
  Object.assign(old.cards[17],{trips:6,power:10,used:9,gear:2,checked:true});
  Object.assign(old.cards[10],{trips:4,power:4,used:3,gear:1});
  old.repeats=2;
  startUnit(old,7);typeNumber(old.active.current,'1');
  startUnit(old,6);typeNumber(old.active.current,'2');
  old.version=2;
  const p=restore(old);
  assert.deepEqual(p,{...old,version:3});
  assert.equal(nextRegion(p),3);
  assert.ok(guarantee(p));
  assert.equal(drawId(p,35).id,35);
  assert.equal(drawId(p,18).id,18);
  assert.equal(drawId(p,29).id,29);
  assert.equal(p.queue.length,2);
  assert.deepEqual(restore(p),p);
  assert.deepEqual(p.cards.slice(0,18),old.cards);
  assert.deepEqual(p.active,old.active);
  assert.deepEqual(p.paused,old.paused);
  assert.match(home(p,true),/buddy17-gold-idle/);
  const invalid=structuredClone(p);
  invalid.cards.at(-1).id=36;
  assert.equal(restore(invalid),undefined);
  invalid.cards.at(-1).id=35;
  assert.equal(restore(invalid),undefined);
  assert.equal(restore({...p,version:2}),undefined);
});

test('every new species can earn and spend real mission cores through both evolutions and keep its rarity and first memory',()=>{
  for(let id=18;id<36;id++){
    let p=tickets(1);
    const original=drawId(p,id);
    setHero(p,id);p.ally=id;
    for(let i=1;i<=7;i++){
      complete(p,i%2?6:7);
      const unit=getCard(p,id);
      assert.equal(unit.power,i);
      assert.equal(unit.trips,i);
      assert.deepEqual(charge(unit),i===3?[1]:i===6?[2]:[]);
      assert.equal(unit.gear,Math.min(2,Math.floor(i/3)));
      assert.match(detail(p,id,true,false),new RegExp(rarities[rarity[id]].name));
      assert.ok(home(p,true).includes(actor(0,id,unit.gear).file+'-idle.mp4'));
      assert.equal(p.reports[0].ally,id);
      assert.deepEqual(p.reports[0].trained,[id]);
      p=restore(p);
    }
    const again=drawId(p,id);
    assert.ok(wear(p,id,2));
    assert.deepEqual(again.problem,original.problem);
    assert.equal(cores(again),2);
    assert.equal(stars(again),1);
    assert.deepEqual(charge(again),[]);
    assert.equal(stars(again),3);
    assert.equal(again.gear,2);
    assert.equal(p.queue.length,6);
    assert.deepEqual(restore(p),p);
  }
});

test('a chosen region survives reloading a parked lesson but an impossible guarantee never uses it',()=>{
  let p=tickets(10);
  for(const id of members(4))drawId(p,id);
  assert.ok(chooseRegion(p,4));
  startUnit(p,7);
  p=restore(p);
  assert.equal(nextRegion(p),4);
  assert.match(hangar(p),/area-4"[^>]+aria-pressed="true"/);
  draw(p,()=>0);draw(p,()=>0);
  assert.equal(guarantee(p),true);
  assert.equal(chooseRegion(p,4),false);
  assert.notEqual(nextRegion(p),4);
  assert.ok(chooseRegion(p,5));
  p=restore(p);
  assert.equal(draw(p,()=>.98).id,35);
  assert.equal(p.active.step,7);
  p.habitat=888;
  assert.equal(restore(p).habitat,undefined);
  for(const value of [-1,6,NaN,null,'2',undefined])assert.equal(chooseRegion(p,value),false);
});

test('reunions across regions count toward one guarantee, ineligible draws never spend a ticket',()=>{
  const p=tickets(5);
  for(const id of [23,29,23,29])drawId(p,id);
  assert.ok(guarantee(p));
  const before=structuredClone(p);
  for(const region of [-1,6,42,1.1,NaN,null,'0'])assert.equal(draw(p,()=>0,region),undefined);
  for(const n of [-1,1,NaN,Infinity])assert.equal(draw(p,()=>n,5),undefined);
  assert.deepEqual(p,before);
  assert.equal(draw(p,()=>.999,5).id,35);
  assert.equal(getCard(p,23).power,2);
  assert.equal(getCard(p,29).power,2);
  assert.ok(!guarantee(p));
});

test('the home and training selectors find the same owned friends by rarity without changing the team',()=>{
  const p=tickets(36);
  for(let i=0;i<6;i++) drawId(p,i);
  assert.doesNotMatch(heroes(p,false),/class="tier-tabs"/);
  for(let i=6;i<36;i++) drawId(p,i);
  p.hero=23;p.ally=35;
  const before=structuredClone(p);
  for(const tier of rarities.keys()){
    const choose=heroes(p,false,tier),train=team(p,p.hero,tier);
    for(const id of roster.keys()) {
      assert.equal(choose.includes('data-go="hero-'+id+'"'),rarity[id]===tier);
      assert.equal(train.includes('data-go="growth-'+id+'"'),rarity[id]===tier);
    }
  }
  assert.deepEqual(p,before);
});

test('each successive promotion adds one beat before the opening, and the final card stays accessible with motion reduced',()=>{
  const seen=new Set(),p=tickets(1),before=structuredClone(p);
  const page=parents(p,'',0,0);
  for(const [i,tier] of rarities.entries()){
    const file='pod'+(i?'-'+tier.key:'');
    const clip=readFileSync('docs/media/'+file+'.mp4');
    const header=clip.indexOf('mvhd');
    assert.ok(header>0&&clip.indexOf('avc1')>0);
    assert.equal(clip.readUInt32BE(header+20)/clip.readUInt32BE(header+16),[2,2.75,3.5,4.25][i]);
    assert.ok(page.includes('data-go="preview-pod-'+i+'"'));
    for(const ext of ['.webp','.mp4'])seen.add(createHash('sha256').update(readFileSync('docs/media/'+file+ext)).digest('hex'));
    const id=rarity.indexOf(i);
    const trial=structuredClone(p);
    drawId(trial,id);
    const board=detail(trial,id,true,false);
    assert.ok(board.includes(tier.name));
    assert.doesNotMatch(board,/<video|class="sparks"/);
    assert.ok(gallery(trial,regionOf(id),false).includes(tier.name));
  }
  assert.equal(seen.size,8);
  assert.deepEqual(p,before);
  assert.equal(hangar(p).match(/data-go="area-/g).length,6);
  assert.equal(gallery(p,5,false).match(/data-go="zone-/g).length,6);
  assert.match(detail(p,35,false,false),/この ガチャへ/);
});

test('the four H.264 movies share the actual pictures until the rank diverges',()=>{
  // Video only, one track, one sample per frame. Compare the encoded samples
  // (mdat) up to each 18-frame keyframe, excluding the per-file metadata.
  const clips=['pod','pod-rare','pod-super','pod-legend'].map((name,i)=>{
    const file=readFileSync('docs/media/'+name+'.mp4');
    const table=file.indexOf('stsz'),data=file.indexOf('mdat')+4;
    assert.ok(table>0&&data>table);
    assert.equal(file.readUInt32BE(table+8),0);
    const count=file.readUInt32BE(table+12);
    assert.equal(count,48+18*i);
    const lengths=Array.from({length:count},(_,j)=>file.readUInt32BE(table+16+j*4));
    const bytes=n=>lengths.slice(0,n).reduce((a,b)=>a+b,0);
    assert.equal(data+bytes(count),file.length);
    return n=>file.subarray(data,data+bytes(n));
  });
  for(let i=0;i<3;i++){
    const until=18*(1+i);
    assert.ok(clips[i](until).equals(clips[i+1](until)));
    assert.ok(!clips[i](until+1).equals(clips[i+1](until+1)));
  }
});
