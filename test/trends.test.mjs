import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answer,levels} from '../docs/js/math.js';
import {advance,clears,hint,newPlayer,resume,startDrill,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {firstAnswer,rate,studyOf,totals} from '../docs/js/study.js';
import {change,changeLabel,comparisons,historyOf,pageLength,trendLimit} from '../docs/js/trends.js';
import {defaultFilter,records} from '../docs/js/records.js';
import {parents} from '../docs/js/parents.js';
import {parse} from '../docs/js/storage.js';

const stamp='2026-12-18',next='2026-12-19',fixed=()=>.34;
const round=(p,unit=7)=>startUnit(p,unit,fixed);
const review=(p,unit=7)=>startDrill(p,'unit',unit,fixed);
const rows=(p,step=-1)=>comparisons(historyOf(p),step);
const graph=(p,settings={})=>records(p,{...defaultFilter(),tab:'trend',...settings});
const score=(total,correct,solo=correct)=>({total,correct,solo});
function saved(p) {
  const loaded=parse(JSON.stringify(p));assert.deepEqual(loaded,p);return loaded;
}
// s = independent, h = hint, w = first miss then correct, d = two misses,
// m = worked example without a submitted answer.
function attempt(p,style='s',date=stamp) {
  const {id,current:ex,results}=p.active,i=results.length;
  const correct=answer(ex.problem);
  const wrong=ex.choices.length?ex.choices.find(v=>v!==correct):correct?0:1;
  const enter=n=>{for(const c of String(n))typeNumber(ex,c);submit(p,id,i,false,date)};
  if(style==='m'){submit(p,id,i,true,date);return;}
  if(style==='h')hint(ex);
  if(style==='w'||style==='d'||style==='pause'){
    enter(wrong);
    if(style==='pause')return;
    if(style==='d'){enter(wrong);return;}
  }
  enter(correct);
}
function finish(p,pattern='sssss',date=stamp){
  while(p.active){
    const m=p.active;
    if(!m.current.outcome)attempt(p,pattern[m.results.length],date);
    assert.ok(m.current.outcome);advance(p,fixed);
  }
}
function example(){
  const p=newPlayer();
  round(p);finish(p,'wwhss');
  review(p);finish(p,'hssss');
  return p;
}

test('a blank or ordinary-only record shows an explanation, never a fabricated change',()=>{
  const p=newPlayer();
  for(const empty of [true,false]){
    if(!empty){round(p);finish(p,'hssww');}
    const before=structuredClone(p);
    assert.deepEqual(rows(p),[]);
    assert.match(parents(p,'',0,0),/復習のグラフ　0回/);
    assert.match(graph(p),/復習の記録はまだありません/);
    assert.doesNotMatch(graph(p),/class="chart-plot|NaN|Infinity/);
    assert.match(graph(p,{step:6}),/この単元の復習記録はまだありません/);
    assert.deepEqual(p,before);
  }
});

test('each unit and the combined summary use the first submitted answer as denominator for both rates',()=>{
  const p=newPlayer();
  for(let step=0;step<levels.length;step++){
    round(p,step);finish(p,'shwdm');
    const s=p.study.scores[step];
    assert.deepEqual(s,score(4,2,1));
    assert.equal(rate(s),'50%');assert.equal(rate(s,'solo'),'25%');
  }
  assert.deepEqual(totals(p.study),score(40,20,10));
  const list=records(p,defaultFilter());
  assert.equal((list.match(/class="score-line solo"/g)||[]).length,11);
  assert.equal((list.match(/<strong>25%<\/strong><small>1 \/ 4 問/g)||[]).length,10);
  assert.equal((list.match(/<strong>50%<\/strong><small>2 \/ 4 問/g)||[]).length,10);
  assert.match(list,/ヒントなし 25%/);
  assert.equal(firstAnswer({outcome:'help'}),undefined);
  assert.equal(firstAnswer({outcome:'model',wrong:0}),undefined);
  assert.equal(firstAnswer({outcome:'model',wrong:1}),'wrong');
  saved(p);
});

test('one review plots both cumulative comparisons and the actual answers from that review alone',()=>{
  const p=example(),c=rows(p,7)[0];
  assert.deepEqual(c.before,score(5,3,2));
  assert.deepEqual(c.added,score(5,5,4));
  assert.deepEqual(c.after,score(10,8,6));
  assert.deepEqual(rows(p),[c]);assert.deepEqual(rows(p,6),[]);
  for(const metric of ['correct','solo'])assert.equal(change(c,metric),20);
  assert.match(graph(p),/復習前 60%（3 \/ 5問）、復習後 80%（8 \/ 10問）、＋20ポイント/);
  assert.match(graph(p,{metric:'solo'}),/復習前 40%（2 \/ 5問）、復習後 60%（6 \/ 10問）、＋20ポイント/);
  assert.match(graph(p,{metric:'solo'}),/4 \/ 5問（80%）/);
  assert.match(graph(p,{step:7}),/くりさがりを５問復習/);
  assert.match(records(p,defaultFilter()),/くりさがりの復習グラフ/);
  assert.deepEqual(rows(saved(p)),[c]);
});

test('per-topic charts isolate exactly their answers in a mixed mistake review',()=>{
  const p=newPlayer();
  round(p,2);finish(p,'wwwss');round(p,7);finish(p,'wwhss');
  startDrill(p,'mistakes',-1,fixed);
  while(p.active){
    const step=p.active.current.problem.step;
    attempt(p,step===2?'s':'h');
    advance(p,fixed);
  }
  const all=rows(p)[0],a=rows(p,2)[0],b=rows(p,7)[0];
  assert.deepEqual(all.before,score(10,5,4));
  assert.deepEqual(all.added,score(5,5,3));
  assert.deepEqual(all.after,score(15,10,7));
  assert.deepEqual(a.added,score(3,3));
  assert.deepEqual(a.after,score(8,5));
  assert.deepEqual(b.added,score(2,2,0));
  assert.deepEqual(b.after,score(7,5,2));
  assert.ok(change(b,'solo')<0&&change(b,'correct')>0);
  assert.match(graph(p,{step:7,metric:'solo'}),/0 \/ 2問（0%）/);
  assert.match(graph(p,{step:7,metric:'solo'}),/−11.4ポイント/);
  assert.match(records(p,defaultFilter()),/66.7%/);
  assert.equal(rows(p,9).length,0);
  saved(p);
});

test('a paused answer and a mid-retry miss cannot leak into another review or count twice after resuming',()=>{
  let p=newPlayer();round(p);finish(p);
  const paused=review(p);
  attempt(p,'h');advance(p,fixed);
  attempt(p,'pause');
  assert.deepEqual(totals(p.study),score(7,6,5));
  assert.equal(rows(p).length,0);
  review(p);finish(p,'wsshs');
  const newer=rows(p)[0];
  assert.deepEqual(newer.before,score(5,5));
  assert.deepEqual(newer.after,score(10,9,8));
  assert.match(graph(p),/途中の練習で答えた2問/);
  assert.match(graph(p,{step:7}),/途中の練習で答えた2問/);
  assert.doesNotMatch(graph(p,{step:2}),/途中の練習で答えた/);
  p=saved(p);delete p.study.trend;
  assert.deepEqual(rows(p),[newer]);
  resume(p,paused.id);
  finish(p,'sssss',next);
  const [completed,old]=rows(p);
  assert.deepEqual(old,newer);
  assert.equal(completed.day,next);
  assert.deepEqual(completed.before,newer.after);
  assert.deepEqual(completed.added,score(5,4,3));
  assert.deepEqual(completed.after,score(15,13,11));
  assert.deepEqual(completed.after,totals(p.study));
  saved(p);
});

test('the fifth answer records one point even if interrupted before viewing the reward',()=>{
  let p=newPlayer();round(p);finish(p);
  const m=review(p);
  for(let i=0;i<5;i++){attempt(p);if(i!==4)advance(p,fixed);}
  assert.equal(rows(p).length,1);
  assert.equal(changeLabel(change(rows(p)[0],'correct')),'変化なし');
  delete p.study.trend;
  p=saved(p);
  assert.deepEqual(rows(p)[0].after,score(10,10));
  submit(p,m.id,4,true,next);advance(p);advance(p);
  assert.equal(rows(p).length,1);
  assert.equal(p.queue.length,2);
  assert.equal(clears(p),2);
});

test('no attempt means no bar, and an unknown baseline never becomes zero percent',()=>{
  const p=newPlayer();
  round(p);finish(p,'mmmmm');
  review(p);finish(p,'mmmmm');
  assert.equal(rows(p).length,0);
  review(p);finish(p,'mshdm');
  const c=rows(p)[0];
  assert.deepEqual(c.before,score(0,0));
  assert.equal(change(c,'solo'),undefined);
  assert.deepEqual(c.after,score(3,2,1));
  assert.match(graph(p),/初回の記録/);
  assert.match(graph(p),/復習前 記録なし、復習後 66.7%/);
  assert.doesNotMatch(graph(p),/NaN|Infinity|\+66.7/);
  review(p);finish(p,'wwwww');
  assert.deepEqual(rows(p)[0].added,score(5,0));
  assert.match(graph(p),/0 \/ 5問（0%）/);
});

test('same-day reviews keep their order and topic on both metrics and on older pages',()=>{
  const p=example();
  for(let i=0;i<7;i++){review(p);finish(p,i%2?'hhwss':'wwsss');}
  const history=rows(p);
  assert.equal(history.length,8);
  assert.deepEqual(history[0].before,history[1].after);
  const first=graph(p,{step:7});
  assert.equal((first.match(/class="bar-group"/g)||[]).length,pageLength);
  assert.ok(first.indexOf('data-go="trendpoint-4"')<first.indexOf('data-go="trendpoint-0"'));
  assert.match(first,/この日の8回目/);
  assert.match(first,/4〜8 \/ 8回/);
  assert.match(first,/aria-label="くりさがりを５問復習"/);
  const older=graph(p,{step:7,metric:'solo',page:1,selected:7});
  assert.match(older,/この日の1回目 ヒントなしの初回正解率　復習前 40%/);
  assert.equal((older.match(/class="bar-group"/g)||[]).length,3);
  assert.match(older,/1〜3 \/ 8回/);
  p.settings.limit=3;
  assert.doesNotMatch(graph(p,{step:7}),/data-go="drill-unit-7"/);
  assert.deepEqual(rows(p),history);
  saved(p);
});

test('old reviews are imported before the oldest report is trimmed, without altering the ledger on view',()=>{
  let p=example();
  for(let i=0;i<29;i++){round(p,2);finish(p,'swhss');}
  assert.equal(p.reports.length,30);
  const expected=rows(p);delete p.study.trend;
  p=saved(p);
  const previous=structuredClone(p);
  assert.deepEqual(rows(p),expected);
  assert.deepEqual(rows(p)[0].before,score(5,3,2));
  graph(p);parents(p,'',0,0);assert.deepEqual(p,previous);
  round(p,6);finish(p);
  assert.equal(p.reports.some(r=>r.drill),false);
  assert.deepEqual(rows(saved(p)),expected);
  const baseline=totals(p.study);
  review(p);finish(p);
  assert.deepEqual(rows(p)[0].before,baseline);
  assert.deepEqual(rows(p)[1],expected[0]);
});

test('unknown old help is excluded consistently when rebuilding earlier comparisons',()=>{
  const p=example();
  delete p.study;
  delete p.reports[1].results[2].wrong;
  const before=structuredClone(p);
  assert.deepEqual(studyOf(p).scores[7],score(9,7,6));
  assert.deepEqual(rows(p,7)[0].before,score(4,2,2));
  assert.deepEqual(rows(p,7)[0].after,score(9,7,6));
  assert.deepEqual(p,before);
});

test('old charts survive many ordinary practices, the retained window is bounded and optional corruption is isolated',()=>{
  const p=example();
  for(let i=0;i<trendLimit+6;i++){
    review(p);finish(p,i%3?'ssshs':'whsss');
  }
  assert.equal(p.reports.length,30);
  assert.equal(historyOf(p).length,trendLimit);
  assert.deepEqual(rows(p)[0].after,totals(p.study));
  assert.equal(rows(p).at(-1).before.total,40);
  const baseline=structuredClone(rows(p));
  for(let i=0;i<32;i++){round(p,0);finish(p);}
  assert.deepEqual(rows(saved(p)),baseline);
  for(const damage of [
    point=>point.day='<img>',
    point=>point.units[0].step=11,
    point=>point.units.push({...point.units[0]}),
    point=>point.before.solo=90000,
    point=>point.units[0].added.total=6,
    point=>point.units[0].added.correct=-1
  ]){
    const copy=structuredClone(p);damage(copy.study.trend[0]);
    const q=parse(JSON.stringify(copy));
    assert.ok(q);
    assert.equal(q.study.trend,undefined);
    assert.deepEqual(q.study.scores,p.study.scores);
    assert.deepEqual(q.study.mistakes,p.study.mistakes);
    assert.equal(q.power,p.power);
  }
});

test('small percentage-point differences never display a false reversal or a false perfect score',()=>{
  assert.equal(changeLabel(-.025),'0.1ポイント未満の低下');
  assert.equal(changeLabel(.007),'0.1ポイント未満の上昇');
  assert.equal(changeLabel(0),'変化なし');
  assert.equal(changeLabel(1.288),'＋1.3ポイント');
  assert.equal(changeLabel(-2.688),'−2.7ポイント');
  assert.equal(rate(score(0,0),'solo',true),'—');
  assert.equal(rate(score(10001,10000),'correct',true),'99.9%超');
  assert.equal(rate(score(10001,2,1),'solo',true),'0.1%未満');
});

test('the timeline links all completed review scores, oldest first, with the selected metric and round',()=>{
  const p=example();
  assert.doesNotMatch(graph(p),/id="review-cursor"/);
  review(p);finish(p,'wwwsh',next);
  const latest=graph(p);
  assert.match(latest,/復習後の推移 <small>2回/);
  assert.match(latest,/polyline points="0,20 100,33\.33/);
  assert.match(latest,/id="review-cursor" type="range" min="0" max="1" step="1" value="1"/);
  assert.match(latest,/aria-valuetext="2026年12月19日　66\.7%（10 \/ 15問）"/);
  const first=graph(p,{selected:1,metric:'solo',step:7});
  assert.match(first,/polyline points="0,40 100,53\.33/);
  assert.match(first,/class="line-marker" style="left:0%;height:60%"/);
  assert.match(first,/aria-valuetext="2026年12月18日　60%（6 \/ 10問）"/);
  assert.match(first,/この回の復習　<b>4 \/ 5問（80%）/);
  assert.doesNotMatch(graph(p,{step:6}),/timeline-plot|id="review-cursor"/);
  for(let i=0;i<10;i++){review(p);finish(p,'swhws',next);}
  const multi=graph(p,{page:2,selected:11,metric:'solo'});
  assert.match(multi,/max="11" step="1" value="0"/);
  assert.match(multi,/復習前 40%（2 \/ 5問）、復習後 60%/);
  assert.match(multi,/1〜2 \/ 12回/);
  assert.doesNotMatch(multi,/NaN|Infinity|undefined/);
});

test('perfect and zero rates stay on the scale, while units without a baseline get no change label',()=>{
  const p=newPlayer();round(p);finish(p,'mmmmm');
  review(p);finish(p,'wwwww');
  review(p);finish(p,'wwwww');
  assert.match(graph(p),/polyline points="0,100 100,100"/);
  assert.match(graph(p),/class="line-marker" style="left:100%;height:0%"/);
  assert.match(graph(p,{selected:1}),/復習前 記録なし、復習後 0%（0 \/ 5問）、初回の記録/);
  round(p,3);finish(p);review(p,3);finish(p);review(p,3);finish(p);
  assert.match(graph(p,{step:3,metric:'solo'}),/polyline points="0,0 100,0"/);
  assert.match(graph(p,{step:3,metric:'solo'}),/class="line-marker" style="left:100%;height:100%"/);
});
