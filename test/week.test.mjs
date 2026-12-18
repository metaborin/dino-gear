import {test} from 'node:test';
import assert from 'node:assert/strict';
import {home,results} from '../docs/js/base.js';
import {answer,expression,levels,validProblem} from '../docs/js/math.js';
import {shortUnit} from '../docs/js/modes.js';
import {parents} from '../docs/js/parents.js';
import {shift,weekday} from '../docs/js/period.js';
import {advance,hint,newPlayer,nextSlot,repeatSet,resume,startDrill,startMix,startToday,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {Notebook,parse} from '../docs/js/storage.js';
import {canPractice,studyOf} from '../docs/js/study.js';
import {rememberWeek,weeklyReview} from '../docs/js/week.js';
import {todayButton,weekPanel} from '../docs/js/weekView.js';

const today='2026-12-19',fixed=()=>.43;
const read=(p,d=today)=>weeklyReview(p,d);
const load=p=>{const restored=parse(JSON.stringify(p));assert.deepEqual(restored,p);return restored;};
const planned=(p,d)=>read(p,d).days.map(x=>x.step);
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
function checkLesson(m,step){
  assert.equal(m.step,step);assert.equal(m.drill,'unit');
  assert.equal(m.tasks.length,5);
  assert.equal(new Set(m.tasks.map(expression)).size,5);
  assert.ok(m.tasks.every(q=>validProblem(q)&&q.step===step));
}
const counts=steps=>levels.map((_,i)=>steps.filter(s=>s===i).length);
const spaced=steps=>assert.ok(steps.every((s,i)=>!i||s!==steps[i-1]),steps.join(','));

test('a beginner can start today’s basic check in one tap with no guess about weaknesses',()=>{
  const p=newPlayer(),copy=structuredClone(p);
  const w=read(p);
  assert.ok(w.first);assert.equal(w.done,false);assert.equal(w.advice.focus.length,0);
  assert.deepEqual(w.snapshot.steps,Array(7).fill(0));
  assert.deepEqual(w.days.map(x=>x.visit),[0,1,2,3,4,5,6]);
  const html=home(p,false);
  for(const cmd of ['start','today','review','units','parent'])assert.ok(html.includes('data-go="'+cmd+'"'));
  assert.match(html,/きょうのふくしゅう　５までの かず　５もん/);
  const family=parents(p,'',0,0);
  assert.match(family,/data-go="jump-weekplan"/);
  assert.match(family,/１週間の復習計画/);
  assert.match(family,/まずは５までの数/);
  assert.equal(rememberWeek(p,w),false);
  assert.deepEqual(p,copy);
  assert.equal(startDrill(p,'unit',0,fixed),undefined);
  checkLesson(startToday(p,today,fixed),0);
  finish(p);
  assert.equal(read(load(p)).done,true);
  assert.equal(p.drillClears,1);assert.equal(p.stage,0);assert.equal(p.visits[0],0);
  assert.equal(p.queue.length,1);assert.equal(p.power,1);
  assert.equal(p.study.scores[0].solo,5);
  assert.match(todayButton(read(p)),/できた！　もう５もん/);
});

test('dates, weekdays, lead, controls and frequency agree across the family and child views',()=>{
  const p=typical(),copy=structuredClone(p),w=read(p);
  const order=w.advice.choices.map(x=>x.pair.step);
  assert.deepEqual(order,[7,5,3]);
  assert.equal(w.today,order[0]);
  assert.equal(w.days.length,7);spaced(w.snapshot.steps);
  assert.deepEqual(order.map(s=>counts(w.snapshot.steps)[s]),[3,2,2]);
  const panel=weekPanel(w);
  assert.equal(panel.match(/<time datetime=/g).length,7);
  assert.equal(panel.match(/aria-current="date"/g).length,1);
  assert.equal(panel.match(/data-go="today"/g).length,1);
  assert.match(panel,/「くりさがり」を週3日/);
  assert.match(panel,/今日の復習　くりさがり　今日の５問/);
  assert.match(panel,/先に10から引いて/);
  assert.match(panel,/10から引いた答えを声に出す/);
  assert.match(todayButton(w),/きょうのふくしゅう　くりさがり　５もん/);
  assert.doesNotMatch(todayButton(w),/苦手|間違|重点|正答率|%/);
  assert.doesNotMatch(panel,/undefined|NaN|Infinity/);
  assert.deepEqual(p,copy);
  assert.equal(rememberWeek(p,w),true);
  assert.equal(rememberWeek(p,read(p)),false);
  assert.deepEqual(planned(load(p)),w.snapshot.steps);
  checkLesson(startToday(p,today,fixed),7);
});

test('a rolling week crosses leap day, school year, New Year and the start and end of daylight saving',()=>{
  for(const [start,last] of [['2028-02-26','2028-03-03'],['2026-03-28','2026-04-03'],
     ['2026-12-29','2027-01-04'],['2027-03-11','2027-03-17'],['2027-11-04','2027-11-10']]){
    const p=newPlayer(),w=read(p,start),view=weekPanel(w);
    assert.equal(w.days.at(-1).date,last);
    assert.equal(new Set(w.days.map(x=>weekday(x.date))).size,7);
    w.days.forEach((entry,i)=>{
      const date=shift(start,i);assert.equal(entry.date,date);assert.ok(view.includes('datetime="'+date+'"'));
    });
    assert.doesNotMatch(view,/NaN|undefined/);
  }
  assert.ok(weekPanel(read(newPlayer(),'2028-02-26')).includes('2/29（火）'));
});

test('one or two priorities get extra days, other studied topics fill gaps and every family limit is respected',()=>{
  const p=newPlayer();
  practise(p,2);practise(p,3);practise(p,6,'wwwws');
  const one=planned(p);
  assert.equal(one[0],6);assert.equal(counts(one)[6],4);spaced(one);
  assert.ok(one.includes(2)&&one.includes(3));
  practise(p,5,'hhhhs');
  const two=planned(p);
  assert.equal(counts(two)[6],4);assert.equal(counts(two)[5],2);spaced(two);
  const all=newPlayer();
  for(let i=0;i<10;i++)practise(all,i);
  assert.equal(new Set(planned(all)).size,7);
  for(let i=9;i>=0;i--){
    all.settings.limit=i;
    const w=read(all);
    assert.ok(w.days.every(d=>d.step<=i));if(i)spaced(w.snapshot.steps);
    rememberWeek(all,w);
    load(all);
  }
});

test('both buttons resume the exact lesson including wrong attempts, hints and unfinished input',()=>{
  let p=typical();
  const original=startUnit(p,2,fixed);typeNumber(original.current,'4');
  const saved=structuredClone(original),ticket=p.queue.length,power=p.power,stage=p.stage;
  const first=startToday(p,today,fixed);checkLesson(first,7);
  assert.deepEqual(p.paused,[saved]);
  respond(p);respond(p,today,'w');hint(first.current);first.current.move=1;typeNumber(first.current,'2');
  const held=structuredClone(first);
  assert.match(todayButton(read(p)),/つづき　あと 3もん/);
  assert.match(weekPanel(read(p)),/あと3問/);
  startMix(p,today,fixed);
  p=load(p);
  assert.deepEqual(startToday(p,today,fixed),held);
  assert.deepEqual(startToday(p,today,fixed),held);
  assert.equal(p.queue.length,ticket);assert.equal(p.power,power);
  p.active.current.input='';
  respond(p);respond(p);
  const r=respond(p,today,'s',false);
  assert.equal(r.step,7);assert.equal(r.drill,'unit');
  assert.equal(read(p).done,true);
  assert.equal(submit(p,r.id,4,false,today),undefined);
  assert.equal(p.queue.length,ticket+1);assert.equal(p.power,power+1);
  assert.equal(p.stage,stage);
  p=load(p);advance(p,fixed);
  // The rescue story advances after any completed set. The parked maths
  // lesson should otherwise be byte-for-byte identical.
  assert.deepEqual(resume(p,saved.id),{...saved,slot:nextSlot(p)});
  assert.match(weekPanel(read(p)),/５問達成/);
  assert.match(todayButton(read(p)),/できた！/);
  assert.equal(read(p).today,7);
});

test('all ten units launch five distinct questions, keep normal settings and allow another rewarded set',()=>{
  for(const [step] of levels.entries()){
    let p=newPlayer();
    p.settings.limit=step;p.settings.fixed=0;
    practise(p,step,'whsss');
    const settings=structuredClone(p.settings);
    const before=p.power,start=read(p);
    assert.equal(start.today,step);
    assert.ok(weekPanel(start).includes(shortUnit(step)));
    assert.ok(todayButton(start).includes(shortUnit(step)));
    const m=startToday(p,today,fixed);checkLesson(m,step);
    const report=finish(p);
    assert.equal(report.ticket,true);assert.equal(report.core,true);assert.equal(read(p).done,true);
    assert.match(results(p,report,false),/きょうのふくしゅう/);
    const again=startToday(p,today,fixed);
    assert.notEqual(again.id,m.id);checkLesson(again,step);
    respond(p);p=load(p);
    assert.equal(read(p).done,true);assert.equal(read(p).pending.id,again.id);
    assert.equal(startToday(p,today,fixed).id,again.id);
    finish(p);
    const third=repeatSet(p,today,fixed);checkLesson(third,step);
    finish(p);
    assert.equal(p.queue.length,before+3);assert.equal(p.power,before+3);
    assert.equal(p.drillClears,3);
    assert.deepEqual(p.settings,settings);
    assert.equal(read(p).done,true);
    assert.equal(read(load(p),shift(today,1)).done,false);
  }
});

test('the announced next lesson survives rolling dates and missed days without piling up work',()=>{
  let p=typical();
  const original=read(p);
  rememberWeek(p,original);
  for(let skip=1;skip<7;skip++){
    const day=shift(today,skip),forecast=read(p,day);
    assert.equal(forecast.today,original.days[skip].step);
    assert.equal(forecast.days[0].visit,original.days[skip].visit);
    assert.equal(forecast.done,false);
    const temp=structuredClone(p);
    checkLesson(startToday(temp,day,fixed),forecast.today);
    assert.equal(temp.power,p.power);
  }
  const future=shift(today,45);
  assert.equal(read(p,future).days.length,7);
  assert.ok(read(p,future).days.every(d=>canPractice(p,d.step)));
  for(let i=0;i<25;i++){
    const day=shift(today,i);
    const w=read(p,day);assert.equal(w.done,false);
    assert.deepEqual(planned(p,day),w.snapshot.steps);
    checkLesson(startToday(p,day,fixed),w.today);finish(p,day,i%2?'sssss':'wwhss');
    const after=read(p,day);
    assert.ok(after.done);assert.equal(after.today,w.today);
    const next=read(load(p),shift(day,1));
    assert.equal(next.today,after.days[1].step);
    assert.equal(next.days[0].visit,after.days[1].visit);
    const goals=week=>Array.from(weekPanel(week).matchAll(/class="week-aim">([^<]+)/g),x=>x[1]);
    assert.equal(goals(next)[0],goals(after)[1]);
    assert.equal(next.done,false);
    spaced(next.snapshot.steps);
    p=load(p);
  }
});

test('a fifth answer at midnight credits only the date of completion for the scheduled unit',()=>{
  let p=newPlayer();
  practise(p,6,'wwwhs');
  startToday(p,today,fixed);
  for(let i=0;i<4;i++)respond(p);
  p=load(p);
  const tomorrow=shift(today,1);
  assert.equal(startToday(p,tomorrow,fixed).results.length,4);
  finish(p,tomorrow);
  assert.ok(!read(p).done&&read(p,tomorrow).done);
  assert.equal(p.queue.length,2);assert.equal(p.power,2);assert.equal(p.reports[0].day,tomorrow);
  assert.equal(p.study.daily.find(d=>d.day===tomorrow).units[0].total,1);
  assert.equal(read(load(p),shift(tomorrow,1)).done,false);
});

test('a lower limit replaces out-of-range units without losing the original paused review',()=>{
  const p=typical();
  const current=startToday(p,today,fixed);
  respond(p);const held=structuredClone(current);
  p.settings.limit=3;
  const after=read(p);rememberWeek(p,after);
  assert.ok(after.days.every(d=>d.step<=3));
  assert.equal(after.today,3);
  checkLesson(startToday(p,today,fixed),3);
  assert.deepEqual(p.paused,[held]);
  assert.equal(read(p).done,false);
  p.settings.limit=1;
  assert.equal(read(p).first,true);
  assert.deepEqual(planned(p),Array(7).fill(0));
  checkLesson(startToday(p,today,fixed),0);
  assert.deepEqual(resume(load(p),held.id),held);
});

test('only finishing the scheduled unit as a review marks the day, even after the last 30 reports roll over',()=>{
  const p=typical();
  rememberWeek(p,read(p));
  startDrill(p,'unit',5,fixed);finish(p);assert.equal(read(p).done,false);
  practise(p,7);assert.equal(read(p).done,false);
  startDrill(p,'unit',7,fixed);
  finish(p);
  assert.equal(read(p).done,true);
  const awardCount=p.queue.length;
  for(let i=0;i<31;i++)practise(p,3);
  assert.equal(p.queue.length,awardCount+31);
  assert.equal(p.reports.length,30);assert.ok(p.reports.every(r=>!r.drill));
  assert.equal(read(load(p)).done,true);
  assert.equal(read(p,shift(today,1)).done,false);
});

test('limited and old data stay usable with no unearned assessment or changes to existing records',()=>{
  const p=newPlayer();
  practise(p,4,'swmmm');
  assert.equal(read(p).today,4);
  assert.equal(read(p).advice.focus.length,0);
  assert.doesNotMatch(weekPanel(read(p)),/class="week-priority"/);
  delete p.study.daily;
  const backup=structuredClone(p);
  const w=read(p);
  weekPanel(w);todayButton(w);
  assert.deepEqual(p,backup);
  assert.equal(w.today,4);
  const old=read(p,'2027-04-21');
  assert.equal(old.today,4);assert.equal(old.advice.focus.length,0);
  checkLesson(startToday(p,'2027-04-21',fixed),4);
  load(p);
});

test('an invalid optional plan is discarded without losing the notebook, and a stale tab cannot overwrite a completion',()=>{
  const p=typical();
  rememberWeek(p,read(p));
  const good=structuredClone(p.reviewWeek);
  const original=structuredClone(p);delete original.reviewWeek;
  for(const bad of [null,{},true,{...good,day:'2026-02-30'},{...good,steps:[0]},
     {...good,steps:[99,...good.steps.slice(1)]},{...good,visits:[1,2,3,4,5,6,7]},
     {...good,done:'yes'},{...good,day:'2021-11-01',done:true}]){
    const restored=parse(JSON.stringify({...p,reviewWeek:bad}));
    assert.deepEqual(restored,original);
    assert.deepEqual(planned(restored),planned(original));
  }
  let data=JSON.stringify(p);
  const store=()=>({getItem:()=>data,setItem:(_,x)=>{data=x},removeItem:()=>{data=null}});
  const active=new Notebook(store),stale=new Notebook(store);
  startToday(active.state,today,fixed);finish(active.state);
  assert.equal(active.save(),true);
  startToday(stale.state,today,fixed);
  assert.equal(stale.save(),false);
  assert.ok(read(stale.state).done);
  assert.equal(stale.state.queue.length,p.queue.length+1);
  const restored=new Notebook(store);
  assert.ok(read(restored.state).done);
  restored.reset();assert.deepEqual(restored.state,newPlayer());
  assert.equal(studyOf(restored.state).scores[7].total,0);
});

test('a priority that leaves the comparison window keeps its announced date, but a new upper limit overrides it',()=>{
  const p=newPlayer();
  for(const step of [1,2,3,6,7])practise(p,step,step===7?'wwwww':step===6?'wwwws':'wwsss',step===6?-6:-1);
  const prior=read(p);
  assert.deepEqual(prior.advice.choices.map(x=>x.pair.step),[7,6,1]);
  assert.equal(prior.days[1].step,6);
  rememberWeek(p,prior);
  const tomorrow=shift(today,1),newWeek=read(p,tomorrow);
  assert.ok(!newWeek.advice.choices.some(x=>x.pair.step===6));
  assert.equal(newWeek.today,6);
  checkLesson(startToday(p,tomorrow,fixed),6);
  finish(p,tomorrow);
  assert.ok(read(load(p),tomorrow).done);
  p.settings.limit=3;
  const changed=read(p,tomorrow);
  assert.ok(changed.days.every(x=>x.step<=3));assert.equal(changed.done,false);
});

test('the day’s prompt stays with the unit when the previous week of hinted answers moves out of range',()=>{
  const p=newPlayer();
  practise(p,7,'wwwww',-1);
  practise(p,5,'hhhhs',-6);
  const week=read(p);
  assert.equal(week.days[1].step,5);
  rememberWeek(p,week);
  const tomorrow=read(p,shift(today,1));
  const goals=w=>Array.from(weekPanel(w).matchAll(/class="week-aim">([^<]+)/g),x=>x[1]);
  assert.equal(goals(tomorrow)[0],goals(week)[1]);
  assert.equal(week.days[1].assessment.reason,'hints');
  assert.equal(tomorrow.days[0].assessment.reason,'gap');
});
