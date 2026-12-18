import test from 'node:test';
import {drawId} from './draw-helper.mjs';
import assert from 'node:assert/strict';
import {answer,expression,pool} from '../docs/js/math.js';
import {Notebook,parse,key} from '../docs/js/storage.js';
import {
  newPlayer,start,submit,advance,hint,localDay,draw,level,charge,companionRank,
  getCard,typeNumber,exercise,reviewCard,cores,stats,focus,nextReview,isClear
} from '../docs/js/session.js';

const date=n=>localDay(new Date(2026,11,1+n,0,0,0));
const self=ex=>{for(const n of String(answer(ex.problem)))typeNumber(ex,n);};
const wrong=ex=>{typeNumber(ex,ex.choices.length ? String(ex.choices.find(x=>x!==answer(ex.problem))) : answer(ex.problem)===0?'1':'0');};
let seed=20261218;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const restored=p=>{
  const data=JSON.stringify(p);
  const copy=parse(data);
  assert.ok(copy,'stored notebook must be readable');
  assert.equal(JSON.stringify(copy),data);
  return copy;
};

function finish(p,d=0,grades=[]) {
  const m=start(p,date(d),random);
  for(let i=0;i<5;i++) {
    const ex=m.current;
    if (grades[i]==='help') hint(ex);
    if (grades[i]!=='model') self(ex);
    submit(p,m.id,i,grades[i]==='model',date(d));
    assert.equal(m.results.length,i+1);
    assert.equal(m.results[i].outcome,grades[i]||'self');
    if(i!==4) advance(p,random);
  }
  assert.ok(isClear(m));
  assert.equal(new Set(m.tasks.map(expression)).size,5);
  advance(p,random);
  return p.reports[0];
}

test('first lesson is one small composition set, with a transfer question after help',()=>{
  const p=newPlayer();
  p.settings.sequence=true;
  const m=start(p,date(0),random);
  assert.equal(m.step,0);
  assert.equal(m.current.choices.length,3);
  assert.equal(expression(m.current.problem),'3 は 1 と');
  const r=finish(p,0,['self','help','self','self','self']);
  assert.deepEqual(stats(r.results),[4,1,0]);
  assert.equal(r.results[1].problem.a,r.results[4].problem.a);
  assert.deepEqual(nextReview(p),r.results[1].problem);
  assert.deepEqual(p.queue[0].problem,r.results[1].problem);
  assert.equal(start(p,date(0),random).tasks[0],r.results[1].problem);
  finish(p);
  assert.equal(p.stage,1);
  assert.equal(nextReview(p),undefined);
  assert.equal(p.days.length,1);
  assert.equal(p.reports.length,2);
});

test('a blank, interrupted hint, wrong answer, reload, and repeated tap do not rewrite a result',()=>{
  let p=newPlayer();
  p.settings.fixed=6;
  let m=start(p,date(0),random);
  submit(p,m.id,0,false,date(0));
  assert.equal(m.current.wrong,0);
  typeNumber(m.current,'1');
  p=restored(p);
  m=start(p,date(0),random);
  assert.equal(m.current.input,'1');
  submit(p,m.id,0,false,date(0));
  assert.ok(m.current.hint);
  m.current.move=1;
  p=restored(p);m=start(p,date(1),random);
  assert.equal(m.current.move,1);
  assert.equal(m.current.wrong,1);
  assert.equal(p.days.length,0);
  self(m.current);
  submit(p,m.id,0,false,date(1));
  submit(p,m.id,0,true,date(1));
  assert.equal(m.results.length,1);
  assert.equal(m.results[0].outcome,'help');
  advance(p,random);
  wrong(m.current);submit(p,m.id,1,false,date(1));
  wrong(m.current);submit(p,m.id,1,false,date(1));
  assert.equal(m.current.outcome,'model');
  assert.equal(m.results.length,2);
  for(let i=2;i<5;i++){
    advance(p,random);
    submit(p,m.id,i,true,date(1));
  }
  const copy=restored(p);
  submit(copy,m.id,4,true,date(2));
  assert.deepEqual(copy.days,[date(1)]);
  assert.equal(copy.reports.length,1);
  assert.equal(copy.queue.length,1);
  assert.equal(cores(copy),1);
  assert.deepEqual(copy.queue[0].problem,m.tasks[1]);
  assert.equal(copy.streak[6],0);
  assert.deepEqual(stats(copy.reports[0].results),[0,1,4]);
  assert.deepEqual(nextReview(copy),m.tasks[1]);
});
test('all-model rounds earn ordinary rewards, using the date of the fifth answer',()=>{
  const p=newPlayer();
  finish(p,0,Array(5).fill('model'));
  assert.equal(p.queue.length,1);
  assert.equal(cores(p),1);
  const extra=start(p,date(0),random);
  assert.equal(extra.slot,1);
  const r=finish(p,1,Array(5).fill('model'));
  assert.equal(r.slot,1);
  assert.equal(p.queue.length,2);
  assert.equal(cores(p),2);
  assert.equal(p.stage,0);
  finish(p,0);
  assert.equal(p.days.length,2);
  assert.equal(p.queue.length,3);
  assert.equal(cores(p),3);
});
test('all steps advance on repeated mastery, respect a lower limit and fixed exercise range',()=>{
  let p=newPlayer();
  p.settings.sequence=true;
  for(let i=0;i<10;i++){
    assert.equal(focus(p),i);
    finish(p,i);
    assert.equal(focus(p),i);
    finish(p,i);
    p=restored(p);
  }
  assert.equal(p.stage,9);
  p.settings.limit=3;
  for(let i=0;i<4;i++){
    assert.equal(focus(p),3);
    finish(p,11+i);
  }
  p.settings.fixed=1;
  const fixed=finish(p,19);
  assert.ok(fixed.results.every(r=>r.problem.step===1));
  assert.equal(p.stage,9);
  assert.equal(focus(p),1);
});
test('two passes must be consecutive and include an unassisted last answer',()=>{
  const p=newPlayer();
  p.settings.sequence=true;
  finish(p);
  finish(p,1,['self','self','self','self','help']);
  assert.equal(p.stage,0);
  finish(p,2);assert.equal(p.stage,0);
  finish(p,3,['model','self','self','model','self']);assert.equal(p.stage,1);
});
test('review selection prioritizes modeled solutions, older attempts and the selected range',()=>{
  const p=newPlayer();
  p.settings.sequence=true;
  p.stage=7;
  const original=pool(6)[8],other=pool(6)[5],older=pool(7)[1];
  p.reviews=[
    {problem:original,priority:'help',age:1},
    {problem:other,priority:'model',age:3},
    {problem:older,priority:'model',age:2}
  ];
  assert.equal(nextReview(p),older);
  p.settings.fixed=6;
  assert.equal(nextReview(p),other);
  finish(p,1);
  assert.ok(!p.reviews.some(r=>expression(r.problem)===expression(other)));
  p.settings.fixed=-1;p.settings.limit=5;
  assert.equal(nextReview(p),undefined);
});

test('tickets persist in order across many rounds. New arrivals are regional, a complete team can keep drawing',()=>{
  let p=newPlayer();
  assert.equal(draw(p,random),undefined);
  for(let i=0;i<40;i++){
    const r=finish(p,Math.floor(i/2),['self','help','model','self','self']);
    assert.equal(r.first,i%2===0);
    assert.equal(r.ticket,true);
    assert.equal(r.core,true);
    assert.equal(r.slot,i%18);
    p=restored(p);
  }
  assert.equal(p.days.length,20);
  assert.equal(p.queue.length,40);
  assert.equal(p.reports.length,30);
  assert.equal(cores(p),40);
  assert.deepEqual(charge(p),[1,2]);
  assert.equal(p.gear,2);
  assert.equal(p.used,40);
  const remembered=p.queue.slice();
  for(let i=0;i<36;i++){
    const card=drawId(p,i);
    assert.equal(card.day,remembered[i].day);
    assert.deepEqual(card.problem,remembered[i].problem);
    assert.equal(card.id,i);
    p=restored(p);
    assert.equal(getCard(p,card.id).day,date(Math.floor(i/2)));
  }
  for(let i=0;i<4;i++){
    const id=i*11,old=getCard(p,id);
    assert.equal(drawId(p,id),old);
    assert.deepEqual(old.problem,remembered[id].problem);
    assert.equal(old.power,2);
    p=restored(p);
  }
  assert.equal(new Set(p.cards.map(c=>c.id)).size,36);
  assert.equal(draw(p,random),undefined);
  assert.equal(p.queue.length,0);
  assert.equal(finish(p,40).ticket,true);
});

test('core thresholds, companions and card checks survive revisiting a day and switching partners',()=>{
  const p=newPlayer();
  finish(p,1);
  const card=draw(p,random);
  p.ally=card.id;
  finish(p,1);
  assert.equal(card.trips,1);
  assert.deepEqual(charge(p),[]);
  assert.equal(level(p),0);
  finish(p,2);finish(p,3);
  assert.deepEqual(charge(p),[1]);
  assert.equal(level(p),1);
  finish(p,4);assert.equal(companionRank(card),1);
  const other=draw(p,()=>card.id===0 ? .26 : 0);
  p.ally=other.id;
  finish(p,5);p.ally=card.id;
  assert.equal(card.trips,4);
  finish(p,6);
  assert.deepEqual(charge(p),[2]);
  assert.equal(cores(p),0);
  assert.deepEqual(charge(p),[]);
  finish(p,7);finish(p,8);
  assert.equal(companionRank(card),2);
  assert.equal(other.trips,1);
  start(p,date(9),random);
  const expected=JSON.stringify(p);
  const model=exercise(card.problem);
  reviewCard(card,model,true);
  const help=exercise(card.problem);hint(help);self(help);
  reviewCard(card,help,false);
  assert.equal(JSON.stringify(p),expected);
  const ok=exercise(card.problem);self(ok);reviewCard(card,ok,false);
  assert.equal(card.checked,true);
  reviewCard(card,exercise(card.problem),true);
  assert.equal(card.checked,true);
  const baseline=JSON.parse(expected);
  baseline.cards[0].checked=true;
  assert.deepEqual(restored(p),baseline);
});

test('two simultaneous notebooks do not spend the same ticket or touch unrelated storage',()=>{
  const data=new Map([['old-app','ok']]);
  const store=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
  const a=new Notebook(store);
  finish(a.state,0); assert.ok(a.save());
  const b=new Notebook(store);
  const result=draw(a.state,()=>0);
  draw(b.state,()=>.99);
  assert.ok(a.save());
  assert.equal(b.save(),false);
  assert.equal(b.state.cards[0].id,result.id);
  assert.equal(b.state.cards.length,1);
  b.reset();
  assert.equal(a.sync(),true);
  assert.equal(a.state.days.length,0);
  assert.equal(data.get('old-app'),'ok');
  assert.equal(data.has(key),false);
});
test('invalid and unavailable storage are recoverable and leave existing data intact',()=>{
  const inaccessible=()=>{ throw Error('denied'); };
  const session=new Notebook(inaccessible);
  assert.equal(session.status,'temporary');
  finish(session.state);
  assert.equal(session.state.days.length,1);
  const store={getItem:()=>null,setItem:inaccessible,removeItem:inaccessible};
  const quota=new Notebook(()=>store);
  quota.save();
  assert.equal(quota.status,'temporary');
  for (const msg of ['not a JSON document','{}','null','{"version":1,"active":{}}']) {
    let saved=msg;
    const broken=new Notebook(()=>({
      getItem:()=>saved,setItem:(_,s)=>{saved=s;},removeItem:()=>{saved=null;}
    }));
    assert.equal(broken.status,'invalid');
    broken.save();
    assert.equal(saved,msg);
    broken.reset();
    assert.equal(saved,null);
  }
  const p=newPlayer();finish(p);
  p.reports[0].results[0].problem.a='<img>';
  assert.equal(parse(JSON.stringify(p)),undefined);
});
test('mixed assistance over 365 simulated days has stable saves and no repeated expressions',()=>{
  let p=newPlayer();
  for(let i=0;i<365;i++){
    p.settings.fixed=i%10;
    const grades=Array.from({length:5},()=>random()<.5?'self':random()<.5?'model':'help');
    finish(p,i,grades);
    if (i<180) {
      if (random()>.4) p.ally=draw(p,random).id;
      if (random()>.3) charge(p);
    }
    p=restored(p);
  }
  assert.equal(p.days.length,365);
  assert.equal(p.reports.length,30);
  assert.equal(p.power,365);
  assert.equal(p.queue.length,365-p.cards.length-p.cards.reduce((n,c)=>n+(c.power-c.trips)/2,0));
});
