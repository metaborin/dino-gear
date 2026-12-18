import {test} from 'node:test';
import {drawId} from './draw-helper.mjs';
import assert from 'node:assert/strict';
import {answer,expression,levels,pool} from '../docs/js/math.js';
import {
  advance,charge,clears,cores,draw,duplicateCores,getCard,guarantee,hint,isClear,level,
  newPlayer,nextSlot,setHero,stars,start,startUnit,submit,typeNumber,unfinished,wear
} from '../docs/js/session.js';
import {Notebook,parse} from '../docs/js/storage.js';
import {detail,gallery,growth,hangar,home,results,team} from '../docs/js/base.js';
import {units} from '../docs/js/modes.js';
import {parents} from '../docs/js/parents.js';

const day='2026-12-18';
const copy=p=>{
  const clone=parse(JSON.stringify(p));
  assert.deepEqual(clone,p);
  return clone;
};
const input=ex=>{for(const digit of String(answer(ex.problem)))typeNumber(ex,digit)};
function complete(p,choice=undefined,random=()=>0){
  const m=choice===undefined?start(p,day,random):startUnit(p,choice,random);
  while(!isClear(m)) {
    if (m.current.outcome){advance(p,random);continue}
    input(m.current);
    submit(p,m.id,m.results.length,false,day);
  }
  const report=p.reports[0];
  advance(p);
  return report;
}
test('each of the ten topics gives exactly five matching problems and leaves the normal sequence alone',()=>{
  let p=newPlayer();
  p.stage=3;p.streak[3]=1;p.settings.fixed=4;
  p.reviews=[{problem:pool(0)[0],priority:'model',age:1}];
  const settings=structuredClone(p.settings),streak=p.streak.slice();
  for(let i=0;i<levels.length;i++){
    const r=complete(p,i);
    assert.ok(r.manual);
    assert.ok(r.results.every(item=>item.problem.step===i));
    assert.equal(new Set(r.results.map(x=>expression(x.problem))).size,5);
    assert.ok(r.ticket&&r.core);
    assert.equal(r.slot,i);
    assert.equal(p.queue.length,i+1);
    assert.equal(cores(p),i+1);
    assert.equal(p.visits[i],1);
    assert.deepEqual(p.settings,settings);
    assert.deepEqual(p.streak,streak);
    assert.equal(p.stage,3);
    p=copy(p);
  }
  assert.equal(p.days.length,1);
  assert.equal(clears(p),10);
  const standard=complete(p,-1);
  assert.equal(standard.manual,undefined);
  assert.ok(standard.results.every(item=>item.problem.step===4));
  assert.equal(standard.slot,10);
  assert.match(units(p),/もんだいを えらぶ/);
  assert.match(units(p),/くりあがり/);
  assert.match(units(p),/くりさがり/);
  assert.match(home(p,false),/data-go="units"/);
  assert.match(results(p,standard,false),/ガチャけん ＋１/);
  assert.match(parents(p,'',0,0),/11 回のミッション/);
});
test('carry and borrow never include an easier warmup, and avoid the preceding set when possible',()=>{
  const p=newPlayer();
  p.stage=7;
  p.reviews=[{problem:pool(2)[0],priority:'model',age:0}];
  for(const unit of [6,7]){
    let previous=[];
    for(let n=1;n<=12;n++){
      const r=complete(p,unit);
      assert.ok(r.results.every(({problem:q})=>q.step===unit&&
        (unit===6?q.op==='＋'&&q.a<10&&q.b<10&&answer(q)>10:
          q.op==='−'&&q.a>10&&q.b>q.a%10&&answer(q)<10)));
      const keys=r.results.map(({problem})=>expression(problem));
      assert.ok(keys.every(eq=>!previous.includes(eq)));
      previous=keys;
      assert.equal(r.manual,true);
    }
  }
  assert.equal(p.reviews.length,1);
  assert.equal(p.queue.length,24);
  assert.equal(cores(p),24);
  assert.match(results(p,p.reports[0],false),/くりさがりを もう５もん/);
  assert.equal(nextSlot(p),6);
  copy(p);
});
test('switching topics parks the whole exercise including hint, partial number and an answered question',()=>{
  let p=newPlayer();
  p.settings.sequence=true;
  const usual=start(p,day);
  hint(usual.current);
  const saved=structuredClone(usual);
  const carry=startUnit(p,6);
  typeNumber(carry.current,'1');hint(carry.current);carry.current.move=1;
  const before=structuredClone(carry.current);
  const borrow=startUnit(p,7);
  input(borrow.current);
  submit(p,borrow.id,0,false,day);
  p=copy(p);
  assert.equal(p.paused.length,2);
  assert.equal(clears(p),0);
  assert.match(units(p),/つづき/);
  assert.equal((parents(p,'',0,0).match(/class="in-progress"/g)||[]).length,3);
  assert.deepEqual(startUnit(p,6).current,before);
  assert.equal(unfinished(p,7).current.outcome,'self');
  assert.deepEqual(startUnit(p,-1),saved);
  assert.equal(startUnit(p,-1),p.active);
  assert.equal(p.paused.length,2);
  assert.equal(complete(p).slot,0);
  p=copy(p);
  assert.equal(complete(p,7).slot,1);
  p=copy(p);
  const resumed=startUnit(p,6);
  assert.deepEqual(resumed.current,before);
  resumed.current.input='';
  assert.equal(complete(p).slot,2);
  assert.equal(clears(p),3);
  assert.equal(p.paused.length,0);
  assert.equal(p.queue.length,3);
  copy(p);
});
test('the family range caps new sets, and changing it preserves work already started',()=>{
  let p=newPlayer();
  startUnit(p,7);
  p.settings.limit=2;
  assert.ok(startUnit(p,1));
  p=copy(p);
  const data=JSON.stringify(p);
  for(const bad of [3,6,8,9,10,99,NaN,-2,.5,{},undefined,null,'2']){
    assert.equal(startUnit(p,bad),undefined);
    assert.equal(JSON.stringify(p),data);
  }
  assert.match(units(p),/data-go="unit-6"[^>]+disabled/);
  assert.doesNotMatch(units(p),/data-go="unit-7"[^>]+disabled/);
  assert.equal(complete(p,7).step,7);
  assert.equal(startUnit(p,7),undefined);
  assert.equal(unfinished(p,1).step,1);
  copy(p);
});
test('two consecutive duplicate draws add two cores each, then guarantee a new teammate across reloads',()=>{
  let p=newPlayer();
  for(let i=0;i<4;i++)complete(p,6);
  const first=draw(p,()=>0);
  first.checked=true;
  first.power=3;charge(first);
  setHero(p,first.id);p.ally=first.id;
  for(let i=1;i<=2;i++){
    const c=getCard(p,0);
    assert.equal(draw(p,()=>0),c);
    assert.equal(c.power,3+i*duplicateCores);
    assert.equal(c.gear,1);
    assert.ok(c.checked);
    assert.deepEqual(c.problem,first.problem);
    assert.equal(p.cards.length,1);
    assert.equal(p.repeats,i);
    assert.equal(p.hero,0);assert.equal(p.ally,0);
    assert.match(detail(p,0,true,true,true),/また あえた！/);
    assert.match(detail(p,0,true,true,true),/コア ＋2/);
    p=copy(p);
  }
  assert.ok(guarantee(p));
  assert.match(hangar(p),/かならず あたらしい/);
  assert.equal(draw(p,()=>0).id,1);
  assert.equal(p.repeats,0);
  assert.equal(p.queue.length,0);
  assert.equal(p.cards.length,2);
  assert.equal(draw(p,()=>0),undefined);
  const c=getCard(p,0);
  assert.deepEqual(charge(c),[2]);assert.equal(stars(c),1);
  assert.equal(c.gear,2);
  assert.equal(c.used,7);
  assert.match(gallery(p,0,false),/スター 1こ/);
  copy(p);
});
test('even an unlucky sequence reaches all six habitats, then keeps awarding bonuses to any of 36 members',()=>{
  let p=newPlayer();
  for(let i=0;i<96;i++){
    complete(p,7);
    draw(p,()=>0);
    assert.ok(p.repeats<=2);
    p=copy(p);
  }
  assert.equal(p.cards.length,36);
  assert.ok(hangar(p).includes('この６たいの だれかに'));
  assert.ok(!hangar(p).includes('きょうは おしまい'));
  for(const c of p.cards){
    complete(p,6);
    const power=c.power;
    assert.equal(drawId(p,c.id),c);
    assert.equal(c.power,power+2);
    assert.ok(!guarantee(p));
  }
  assert.equal(p.power,132);
  assert.equal(p.queue.length,0);
  assert.equal(p.days.length,1);
  copy(p);
});
test('cores past the last evolution raise stars, even in the original outfit, without repeating either film',()=>{
  let p=newPlayer();
  complete(p);draw(p,()=>0);p.ally=p.hero=0;
  for(let i=1;i<=15;i++){
    const r=complete(p,6);
    const unit=getCard(p,0);
    assert.deepEqual(r.trained,[0]);
    assert.equal(cores(unit),1);
    assert.deepEqual(charge(unit),i===3?[1]:i===6?[2]:[]);
    charge(p);
    assert.equal(stars(p),Math.max(0,i-5));
    assert.equal(stars(unit),Math.max(0,i-6));
    assert.equal(cores(unit),0);
    assert.equal(level(unit),Math.min(2,Math.floor(i/3)));
    if(i===7)assert.ok(wear(p,0,0));
    if(i>6){
      const color=i>=12?3:i>=9?2:1;
      assert.equal(unit.gear,0);
      for (const panel of [growth(p,0,true,false,0),home(p,true),detail(p,0,false,true),gallery(p,0,true),team(p,0)])
        assert.ok(panel.includes('aura'+color));
    }
    p=copy(p);
  }
  assert.ok(wear(p,0,2));
  assert.equal(stars(getCard(p,0)),9);
});
test('an answered fifth question is paid exactly once, through another tab, reload, or a new topic',()=>{
  let raw=null;
  const store=()=>({getItem:()=>raw,setItem:(_,s)=>raw=s,removeItem:()=>raw=null});
  const a=new Notebook(store),p=a.state;
  complete(p,7);
  const m=startUnit(p,6);
  for(let i=0;i<4;i++){
    input(m.current);submit(p,m.id,i,false,day);advance(p);
  }
  input(m.current);assert.ok(a.save());
  const b=new Notebook(store);
  assert.ok(submit(p,m.id,4,false,day));
  assert.ok(a.save());
  assert.equal(submit(p,m.id,4,true,day),undefined);
  submit(b.state,m.id,4,false,day);
  assert.equal(b.save(),false);
  const c=new Notebook(store),fresh=c.state;
  assert.equal(start(fresh).id,m.id);
  assert.equal(fresh.power,2);
  assert.equal(fresh.queue.length,2);
  assert.equal(fresh.reports.length,2);
  assert.equal(submit(fresh,m.id,4,true,day),undefined);
  startUnit(fresh,7);
  assert.equal(fresh.paused.length,0);
  assert.equal(submit(fresh,m.id,4,true,day),undefined);
  assert.equal(fresh.power,2);
  assert.equal(fresh.queue.length,2);
  copy(fresh);
});

test('the published daily format migrates once, including old tickets, a completed set, gear and support days',()=>{
  const old=newPlayer();
  old.settings.sequence=true;
  for(let i=1;i<=20;i++){
    const date='2026-10-'+String(i).padStart(2,'0');
    const m=start(old,date,()=>.56);
    for(let k=0;k<5;k++){
      input(m.current);submit(old,m.id,k,false,date);
      if(i!==20||k!==4)advance(old);
    }
    if(i<=15)drawId(old,i-1);
    if(i===1)old.ally=0;
  }
  delete old.settings.sequence;
  old.version=1;
  delete old.power;delete old.repeats;delete old.paused;
  old.queue=old.queue.slice(0,3);
  old.reports.forEach(r=>{
    r.ticket=r.id<=18;r.core=r.id<=6;
    if(r.id>7)delete r.trained;
  });
  old.cards[0].power=old.cards[0].used=old.used=6;
  old.cards[0].gear=old.gear=2;
  old.cards[0].checked=true;
  old.hero=14;
  let raw=JSON.stringify(old);
  const store=()=>({getItem:()=>raw,setItem:(_,s)=>raw=s,removeItem:()=>{raw=null}});
  const book=new Notebook(store),p=book.state;
  assert.equal(book.status,'saved');
  assert.equal(p.version,3);
  assert.equal(p.power,6);
  assert.equal(p.cards[0].trips,19);
  for(const k of ['cards','queue','reports','days','active','hero','ally','gear','used','settings','stage'])
    assert.deepEqual(p[k],old[k]);
  assert.equal(submit(p,p.active.id,4,false,day),undefined);
  advance(p);
  assert.equal(cores(p),0);
  assert.equal(p.queue.length,3);
  const today=old.days.at(-1);
  const m=startUnit(p,7);
  for(let i=0;i<5;i++){
    input(m.current);
    submit(p,m.id,i,false,today);
    advance(p);
  }
  assert.equal(p.queue.length,4);
  assert.equal(p.days.length,20);
  assert.equal(cores(p),1);
  assert.equal(cores(getCard(p,0)),1);
  assert.equal(cores(getCard(p,14)),1);
  assert.equal(p.cards[0].gear,2);
  assert.ok(book.save());
  assert.deepEqual(new Notebook(store).state,p);
  assert.equal(JSON.parse(raw).version,3);
});
test('invalid duplicate routes, altered topic problems and forged repeat counts do not replace a notebook',()=>{
  const p=newPlayer();
  startUnit(p,7);startUnit(p,6);
  const invalid=bad=>assert.equal(parse(JSON.stringify(bad)),undefined);
  invalid({...p,paused:[...p.paused,p.active]});
  invalid({...p,repeats:3});
  invalid({...p,power:-2});
  invalid({...p,active:{...p.active,step:7}});
  invalid({...p,active:{...p.active,step:2}});
  invalid({...p,paused:[{...p.paused[0],manual:'yes'}]});
  copy(p);
});
