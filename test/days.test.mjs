import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answer,levels} from '../docs/js/math.js';
import {advance,clears,hint,newPlayer,resume,startDrill,startMix,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {dayScore,realDay,shift,weekday,bounds,chartDays,initialPeriod,lengthOf,periodStats,rangeError,rateGroups} from '../docs/js/period.js';
import {dailyOf} from '../docs/js/days.js';
import {studyOf,rate,totals} from '../docs/js/study.js';
import {comparisons,historyOf} from '../docs/js/trends.js';
import {dailyView} from '../docs/js/dailyView.js';
import {defaultFilter,records} from '../docs/js/records.js';
import {parse} from '../docs/js/storage.js';
import {parents} from '../docs/js/parents.js';

const today='2026-12-18',prev='2026-12-17',fixed=()=>.37;
const study=p=>dailyOf(p,studyOf(p));
const filter=(extra={})=>({...initialPeriod(),...extra});
const stats=(p,step=-1,extra={},to=today)=>periodStats(study(p),filter(extra),step,to);
const show=(p,step=-1,extra={})=>dailyView(p,studyOf(p),filter(extra),step,today);
const single=day=>filter({span:'custom',from:day,to:day});
const score=(total,correct,solo=correct)=>({total,correct,solo});
const count=(p,day,step=-1)=>dayScore(study(p).find(d=>d.day===day),step);
function restore(p) {
  const loaded=parse(JSON.stringify(p));assert.deepEqual(loaded,p);return loaded;
}
function respond(p,style='s',date=today) {
  const m=p.active,ex=m.current,i=m.results.length;
  const n=answer(ex.problem);
  const wrong=ex.choices.length?ex.choices.find(v=>v!==n):n?0:1;
  const enter=x=>{for(const c of String(x))typeNumber(ex,c);submit(p,m.id,i,false,date)};
  if(style==='m'){submit(p,m.id,i,true,date);return;}
  if(style==='h')hint(ex);
  if(style==='w'||style==='d'||style==='pause'){
    enter(wrong);
    if(style==='pause')return;
    if(style==='d'){enter(wrong);return;}
  }
  enter(n);
}
function finish(p,date=today,plan='sssss'){
  while(p.active){
    const m=p.active;
    if(!m.current.outcome)respond(p,plan[m.results.length],date);
    assert.ok(m.current.outcome);
    advance(p,fixed);
  }
}
function run(p,step,date=today,plan='sssss'){
  startUnit(p,step,fixed,date);
  finish(p,date,plan);
}
function review(p,step,date=today,plan='sssss'){
  startDrill(p,'unit',step,fixed);finish(p,date,plan);
}

test('local-date periods include both endpoints and handle different month lengths and leap days',()=>{
  const period=(span,to)=>bounds(filter({span}),to);
  assert.deepEqual(period('week',today),{from:'2026-12-12',to:today});
  assert.deepEqual(period('week','2027-01-03'),{from:'2026-12-28',to:'2027-01-03'});
  assert.equal(period('month',today).from,'2026-11-19');
  assert.equal(period('month','2027-01-01').from,'2026-12-02');
  assert.equal(period('month','2027-03-31').from,'2027-03-01');
  assert.equal(period('month','2028-03-30').from,'2028-03-01');
  assert.equal(period('month','2028-02-29').from,'2028-01-30');
  assert.equal(period('quarter','2028-05-31').from,'2028-03-01');
  assert.equal(weekday(today),'金');
  for(let i=0;i<731;i++){
    const to=shift('2026-12-01',i);
    assert.equal(lengthOf(period('week',to)),7);
    const month=lengthOf(period('month',to));
    const quarter=lengthOf(period('quarter',to));
    assert.ok(month>=28&&month<=31&&quarter>=89&&quarter<=92);
  }
});

test('date validation catches invalid, incomplete, reversed and future ranges',()=>{
  assert.equal(realDay('2028-02-29'),true);
  for(const d of ['2026-02-29','2026-13-03','2026-11-31','2026-11-0','bad','',null])assert.equal(realDay(d),false);
  assert.equal(rangeError(today,today,today),'');
  assert.match(rangeError('',today,today),/入力/);
  assert.match(rangeError(today,prev,today),/開始日/);
  assert.match(rangeError(today,'2026-12-19',today),/今日/);
  assert.deepEqual(bounds(single(prev),today),{from:prev,to:prev});
  assert.equal(shift('2028-03-01',-1),'2028-02-29');
});

test('unanswered days show zero volume and no percentage, while wrong answers can give genuine 0%',()=>{
  const p=newPlayer(),before=structuredClone(p);
  const empty=stats(p);
  assert.equal(empty.rows.length,7);
  assert.equal(empty.active,0);
  assert.equal(rate(empty.score),'—');
  assert.match(show(p),/解答の記録はありません/);
  assert.doesNotMatch(show(p),/NaN|Infinity|undefined/);
  assert.match(records(p,defaultFilter()),/集計期間/);
  assert.match(parents(p,'',0,0),/期間別の記録/);
  assert.deepEqual(p,before);
  run(p,6,prev,'wwwww');
  const s=stats(p);
  assert.equal(s.index,5);
  assert.equal(rate(s.rows[5].score),'0%');
  assert.equal(rate(s.rows[6].score),'—');
  assert.deepEqual(s.rows[5].score,score(5,0));
  assert.match(show(p),/5問　正答率 0%　ヒントなし 0%/);
  assert.match(show(p,-1,{day:today}),/2026年12月18日　解答なし/);
});

test('the first submission controls the day including a miss and retry on opposite sides of midnight',()=>{
  let p=newPlayer();
  const m=startUnit(p,7,fixed);
  submit(p,m.id,0,false,prev);
  assert.equal(study(p).length,0);
  respond(p,'s',prev);advance(p);
  respond(p,'pause',prev);
  assert.deepEqual(count(p,prev),score(2,1));
  p=restore(p);
  finish(p,today,'sshss');
  assert.deepEqual(count(p,prev),score(2,1));
  assert.deepEqual(count(p,today),score(3,3,2));
  assert.deepEqual(stats(p).score,score(5,4,3));
  assert.equal(stats(p).active,2);
  assert.equal(clears(p),1);
  assert.equal(p.queue.length,1);
  restore(p);
});

test('period rates use weighted counts and the actual topic, excluding examples and second tries',()=>{
  const p=newPlayer();
  run(p,2,prev,'wmmmm');
  run(p,2,today,'shsss');
  run(p,6,today,'hdwwm');
  review(p,2,today,'hwwss');
  const a=stats(p,2);
  assert.deepEqual(a.score,score(11,8,6));
  assert.deepEqual(a.scores[6],score(4,1,0));
  assert.equal(rate(a.score,'correct',true),'72.7%');
  assert.equal(rate(a.score,'solo',true),'54.5%');
  assert.deepEqual(stats(p).score,score(15,9,6));
  assert.deepEqual(stats(p,-1,single(prev)).score,score(1,0));
  assert.deepEqual(stats(p,-1,single(today)).score,score(14,9,6));
  assert.equal(stats(p,6).active,1);
  assert.equal(stats(p,3).active,0);
  assert.deepEqual(comparisons(historyOf(p))[0].after,stats(p).score);
  restore(p);
});

test('each mixed question belongs to its own unit, including interrupted practice and later review',()=>{
  let p=newPlayer();
  const m=startMix(p,prev,fixed);
  const byUnit=levels.map(()=>score(0,0));
  for(let i=0;i<3;i++){
    const step=m.current.problem.step;
    respond(p,i===1?'w':'s',prev);
    byUnit[step].total++;
    if(i!==1){byUnit[step].correct++;byUnit[step].solo++;}
    advance(p,fixed);
  }
  assert.deepEqual(stats(p).scores,byUnit);
  startDrill(p,'mistakes',-1,fixed);
  assert.equal(p.paused.length,1);
  finish(p,prev,'shwww');
  assert.deepEqual(count(p,prev),score(8,4,3));
  p=restore(p);resume(p,m.id);finish(p,today);
  assert.deepEqual(count(p,prev),score(8,4,3));
  assert.deepEqual(count(p,today),score(2,2));
  assert.deepEqual(stats(p).scores,p.study.scores);
  assert.equal(p.drillClears,1);
  assert.equal(p.mixClears,1);
  restore(p);
});

test('custom ranges use daily detail without truncating the combined summary across pages or years',()=>{
  const p=newPlayer(),from='2025-12-30',period=filter({span:'custom',from,to:today});
  for(let i=0;i<lengthOf(period);i++){
    if(i%3===0)run(p,i%10,shift(from,i),'whsss');
  }
  const whole=stats(p,-1,period);
  assert.equal(whole.rows.length,91);
  assert.ok(whole.rows.length<=chartDays);
  assert.equal(whole.pages,4);
  assert.equal(whole.rows.at(-1).day,today);
  assert.deepEqual(whole.score,totals(p.study));
  assert.equal(p.reports.length,30);
  const days=[];
  for(let window=0;window<whole.pages;window++){
    const part=stats(p,-1,{...period,window});
    assert.deepEqual(part.scores,whole.scores);
    days.unshift(...part.rows.map(r=>r.day));
  }
  assert.deepEqual(days,Array.from({length:lengthOf(period)},(_,i)=>shift(from,i)));
  assert.deepEqual(count(restore(p),from),score(5,4,3));
  assert.equal(stats(p).active,study(p).filter(r=>r.day>=shift(today,-6)).length);
  assert.equal(stats(p,-1,{span:'month'}).active,10);
  assert.match(show(p,-1,period),/日別グラフの表示期間/);
});

test('an individual date and range boundary are exact on the first and last included day',()=>{
  const p=newPlayer();
  for(const day of ['2026-11-18','2026-11-19','2026-12-11','2026-12-12',today,'2026-12-19']){
    run(p,2,day);
  }
  assert.equal(stats(p).score.total,10);
  assert.equal(stats(p,-1,{span:'month'}).score.total,20);
  assert.equal(stats(p,-1,{span:'quarter'}).score.total,25);
  assert.equal(stats(p,-1,single(today)).score.total,5);
  assert.doesNotMatch(show(p,-1,single(today)),/日付が分からない\d+問/);
  assert.doesNotMatch(show(p,-1,single(today)),/id="day-cursor"/);
  const earlier=stats(p,2,{day:'2026-12-12'});
  assert.equal(earlier.index,0);
  assert.equal(stats(p,2,{day:'2026-12-19'}).index,6);
});

test('import matches identical same-day reviews without double counting or mutating on read',()=>{
  const p=newPlayer();run(p,6,'2026-12-14');
  for(let i=0;i<45;i++)review(p,6,prev,'shwws');
  assert.equal(p.reports.length,30);
  assert.equal(p.study.trend.length,45);
  delete p.study.daily;
  const original=structuredClone(p);
  assert.deepEqual(count(p,prev),score(225,135,90));
  const old=stats(p);
  assert.equal(old.partial,true);
  assert.equal(old.legacy,true);
  assert.equal(old.rows.find(d=>d.day==='2026-12-14').partial,true);
  assert.match(show(p),/一部の履歴が残っていない/);
  assert.match(show(p),/全単元の累計230問のうち、日付が分からない5問/);
  assert.match(show(p,6),/くりあがりの累計230問のうち、日付が分からない5問/);
  assert.match(show(p,6,single('2026-12-14')),/解答の内訳がありません/);
  assert.doesNotMatch(show(p,7),/日付が分からない\d+問/);
  parents(p,'',0,0);records(p,{...defaultFilter(),tab:'daily'});
  assert.deepEqual(original,p);
  run(p,2,today);
  assert.deepEqual(count(p,prev),score(225,135,90));
  assert.deepEqual(count(p,today),score(5,5));
  assert.equal(stats(p).score.total,230);
  assert.equal(totals(p.study).total,235);
  assert.equal(restore(p).study.daily.length,3);
});

test('old incomplete or ambiguous records are never assigned a guessed date or counted as zero accuracy',()=>{
  const p=newPlayer();
  run(p,7,prev,'hmsss');
  delete p.reports[0].results[0].wrong;
  startUnit(p,2,fixed);respond(p,'s',prev);advance(p,fixed);
  delete p.study;
  const before=structuredClone(p);
  assert.equal(totals(studyOf(p)).total,4);
  assert.deepEqual(stats(p).score,score(3,3));
  assert.ok(stats(p).partial);
  assert.equal(rate(stats(p,2).score),'—');
  assert.deepEqual(p,before);
  finish(p,today);
  assert.equal(count(p,today,2).total,4);
  assert.equal(count(p,prev,2).total,0);
  assert.equal(stats(p).score.total,7);
  assert.equal(totals(p.study).total,8);
  assert.match(show(p),/全単元の累計8問のうち、日付が分からない1問/);
  assert.doesNotMatch(show(p,7),/日付が分からない\d+問/);
  assert.match(show(p,2,single(today)),/累計5問のうち、日付が分からない1問/);
  restore(p);
});

test('history survives a first post-update set made entirely of examples',()=>{
  const p=newPlayer();
  for(let i=0;i<30;i++)run(p,i%10,prev);
  delete p.study.daily;
  run(p,4,today,'mmmmm');
  assert.equal(count(p,prev).total,150);
  assert.equal(count(p,today).total,0);
  assert.equal(stats(p).active,1);
  assert.deepEqual(stats(p).score,totals(p.study));
  restore(p);
});

test('period UI supports both series together, separate views, daily counts, and links from cumulative scores',()=>{
  const p=newPlayer();
  run(p,7,shift(today,-2),'hwwss');run(p,7,today);run(p,6,today,'swsws');
  const graph=show(p,7);
  assert.match(graph,/period-series solo/);
  assert.match(graph,/period-series correct/);
  assert.match(graph,/stroke-dasharray="2 4"/);
  assert.match(graph,/くりさがりの期間合計/);
  assert.match(graph,/日ごとの学習量/);
  assert.match(graph,/くりあがりの日別グラフ/);
  assert.match(graph,/日ごとの内訳　くりさがり/);
  assert.doesNotMatch(show(p,7,{series:'solo'}),/period-series correct/);
  assert.doesNotMatch(show(p,7,{series:'correct'}),/period-series solo/);
  assert.match(show(p,-1,single(today)),/type="date" id="period-from"/);
  const list=records(p,defaultFilter());
  assert.match(list,/くりさがりの日別グラフ/);
  assert.match(list,/累計/);
  assert.match(list,/１週間/);
  assert.match(list,/１か月/);
  assert.match(list,/３か月/);
  p.settings.limit=2;
  assert.doesNotMatch(show(p,7),/drill-unit-7/);
  assert.deepEqual(stats(p,7).score,score(10,8,7));
});

test('malformed optional daily data falls back to reports and leaves the primary notebook intact',()=>{
  const p=newPlayer();run(p,6,today,'wwwsh');review(p,6,prev);
  for(const corrupt of [
    d=>d[0].day='2026-11-31',d=>d[0].day='<html>',d=>d[1].units[0].total=-1,
    d=>d[0].units[0].step=99,d=>d.push(d[0]),d=>d[0].units.push(d[0].units[0]),
    d=>d[0].units[0].solo=45,d=>d[0].units[0].total++,d=>d[0].partial='false',
    d=>d[1].units[0].correct=3,d=>d[1].units[0].solo=0
  ]){
    const q=structuredClone(p);corrupt(q.study.daily);
    const restored=parse(JSON.stringify(q));
    assert.ok(restored);
    assert.equal(restored.study.daily,undefined);
    assert.equal(restored.power,p.power);
    assert.deepEqual(restored.study.scores,p.study.scores);
    assert.deepEqual(stats(restored).score,totals(p.study));
  }
});

test('seven-day groups use all answered work, retain a short first interval and leave daily volume intact',()=>{
  const p=newPlayer();
  for(let i=0;i<30;i++)run(p,2,shift(today,-i),i%2?'wmmmm':'shsss');
  const options={span:'month',weekly:true},d=stats(p,2,options);
  const groups=rateGroups(d.rows,true);
  assert.equal(groups.length,5);
  assert.deepEqual(groups.map(g=>g.end-g.start+1),[2,7,7,7,7]);
  assert.equal(groups[0].day,'2026-11-19');
  assert.equal(groups.at(-1).day,'2026-12-12');
  assert.equal(groups.at(-1).last,today);
  assert.deepEqual(groups.at(-1).score,score(23,20,16));
  assert.equal(groups.reduce((n,g)=>n+g.score.total,0),d.score.total);
  const h=show(p,2,options);
  assert.match(h,/12\/12〜12\/18/);
  assert.match(h,/20 \/ 23問/);
  assert.match(h,/16 \/ 23問/);
  assert.equal((h.match(/class="day-bar/g)||[]).length,30);
  assert.equal((h.match(/class="period-series/g)||[]).length,2);
  assert.doesNotMatch(show(p,2,{weekly:true}),/class="day-value week-value"/);
});

test('quarter fits and custom pages preserve every weekly group at month and year boundaries',()=>{
  for(const length of [7,8,89,90,91,92,93,182,183,184,365,366,731]){
    const from=shift(today,1-length),f=filter({span:'custom',from,to:today,weekly:true});
    const first=periodStats([],f,-1,today);
    if(length<=92)assert.equal(first.pages,1);
    const weeks=[];
    for(let window=0;window<first.pages;window++){
      const d=periodStats([],{...f,window},-1,today);
      assert.ok(d.rows.length>0&&d.rows.length<=chartDays);
      weeks.unshift(...rateGroups(d.rows,true));
    }
    assert.equal(weeks.length,Math.ceil(length/7));
    assert.equal(weeks[0].day,from);
    assert.equal(weeks.at(-1).last,today);
    for(let i=1;i<weeks.length;i++){
      assert.equal(weeks[i].day,shift(weeks[i-1].last,1));
      assert.equal(weeks[i].last,shift(weeks[i].day,6));
    }
  }
});
