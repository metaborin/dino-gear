import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carryFrom,incoming} from '../docs/js/carry.js';
import {answer,levels} from '../docs/js/math.js';
import {shift} from '../docs/js/period.js';
import {block,historyWeeks,logOf,planBlocks,unitWeeks,weekEnd,weekStart,withForecast} from '../docs/js/planLog.js';
import {initialPlanFilter,planReport} from '../docs/js/planView.js';
import {advance,hint,newPlayer,startDrill,startToday,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {parse} from '../docs/js/storage.js';
import {change} from '../docs/js/trends.js';
import {rememberWeek,weeklyReview} from '../docs/js/week.js';
import {weekPanel} from '../docs/js/weekView.js';

const today='2026-12-19',fixed=()=>.43;
const read=(p,d=today)=>weeklyReview(p,d);
const load=p=>{const restored=parse(JSON.stringify(p));assert.deepEqual(restored,p);return restored;};
function respond(p,day=today,mode='s',next=true){
  const m=p.active,i=m.results.length,ex=m.current,correct=answer(ex.problem);
  const enter=n=>{
    for(const digit of String(n))typeNumber(ex,digit);
    return submit(p,m.id,i,false,day);
  };
  if(mode==='w')enter(ex.choices.length?ex.choices.find(v=>v!==correct):correct?0:1);
  if(mode==='h')hint(ex);
  const result=mode==='m'?submit(p,m.id,i,true,day):enter(correct);
  assert.ok(ex.outcome);
  if(next)advance(p,fixed);
  return result;
}
function finish(p,day=today,pattern='sssss'){
  let report;
  while(p.active)report=respond(p,day,pattern[p.active.results.length]);
  return report;
}
function practise(p,step,style='sssss',offset=0){
  const stamp=shift(today,offset);
  startUnit(p,step,fixed,stamp);finish(p,stamp,style);
}
function typical(){
  const p=newPlayer();
  for(const s of [3,5,7,6])practise(p,s,s===6?'wwwws':'sssss',-8);
  practise(p,3,'wwsss',-4);practise(p,5,'hhhhs',-2);
  practise(p,7,'wwwws',-1);practise(p,6,'sssss');
  return p;
}

const weekOf=(p,day=today)=>block(p.planLog,weekStart(p.planLog.start,day),day);
const reports=(p,day=today,index=0,metric='correct')=>
  weekPanel(read(p,day),{...initialPlanFilter(),open:true,index,metric});
const score=(total,correct=total,solo=correct)=>({total,correct,solo});

test('a preview has no missed days and does not save a blank notebook',()=>{
  const p=newPlayer(),original=structuredClone(p);
  assert.equal(rememberWeek(p,read(p)),false);
  assert.equal(planBlocks(logOf(p,today),today).length,0);
  const html=reports(p);
  assert.match(html,/仮の予定/);
  assert.match(html,/計画の達成率/);
  assert.match(html,/0 \/ 7日/);
  assert.equal(html.match(/class="day-future"/g).length,6);
  assert.equal(html.match(/class="day-today"/g).length,1);
  assert.doesNotMatch(html,/day-missed|plan-unit-head.*plan-diff|NaN|undefined|Infinity/);
  assert.deepEqual(p,original);
});

test('one scheduled set earns a day, more sets add first answers, and other work is excluded',()=>{
  let p=newPlayer();
  practise(p,6,'wwwss',-1);
  rememberWeek(p,read(p));
  const m=startToday(p,today,fixed);
  for(const how of 'whss')respond(p,today,how);
  assert.equal(weekOf(p).done,0);
  assert.deepEqual(weekOf(p).units[0].score,score(0));
  const final=respond(p,today,'s',false);
  assert.equal(submit(p,m.id,4,false,today),undefined);
  assert.ok(final.ticket&&final.core);
  const first=weekOf(p);
  assert.deepEqual([first.percent,first.done,first.due,first.missed],[14,1,1,0]);
  const one=first.units[0];
  assert.deepEqual(one.before,score(5,2));
  assert.deepEqual(one.score,score(5,4,3));
  assert.deepEqual(one.after,score(10,6,5));
  assert.equal(change(one,'correct'),20);
  assert.equal(change(one,'solo'),10);
  assert.equal(one.weak,true);
  assert.match(reports(p),/＋20ポイント/);
  assert.match(reports(p,today,0,'solo'),/＋10ポイント/);
  p=load(p);advance(p,fixed);
  practise(p,6,'wwwww');
  assert.deepEqual(weekOf(p).units[0],one);
  startDrill(p,'unit',6,fixed);finish(p);
  const a=weekOf(p);
  assert.deepEqual([a.percent,a.done,a.units[0].done],[14,1,1]);
  assert.deepEqual(a.units[0].score,score(10,9,8));
  assert.deepEqual(a.units[0].before,score(5,2));
  assert.deepEqual(a.units[0].after,score(15,11,10));
  assert.deepEqual(p.study.scores[6],score(20,11,10));
  assert.equal(a.units[0].weak,false);
  assert.equal(p.power,4);assert.equal(p.queue.length,4);
  assert.deepEqual(weekOf(load(p)),a);
});

test('the weekly baseline excludes pending answers and other types of drills',()=>{
  const p=typical();
  rememberWeek(p,read(p));
  assert.equal(read(p).today,7);
  startDrill(p,'unit',5,fixed);finish(p);
  startDrill(p,'mistakes',-1,fixed);finish(p);
  assert.equal(weekOf(p).done,0);
  const base={...p.study.scores[7]};
  startUnit(p,7,fixed,today);respond(p);respond(p,today,'w');
  const parked=structuredClone(p.active);
  startToday(p,today,fixed);finish(p);
  assert.deepEqual(p.paused,[parked]);
  const u=weekOf(load(p)).units.find(x=>x.step===7);
  assert.deepEqual(u.before,base);assert.deepEqual(u.score,score(5));
  assert.equal(u.after.total,base.total+5);
  assert.equal(u.after.total,p.study.scores[7].total-2);
  assert.equal(weekOf(p).done,1);
});

test('finishing by looking at examples counts a day but does not invent wrong answers',()=>{
  const p=newPlayer();
  startToday(p,today,fixed);finish(p,today,'mmmmm');
  const w=weekOf(load(p));
  assert.equal(w.done,1);assert.equal(w.percent,14);
  assert.equal(w.units[0].weak,false);
  assert.equal(w.units[0].after,undefined);
  assert.deepEqual(carryFrom(w.units),[]);
  assert.match(reports(p),/見本だけ/);
  assert.doesNotMatch(reports(p),/class="plan-rate/);
  startToday(p,today,fixed);finish(p,today,'shwmm');
  const u=weekOf(load(p)).units[0];
  assert.equal(u.weak,false);assert.equal(u.done,1);
  assert.deepEqual(u.score,score(3,2,1));
  assert.equal(change(u,'correct'),undefined);
  assert.match(reports(p),/復習前の解答がない/);
  assert.match(reports(p),/復習分 2 \/ 3問（66.7%）/);
});

test('a paused set earns credit only on the day and week of its fifth answer',()=>{
  let p=newPlayer();practise(p,2,'sssss',-2);
  rememberWeek(p,read(p));
  const last=shift(today,6),next=shift(today,7);
  startToday(p,last,fixed);
  for(let i=0;i<4;i++)respond(p,last);
  p=load(p);
  assert.equal(startToday(p,next,fixed).results.length,4);
  finish(p,next);
  const [current,previous]=planBlocks(load(p).planLog,next);
  assert.deepEqual([previous.percent,previous.done,previous.missed],[0,0,7]);
  assert.deepEqual([current.percent,current.done,current.missed],[14,1,0]);
  assert.deepEqual(current.units[0].score,score(5));
  assert.equal(p.study.daily.find(d=>d.day===next).units[0].total,1);
  assert.equal(previous.units[0].score.total,0);
  assert.equal(current.from,next);
});

test('the 7-day boundary stays anchored on the first saved plan across calendar changes',()=>{
  for(const [start,last] of [['2028-02-26','2028-03-03'],['2026-03-28','2026-04-03'],
     ['2026-12-29','2027-01-04'],['2027-03-11','2027-03-17'],['2027-11-04','2027-11-10']]){
    assert.equal(weekEnd(start),last);
    assert.equal(weekStart(start,last),start);
    assert.equal(weekStart(start,shift(last,1)),shift(start,7));
    assert.equal(weekStart(start,shift(start,-2)),shift(start,-7));
    const p=newPlayer();
    for(let i=0;i<10;i++){
      const day=shift(start,i);
      if(i===1||i===4||i===6)continue;
      startToday(p,day,fixed);finish(p,day);
    }
    const weeks=planBlocks(load(p).planLog,shift(start,9));
    assert.deepEqual(weeks.map(x=>[x.done,x.missed,x.percent]),[[3,0,43],[4,3,57]]);
    assert.deepEqual(weeks.map(x=>x.rows.length),[7,7]);
    assert.equal(weeks[1].to,last);
    assert.equal(weeks[0].units[0].score.total,15);
    assert.equal(weeks[1].units[0].score.total,20);
    assert.equal(new Set(p.planLog.days.map(r=>r.date)).size,p.planLog.days.length);
    if(start==='2026-12-29')assert.match(reports(p,shift(start,9),1),/2026\/12\/29〜2027\/1\/4/);
  }
});

test('weakness uses the scheduled answers, exact cutoffs, and the five-answer minimum',()=>{
  const day=shift(today,1);
  const rows=[score(5,3),score(10,8,7),score(5,5,3),score(4,0),score(10,8,6),
    score(5),score(5,4)].map((s,step)=>({date:shift(today,-step),step,done:true,
      before:step===5?score(250,0):score(250),score:s})).reverse();
  const units=unitWeeks(rows,day);
  assert.deepEqual(carryFrom(units).map(c=>c.step),[0,2,4]);
  assert.equal(units.find(u=>u.step===5).weak,false);
  const both=unitWeeks([...rows,{date:today,step:0},{date:day,step:1},{date:shift(day,1),step:3}],day);
  assert.deepEqual(carryFrom(both)[0],{step:0,weak:true,missed:1});
  assert.equal(carryFrom(both).length,3);
  assert.equal(both.find(u=>u.step===1).missed,0);
  assert.equal(both.find(u=>u.step===3).missed,0);
});

test('a missed unit, a low score and frequent hints each earn a place next week',()=>{
  const p=newPlayer();
  for(let s=0;s<10;s++)practise(p,s,'sssss',-1);
  for(let i=0;i<7;i++){
    const date=shift(today,i);
    const w=read(p,date);
    rememberWeek(p,w);
    if(i===1)continue;
    startToday(p,date,fixed);finish(p,date,i===0?'wwwws':i===2?'hhhhs':'sssss');
  }
  const date=shift(today,7),prior=block(p.planLog,today,date);
  const expected=carryFrom(prior.units);
  assert.ok(expected.some(c=>c.missed));assert.ok(expected.some(c=>c.weak));
  const w=read(p,date);rememberWeek(p,w);
  const reload=read(load(p),date);
  assert.deepEqual(reload.snapshot,w.snapshot);
  assert.equal(w.days.length,7);
  assert.ok(w.days.every((row,i)=>!i||row.step!==w.days[i-1].step));
  for(const c of expected)assert.ok(w.days.some(row=>row.step===c.step&&row.carry?.step===c.step));
  assert.deepEqual(incoming(p.planLog,date,date),expected);
  assert.match(weekPanel(w),/class="week-carry"/);
  const html=reports(p,date,1);
  assert.match(html,/翌週への引き継ぎ/);assert.match(html,/計画日/);
  assert.match(html,/復習分の正答率/);assert.match(html,/1日未達成/);
  assert.match(html,/6 \/ 7日/);assert.match(html,/86%/);
  assert.equal(startToday(p,date,fixed).tasks.length,5);
});

test('after a break all seven missed units fit without assigning invented days or extra sets',()=>{
  const p=newPlayer();
  for(const [step] of levels.entries())practise(p,step,'sssss',-10);
  const original=[9,3,8,4,6,7,5];
  p.reviewWeek={day:today,steps:original,visits:original.map(()=>0)};
  p.planLog=logOf(p,today);
  for(const skip of [7,8,9,10,11,12,13,14,19,27,40,70]){
    const player=load(p),date=shift(today,skip);
    const w=read(player,date);
    assert.deepEqual(new Set(w.snapshot.steps),new Set(original));
    assert.equal(w.days.length,7);
    assert.ok(w.days.every(d=>d.carry?.missed===1));
    rememberWeek(player,w);
    assert.deepEqual(read(load(player),date).snapshot,w.snapshot);
    assert.equal(player.planLog.days.length,14);
    const weeks=planBlocks(player.planLog,date);
    assert.equal(weeks.length,2);assert.equal(weeks[1].missed,7);
    assert.equal(weeks[0].missed,0);
    assert.equal(weeks[0].rows.length,7-skip%7);
    if(skip%7)assert.match(reports(player,date),/記録なし/);
    if(skip>7)assert.match(reports(player,date,1),/再開後の計画/);
    if(skip>=14)assert.match(weekPanel(w),/前回分/);
    assert.doesNotMatch(reports(player,date),/NaN|undefined|Infinity/);
  }
});

test('current-day progress survives a new family limit and old scores stay in their original unit',()=>{
  const p=typical();
  startToday(p,today,fixed);finish(p,today,'wwwws');
  const done=structuredClone(p.planLog.days[0]);
  assert.equal(done.step,7);
  p.settings.limit=3;
  const reduced=weeklyReview(p,today,undefined,true);
  assert.ok(reduced.days.every(d=>d.step<=3));
  rememberWeek(p,reduced);
  assert.deepEqual(weekOf(p).rows[0],done);
  assert.match(weekPanel(read(p)),/変更前の「くりさがり」で達成済み/);
  startToday(p,today,fixed);finish(p);
  assert.deepEqual(weekOf(load(p)).rows[0],done);
  assert.equal(weekOf(p).done,1);
  const next=shift(today,7),w=read(p,next);rememberWeek(p,w);
  assert.ok(w.days.every(d=>d.step<=3));
  assert.match(reports(p,next,1),/練習範囲の上限外/);
  assert.doesNotMatch(reports(p,next),/くりさがり/);
});

test('old bookmarks preserve the check mark without reconstructing scores or unrelated history',()=>{
  const p=typical();
  startToday(p,today,fixed);finish(p);
  delete p.planLog;
  const legacy=load(p);
  const w=read(legacy);
  assert.equal(w.done,true);
  assert.equal(legacy.planLog,undefined);
  assert.equal(planBlocks(w.log,today).length,1);
  const first=block(w.log,today,today);
  assert.deepEqual([first.done,first.due,first.missed,first.percent],[1,1,0,14]);
  assert.ok(first.units[0].partial);
  assert.match(reports(legacy),/更新前の内訳/);
  assert.doesNotMatch(reports(legacy),/class="plan-rate/);
  assert.equal(rememberWeek(legacy,w),true);
  assert.deepEqual(load(legacy).planLog,w.log);
  assert.equal(rememberWeek(legacy,read(legacy)),false);
  startToday(legacy,today,fixed);finish(legacy,today,'wwwww');
  const known=weekOf(legacy).units[0];
  assert.ok(known.weak&&known.partial);
  assert.equal(known.before.total,legacy.study.scores[7].total-5);
  assert.equal(known.after.total,known.before.total+5);
  assert.deepEqual(known.score,score(5,0));
  assert.match(reports(legacy),/更新後に記録できた復習分だけ/);
  assert.match(reports(legacy),/class="plan-rate after"/);
  const unrecorded=structuredClone(legacy);delete unrecorded.planLog;delete unrecorded.reviewWeek;
  assert.equal(logOf(unrecorded,today).days.length,0);
});

test('a malformed optional log is ignored in isolation and the current plan remains recoverable',()=>{
  const p=newPlayer();
  startToday(p,today,fixed);finish(p);
  const original=structuredClone(p);delete original.planLog;
  const entry=p.planLog.days[0],log=(...days)=>({start:today,days});
  for(const bad of [null,{},[],false,log(),{...p.planLog,start:'2026-02-30'},log(entry,entry),
     log(null),log({...entry,date:'2026-12-18'}),log({...entry,date:'2026-12-20'}),
     log({...entry,step:10}),log({...entry,step:1.5}),log({...entry,done:undefined}),
     log({...entry,done:'yes'}),log({...entry,score:score(1,2)}),log({...entry,score:score(10,2,3)}),
     log({...entry,before:score(-1)}),log({...entry,before:undefined}),log({...entry,partial:false}),
     log({date:today,step:2,done:true}),log({date:today,step:2,partial:true}),
     log(p.planLog.days[2],p.planLog.days[1]),log(...Array(372).fill(entry))]){
    const restored=parse(JSON.stringify({...p,planLog:bad}));
    assert.deepEqual(restored,original);
    assert.equal(read(restored).done,true);
  }
});

test('weekly results outlive the detailed histories, stay bounded and show six bars at a time',()=>{
  const p=newPlayer();
  for(let i=0;i<372;i++){
    const date=shift(today,i);
    startToday(p,date,fixed);finish(p,date,i%2?'sssss':'wssss');
  }
  const end=shift(today,371),known=planBlocks(load(p).planLog,end);
  assert.equal(p.reports.length,30);
  assert.equal(p.study.trend.length,365);
  assert.equal(known.length,historyWeeks);
  assert.equal(known[0].done,1);assert.equal(known.at(-1).done,7);
  assert.equal(known.at(-1).from,shift(today,14));
  assert.equal(known.at(-1).units[0].score.total,35);
  assert.equal(known.at(-1).units[0].before.total,70);
  assert.ok(p.planLog.days.length<=(historyWeeks+1)*7);
  const backup=structuredClone(p);
  for(const i of [0,2,30,51,999]){
    const html=reports(p,end,i,'solo');
    assert.equal(html.match(/class="plan-column"/g).length,6);
    assert.equal(html.match(/<option value=/g).length,52);
    assert.match(html,/aria-label="表示する復習計画の週"/);
    assert.match(html,/data-go="planstats-solo"[^>]*aria-pressed="true"/);
    assert.match(html,/data-go="planstats-week-\d+"[^>]*aria-pressed="true"/);
    assert.doesNotMatch(html,/NaN|undefined|Infinity/);
  }
  assert.deepEqual(p,backup);
  const reset=shift(today,-900);
  const w=read(p,reset);
  assert.ok(withForecast(w.log,w.snapshot).days.some(r=>r.date===reset));
  assert.match(planReport(w,initialPlanFilter()),/0 \/ 4日/);
  assert.match(planReport(w,initialPlanFilter()),/予定の記録がない日/);
});
