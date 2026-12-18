import assert from 'node:assert/strict';
import {test} from 'node:test';
import {answer,expression,levels,pool,validProblem} from '../docs/js/math.js';
import {schoolLimit,schoolPlan,localDay} from '../docs/js/calendar.js';
import {mixPlan} from '../docs/js/adaptive.js';
import {advance,byDate,clears,continuation,cores,focus,hint,newPlayer,repeatSet,resume,
  start,startMix,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {parse} from '../docs/js/storage.js';
import {home,results} from '../docs/js/base.js';
import {practiceView} from '../docs/js/practice.js';
import {units,todayScope} from '../docs/js/modes.js';
import {parents} from '../docs/js/parents.js';
import {podDuration,podOpensAt,podRankAt,podTitle} from '../docs/js/capsule.js';
import {rarities} from '../docs/js/islands.js';

const today='2026-12-18';
function randomStream(seed=17){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
}
function copy(p){
  const q=parse(JSON.stringify(p));
  assert.deepEqual(q,p);
  return q;
}
function solve(p,day=today){
  const m=p.active,ex=m.current;
  for(const digit of String(answer(ex.problem)))typeNumber(ex,digit);
  submit(p,m.id,m.results.length,false,day);
  assert.ok(ex.outcome);
}
function complete(p,day=today){
  const m=p.active;
  while(m.results.length<5) {
    if(m.current.outcome)advance(p);
    solve(p,day);
  }
  advance(p);
  return p.reports[0];
}
test('school year, boundaries within a month, winter break and leap day use device-local dates',()=>{
  assert.equal(schoolPlan.length,levels.length);
  assert.equal(localDay(new Date(2027,3,1,0,0,1)),'2027-04-01');
  for(const [index,[month,day]] of schoolPlan.entries()){
    const year=month<4?2028:2027;
    assert.equal(schoolLimit(localDay(new Date(year,month-1,day-1,23,59,59))),index===0?9:index-1);
    assert.equal(schoolLimit(localDay(new Date(year,month-1,day,0,0,0))),index);
  }
  for(const [date,limit] of [
    ['2026-04-01',0],['2026-05-14',1],['2026-06-04',2],['2026-06-19',3],['2026-08-31',4],
    ['2026-09-29',5],['2026-10-18',6],['2026-11-29',7],[today,7],['2027-01-01',7],
    ['2027-01-31',8],['2027-02-01',9],['2028-02-29',9],['2028-03-31',9],['2028-04-01',0]
  ]) assert.equal(schoolLimit(date),limit,date);
});
test('366 school days × ten family limits give varied expressions weighted toward recent units',()=>{
  const rand=randomStream(33);
  for(let i=0;i<366;i++){
    const date=localDay(new Date(2027,3,1+i,12));
    for(let cap=0;cap<levels.length;cap++){
      const p=newPlayer();p.settings.limit=cap;
      const m=start(p,date,rand);
      const limit=Math.min(cap,schoolLimit(date));
      assert.equal(focus(p,date),limit);
      assert.equal(m.mixDay,date);
      assert.equal(m.step,limit);
      assert.equal(m.tasks.length,5);
      assert.equal(new Set(m.tasks.map(expression)).size,5);
      assert.ok(m.tasks.every(q=>q.step<=limit&&validProblem(q)));
      const freq=Array.from({length:limit+1},(_,step)=>m.tasks.filter(q=>q.step===step).length);
      const plan=mixPlan(p,date);
      assert.equal(plan.shares.length,limit+1);
      assert.equal(plan.shares.reduce((a,b)=>a+b,0),1000);
      for(const [s,share] of plan.shares.entries()){
        assert.ok(share>(plan.shares[s-1]??0),date+' '+plan.shares);
        assert.ok(Math.abs(freq[s]-share/200)<1,date);
      }
      assert.ok(Math.max(...freq)<=(limit===0?5:limit===1?3:2),date);
      assert.ok(freq.filter(Boolean).length>=Math.min(limit+1,3),date);
      if(limit) assert.ok(m.tasks.every((q,n)=>!n||m.tasks[n-1].step!==q.step));
    }
  }
});
test('December mixes draw from all eight topics on the same day, and ignore January review requests',()=>{
  const rand=randomStream(748);
  const covered=new Set(),sets=new Set();
  for(let i=0;i<100;i++) {
    const p=newPlayer();p.stage=9;
    p.reviews=[{age:1,priority:'model',problem:pool(9)[0]}];
    const m=start(p,today,rand);
    // The newest unit has a share above 20% and therefore always appears.
    assert.ok(new Set(m.tasks.map(q=>q.step)).size>=3);
    assert.ok(m.tasks.some(q=>q.step===7));
    m.tasks.forEach(q=>covered.add(q.step));
    sets.add(m.tasks.map(expression).join(','));
  }
  assert.deepEqual([...covered].sort(),[0,1,2,3,4,5,6,7]);
  assert.equal(sets.size,100);
  const p=newPlayer(),target=pool(6)[3];
  p.reviews=[{age:1,priority:'model',problem:pool(9)[0]},{age:2,priority:'help',problem:target}];
  assert.equal(startMix(p,today,rand).tasks.filter(q=>expression(q)===expression(target)).length,1);
  p.settings.limit=3;
  const restricted=startMix(p,today,rand);
  assert.ok(restricted.tasks.every(q=>q.step<=3));
  assert.equal(todayScope(p,today),'12がつ　ひきざん まで');
});
test('one-tap shuffle preserves a manual hint, a typed digit and multiple mixed sets across refresh',()=>{
  const random=randomStream(11);
  let p=newPlayer();
  const manual=startUnit(p,6,random);
  typeNumber(manual.current,'1');hint(manual.current);manual.current.move=1;
  const original=structuredClone(manual.current);
  assert.match(home(p,false),/つづきから/);
  assert.match(home(p,false),/data-go="mix"/);
  const m=startMix(p,today,random);
  solve(p);advance(p,random);hint(m.current);
  const saved=structuredClone(m);
  const n=startMix(p,today,random);
  assert.notEqual(n.id,m.id);
  assert.equal(n.results.length,0);
  assert.equal(p.paused.length,2);
  assert.equal(clears(p),0);
  p=copy(p);
  assert.equal(start(p).id,n.id);
  assert.match(units(p),/とちゅうの おまかせ　2こ/);
  assert.ok(units(p).includes('data-go="resume-'+m.id+'"'));
  assert.deepEqual(resume(p,m.id),saved);
  assert.deepEqual(startUnit(p,6).current,original);
  const before=structuredClone(p);
  assert.equal(resume(p,-9),undefined);
  assert.deepEqual(p,before);
  resume(p,n.id);
  complete(p);
  assert.equal(continuation(p).id,manual.id);
  assert.deepEqual(start(p).current,original);
  assert.equal(clears(p),1);
  assert.equal(p.queue.length,1);
  copy(p);
});
test('asking for another mix varies the equations even before submitting an answer',()=>{
  const p=newPlayer(),rng=()=>.4;
  const first=startMix(p,'2026-04-18',rng);
  const fresh=startMix(p,'2026-04-18',rng);
  const used=first.tasks.map(expression);
  assert.ok(fresh.tasks.every(q=>!used.includes(expression(q))));
  assert.equal(new Set([...first.tasks,...fresh.tasks].map(expression)).size,10);
  assert.equal(continuation(p).id,fresh.id);
  assert.deepEqual(resume(p,first.id),first);
  const q=newPlayer();q.settings.limit=0;
  const manual=startUnit(q,0,rng);
  const next=startMix(q,today,rng);
  assert.ok(next.tasks.every(v=>!manual.tasks.map(expression).includes(expression(v))));
  copy(q);
});
test('a mixed set freezes across April 1, while repeat recalculates the date and pays once per set',()=>{
  const r=randomStream(414),spring='2027-04-01';
  let p=newPlayer();
  startMix(p,'2027-03-31',r);
  const saved=structuredClone(p.active.tasks);
  for(let i=0;i<4;i++){
    solve(p,'2027-03-31');
    p=copy(p);advance(p,r);
  }
  p.settings.limit=0;p=copy(p);
  const m=start(p,spring,r);
  assert.equal(m.step,9);assert.deepEqual(m.tasks,saved);
  assert.equal(p.power,0);assert.equal(p.queue.length,0);
  solve(p,spring);
  assert.equal(submit(p,m.id,4,true,spring),undefined);
  assert.equal(p.queue.length,1);assert.equal(cores(p),1);
  const view=practiceView(p,{ex:m.current,index:4,id:-1,practice:false,intro:false,spoken:false,modelStep:null});
  assert.match(view,/ホーム/);
  const summary=results(p,p.reports[0],false);
  assert.match(summary,/data-go="home"/);
  assert.match(summary,/ホームへ もどる/);
  assert.match(summary,/おまかせを もう５もん/);
  p=copy(p);
  assert.equal(p.reports[0].day,spring);
  advance(p);
  const another=repeatSet(p,spring,r);
  assert.ok(another.tasks.every(t=>t.step===0));
  complete(p,spring);
  assert.equal(clears(p),2);
  assert.equal(p.mixClears,2);
  assert.equal(p.power,2);
  assert.equal(p.queue.length,2);
  assert.equal(p.days.length,1);
  assert.equal(p.stage,0);
  assert.ok(p.visits.every(n=>n===0)&&p.streak.every(n=>n===0));
  copy(p);
});
test('stored sequential practice survives updating, and explicit shuffle respects the cap independently of fixed lessons',()=>{
  let p=newPlayer();p.settings.sequence=true;p.stage=4;
  const old=start(p,today);
  delete p.settings.sequence;
  p=copy(p);
  assert.equal(start(p,today).id,old.id);
  assert.deepEqual(p.active.tasks,old.tasks);
  complete(p);
  const mix=start(p,today);
  assert.ok(mix.mixDay);complete(p);
  p.settings.limit=4;p.settings.fixed=3;
  assert.ok(!byDate(p));
  const fixed=start(p,today);
  assert.ok(fixed.tasks.every(q=>q.step===3));
  assert.ok(!fixed.mixDay);
  const optional=startMix(p,today);
  assert.equal(optional.step,4);
  assert.equal(p.settings.fixed,3);
  assert.ok(!!parents(p,'',0,0).match(/日付ごとに増える単元/));
  copy(p);
});
test('saved mixed sessions reject illegal ranges, duplicate expressions and forged dates',()=>{
  const p=newPlayer();
  startMix(p,today,randomStream(76));
  const invalid=changes=>assert.equal(parse(JSON.stringify({...p,active:{...p.active,...changes}})),undefined);
  invalid({mixDay:'2026-02-30'});
  invalid({step:8});
  invalid({manual:true});
  invalid({tasks:[...p.active.tasks.slice(0,4),p.active.tasks[0]]});
  invalid({tasks:[...p.active.tasks.slice(0,4),pool(9)[0]]});
  assert.equal(parse(JSON.stringify({...p,mixClears:-1})),undefined);
  copy(p);
});
test('no early rank leak; the meter adds one diamond for each promotion before opening',()=>{
  for(const [rank] of rarities.entries()){
    const at=n=>podRankAt(rank,n);
    assert.equal(at(0),-1);
    assert.equal(at(.7499),-1);
    const neutral=podTitle(at(.49));
    assert.equal(neutral,podTitle(-1));
    for(const r of rarities)assert.ok(!neutral.includes(r.name));
    const seen=new Set();
    const duration=podDuration(rank);
    for(let frame=0;frame<24*duration;frame++){
      const step=at(frame/24);
      seen.add(step);
      assert.ok(step<=rank);
      assert.equal(podTitle(step).split(' lit').length-1,Math.max(0,step)+1);
    }
    assert.deepEqual([...seen],rank===0?[-1,0]:[-1,...Array.from({length:rank},(_,i)=>i+1)]);
    assert.equal(at(podOpensAt(rank)),rank);
    assert.ok(podOpensAt(rank)<duration);
  }
});
