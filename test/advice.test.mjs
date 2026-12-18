import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assess,reviewPlan} from '../docs/js/advice.js';
import {advicePanel,weeklyAdvice} from '../docs/js/adviceView.js';
import {comparePeriods} from '../docs/js/compare.js';
import {dailyView} from '../docs/js/dailyView.js';
import {dailyOf} from '../docs/js/days.js';
import {answer,expression,levels} from '../docs/js/math.js';
import {shortUnit} from '../docs/js/modes.js';
import {parents} from '../docs/js/parents.js';
import {initialPeriod,shift} from '../docs/js/period.js';
import {advance,hint,newPlayer,resume,startDrill,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {canPractice,studyOf} from '../docs/js/study.js';
import {parse} from '../docs/js/storage.js';

const today='2026-12-18',earlier='2026-12-10',fixed=()=>.37;
const f=(extra={})=>({...initialPeriod(),compare:true,...extra});
const score=(total,correct=total,solo=correct)=>({total,correct,solo});
const side=(s,active=2,partial=false)=>({score:s,active,partial,size:7});
const unit=(step,...v)=>({step,...score(...v)});
const day=(date,...units)=>({day:date,units});
const unitPair=(before,after,step=7)=>({step,before:side(score(...before)),after:side(score(...after))});
const compare=(days,options={})=>comparePeriods(days,f(options),today);
const steps=items=>items.map(x=>x.pair.step);
const choices=plan=>steps(plan.choices);
const listButtons=h=>Array.from(h.matchAll(/data-go="drill-unit-(\d+)"/g),m=>Number(m[1]));
const all=()=>true;
const fixture=[
  day(earlier,unit(2,5,2),unit(3,10,10),unit(4,10,8,8),unit(5,10,10),unit(6,10,6,4),unit(7,10,9,8),unit(8,5,5),unit(9,10,9)),
  day(today,unit(2,5,5),unit(3,5,3),unit(4,10,7),unit(5,10,10,3),unit(6,10,10,9),unit(7,10,4,3),unit(8,1,0),unit(9,10,7))
];

test('separate progress on accuracy and independence, including opposite directions on the same topic',()=>{
  const independence=assess(unitPair([10,9,4],[10,9,8]));
  assert.deepEqual(independence.gain,{metric:'solo',points:40});
  assert.equal(independence.focus,false);
  const mixed=assess(unitPair([10,6,6],[10,9,2]));
  assert.deepEqual(mixed.gain,{metric:'correct',points:30});
  assert.deepEqual(mixed.decline,{metric:'solo',points:-40});
  assert.equal(mixed.reason,'hints');
  const reversed=assess(unitPair([10,10,2],[10,6,6]));
  assert.deepEqual(reversed.gain,{metric:'solo',points:40});
  assert.deepEqual(reversed.decline,{metric:'correct',points:-40});
  assert.equal(reversed.reason,'mistakes');
  const growing=assess(unitPair([5,2],[5,3]));
  assert.equal(growing.gain.points,20);
  assert.equal(growing.focus,true);
  assert.equal(growing.decline,undefined);
});

test('use unrounded thresholds and do not flag a single slip, a smaller workload or a smaller number of study days',()=>{
  assert.equal(assess(unitPair([20,13],[20,14])).gain.points,5);
  assert.equal(assess(unitPair([10000,6001],[10000,6500])).gain,undefined);
  assert.equal(assess(unitPair([5,5],[5,4])).focus,false);
  assert.equal(assess(unitPair([10,10],[10,9])).decline,undefined);
  assert.equal(assess(unitPair([10,9],[10,8])).reason,'decline');
  assert.equal(assess(unitPair([20,17,14],[10,8,7])).focus,false);
  assert.equal(assess(unitPair([10,9],[10000,7999])).reason,'mistakes');
  assert.equal(assess(unitPair([100,88,70],[10000,8800,6999])).reason,'hints');
  const workload=unitPair([500,450,400],[10,9,8]);
  workload.before.active=7;workload.after.active=1;
  const unchanged=assess(workload);
  assert.equal(unchanged.reason,'keep');assert.equal(unchanged.focus,false);
  assert.equal(unchanged.gain,undefined);assert.equal(unchanged.decline,undefined);
});

test('small samples and incomplete archives cannot create spurious trends or an assessment of difficulty',()=>{
  for(let n=1;n<=4;n++){
    for(const s of [score(n,0),score(n,n)]){
      const pair=unitPair([20,10],[5]);pair.after.score=s;
      const a=assess(pair);
      assert.equal(a.comparable,false);assert.equal(a.focus,false);assert.equal(a.reason,'sample');
      assert.equal(a.decline,undefined);assert.equal(a.gain,undefined);
    }
    const limited=assess(unitPair([n,n],[10,3]));
    assert.equal(limited.comparable,false);
    assert.equal(limited.focus,true); // current evidence alone is enough for practice
    assert.equal(limited.decline,undefined);
  }
  const partial=unitPair([20,19],[10,3]);
  partial.after.partial=true;
  assert.equal(assess(partial).reason,'partial');
  assert.equal(assess(partial).focus,false);
  assert.equal(assess(partial).decline,undefined);
  partial.after.partial=false;partial.before.partial=true;
  assert.equal(assess(partial).focus,true);
  assert.equal(assess(partial).decline,undefined);
  const prior=compare([day(earlier,unit(2,5),unit(6,10,3,2))]);
  const suggested=reviewPlan(prior);
  assert.deepEqual(choices(suggested),[6]);
  assert.equal(suggested.choices[0].reason,'gap');
  assert.equal(suggested.focus.length,0);
  assert.equal(suggested.gains.length,0);
  assert.doesNotMatch(advicePanel(suggested,true),/重点復習|−100ポイント/);
});

test('recommendations favour current misses, repeated help and decline, then use active days to break equal scores',()=>{
  const c=compare(fixture),original=structuredClone(c);
  const plan=reviewPlan(c);
  assert.deepEqual(choices(plan),[7,5,3]);
  assert.deepEqual(steps(plan.gains),[2,6]);
  assert.equal(plan.focus.length,5);
  assert.equal(plan.choices[0].priority,180);
  assert.equal(plan.choices[1].priority,140);
  assert.equal(plan.choices[2].priority,120);
  assert.deepEqual(choices(reviewPlan(c)),choices(plan));
  assert.deepEqual(c,original);
  const ties=compare([day(earlier,unit(1,5),unit(2,5),unit(3,5)),
    day(today,unit(1,5,3),unit(2,10,6),unit(3,2,1)),day(shift(today,-2),unit(3,3,2))]);
  assert.deepEqual(choices(reviewPlan(ties)),[3,2,1]);
  assert.deepEqual(choices(reviewPlan(compare([day(today,unit(1,10,6),unit(2,10,10,6))]))),[1,2]);
});

test('filters and family cap apply before selecting the top three, and only practiced topics can start',()=>{
  const c=compare(fixture),plan=reviewPlan(c,-1,i=>i<=4);
  assert.deepEqual(choices(plan),[3,4]);
  assert.deepEqual(listButtons(advicePanel(plan,true)),[3,4]);
  const single=reviewPlan(c,5);
  assert.deepEqual(steps(single.items),[5]);assert.deepEqual(choices(single),[5]);
  const allowed=reviewPlan(c,7,i=>i<=2);
  assert.equal(allowed.choices.length,0);
  assert.match(advicePanel(allowed,true),/上限内に/);
  assert.equal(listButtons(advicePanel(allowed,true)).length,0);
  assert.deepEqual(choices(reviewPlan(c,-1,i=>i===6)),[6]);
  assert.deepEqual(reviewPlan(c,0).items,[]);
  assert.deepEqual(choices(reviewPlan(compare([]))),[]);
  assert.deepEqual(listButtons(weeklyAdvice(compare([]),all)),[]);
  assert.deepEqual(listButtons(advicePanel(plan,false)),[]);
});

test('the weekly summary agrees with the detailed ranking, including evidence, growth and every usable button',()=>{
  const c=compare(fixture);
  const brief=weeklyAdvice(c,all),full=advicePanel(reviewPlan(c),true);
  assert.deepEqual(listButtons(brief),[7]);
  assert.match(brief,/比較とアドバイスを見る/);
  assert.match(brief,/直近１週間/);assert.match(brief,/伸びている単元/);
  assert.deepEqual(listButtons(full),[7,5,3]);
  assert.match(full,/10問中6問で１回目に間違えました/);
  assert.match(full,/うち7問でヒントを使いました/);
  assert.match(full,/ほかのおすすめ/);assert.match(full,/おすすめの選び方/);
  assert.match(full,/声かけの例/);assert.match(full,/13−６/);
  assert.match(full.replace(/<[^>]*>/g,''),/ヒントなしの初回正解率 40% → 90%（＋50ポイント）/);
  assert.doesNotMatch(full,/NaN|undefined|Infinity/);
  const gains=compare([day(earlier,...levels.map((_,i)=>unit(i,5,3))),day(today,...levels.map((_,i)=>unit(i,5)))]);
  const high=reviewPlan(gains);
  assert.equal(high.gains.length,10);assert.equal(high.choices.length,1);assert.equal(high.focus.length,0);
  assert.match(advicePanel(high,true),/ほかに伸びた8単元/);
  assert.match(advicePanel(high,true),/定着の確認/);
  assert.doesNotMatch(advicePanel(high,true),/重点復習/);
});

test('changing the dates changes the plan, changing only the plotted metric or page leaves the plan intact',()=>{
  const days=[day('2025-05-01',unit(1,10,0)),day('2026-07-11',unit(4,15,0)),day('2026-10-22',unit(3,10)),
    day('2026-11-01',unit(9,7,0)),day('2026-11-19',unit(3,30,2)),day('2026-12-11',unit(6,10,10)),
    day(today,unit(6,10,7)),day('2026-12-19',unit(2,60,0))];
  const plan=(extra={})=>reviewPlan(compare(days,extra));
  assert.deepEqual(choices(plan()),[6]);
  // The 10/10 and the 7/10 for topic 6 now fall inside the same period.
  assert.equal(compare(days,{span:'month'}).units[6].after.score.correct,17);
  assert.deepEqual(choices(plan({span:'month'})),[3]);
  assert.deepEqual(choices(plan({span:'quarter'})),[9,3]);
  const custom={span:'custom',from:'2026-06-01',to:'2026-12-15'};
  assert.equal(choices(plan(custom))[0],4);
  for(const measure of ['active','correct','solo','average','total']){
    assert.deepEqual(plan({...custom,measure,weekly:true,window:1}),plan(custom));
  }
});

function respond(p,mode='s',stamp=today){
  const m=p.active,ex=m.current,ans=answer(ex.problem),index=m.results.length;
  const send=x=>{for(const ch of String(x))typeNumber(ex,ch);submit(p,m.id,index,false,stamp);};
  if(mode==='w')send(ex.choices.length?ex.choices.find(x=>x!==ans):ans?0:1);
  if(mode==='h')hint(ex);
  if(mode==='m')submit(p,m.id,index,true,stamp);else send(ans);
  advance(p,fixed);
}
function finish(p,step,plan='sssss',date=today){
  startUnit(p,step,fixed,date);
  for(const style of plan)respond(p,style,date);
}
const current=p=>reviewPlan(compare(dailyOf(p,studyOf(p))),-1,i=>canPractice(p,i));
const screen=(p,step=-1,extra={})=>dailyView(p,studyOf(p),f(extra),step,today);
function restored(p){const loaded=parse(JSON.stringify(p));assert.deepEqual(loaded,p);return loaded;}

test('all ten recommendations open exactly five unique questions in the selected unit, respecting the family cap',()=>{
  for(let step=0;step<levels.length;step++){
    const p=newPlayer();
    finish(p,step,'sssss',earlier);finish(p,step,'wwhss');
    const original=structuredClone(p);
    const visible=screen(p,step);
    assert.deepEqual(listButtons(visible),[step]);
    assert.ok(visible.includes('aria-label="'+shortUnit(step)+'を５問復習"'));
    assert.match(visible,/声かけの例/);
    assert.doesNotMatch(visible,/undefined|NaN|Infinity/);
    assert.deepEqual(p,original);
    const start=startDrill(p,'unit',listButtons(visible)[0],fixed);
    assert.equal(start.drill,'unit');
    assert.equal(start.tasks.length,5);
    assert.equal(new Set(start.tasks.map(expression)).size,5);
    assert.ok(start.tasks.every(q=>q.step===step));
    const outstanding=original.study.mistakes.filter(x=>!x.solved).map(x=>expression(x.problem));
    assert.ok(outstanding.includes(expression(start.tasks[0])));
    for(let i=0;i<5;i++)respond(p);
    assert.equal(p.reports[0].drill,'unit');
    assert.equal(p.reports[0].step,step);
    assert.equal(p.power,3);
    assert.equal(p.queue.length,3);
    assert.equal(p.drillClears,1);
    restored(p);
    if(step>0){
      p.settings.limit=step-1;
      assert.deepEqual(listButtons(screen(p,step)),[]);
      assert.deepEqual(listButtons(screen(p)),[]);
      assert.equal(startDrill(p,'unit',step,fixed),undefined);
    }
  }
});

test('recommendations respond to new first answers, preserve paused input and award one ticket and one core per set',()=>{
  let p=newPlayer();
  for(const i of [7,5]){
    finish(p,i,'sssss',earlier);
    finish(p,i,i===7?'wwwws':'hhhhs');
  }
  const previous=startUnit(p,2,fixed);typeNumber(previous.current,'6');
  const saved=structuredClone(previous),power=p.power,tickets=p.queue.length;
  const first=listButtons(screen(p));
  assert.deepEqual(first,[7,5]);
  startDrill(p,'unit',first[0],fixed);
  assert.deepEqual(p.paused[0],saved);
  for(let i=0;i<2;i++)respond(p);
  p=restored(p);
  assert.equal(p.power,power);assert.equal(p.queue.length,tickets);
  for(let i=0;i<3;i++)respond(p);
  assert.equal(p.power,power+1);assert.equal(p.queue.length,tickets+1);
  assert.equal(p.study.scores[7].total,15);
  assert.equal(p.study.daily.find(d=>d.day===today).units.find(x=>x.step===7).solo,6);
  assert.equal(p.drillClears,1);
  assert.equal(choices(current(p))[0],5);
  assert.equal(listButtons(screen(p))[0],5);
  p=restored(p);
  assert.equal(resume(p,saved.id).current.input,'6');
  assert.deepEqual(p.active.tasks,saved.tasks);
});

test('parent preview and detail keep old notebooks read-only and never use guesses about missing dates',()=>{
  const p=newPlayer();
  finish(p,6,'wwwww',earlier);finish(p,6,'shsss');
  finish(p,7,'wwhss');
  delete p.study.daily;
  const copy=structuredClone(p);
  const page=parents(p,'',0,0);
  assert.match(page,/復習アドバイス/);assert.match(page,/data-go="advice"/);
  const detail=screen(p);
  assert.match(detail,/伸びている単元/);
  assert.deepEqual(listButtons(detail),[7]);
  assert.deepEqual(p,copy);
  assert.deepEqual(restored(p),copy);
  p.days.push(shift(today,-1));
  const unknown=screen(p);
  assert.doesNotMatch(unknown,/class="advice-gains"|advice-tag priority/);
  assert.match(unknown,/一部の記録のみ/);
  const model=newPlayer();finish(model,1,'mmmmm');
  assert.equal(dailyOf(model,studyOf(model)).length,0);
  assert.deepEqual(listButtons(screen(model)),[]);
  assert.deepEqual(listButtons(parents(model,'',0,0)),[]);
});

test('maintenance moves to another equally successful topic, while an empty comparison still allows manual practice',()=>{
  const p=newPlayer();
  finish(p,2);finish(p,6);
  const [first]=choices(current(p));
  assert.equal(first,2);
  startDrill(p,'unit',first,fixed);
  for(let i=0;i<5;i++)respond(p);
  assert.equal(choices(current(p))[0],6);
  const custom={span:'custom',from:'2025-04-02',to:'2025-04-08'};
  const selected=screen(p,6,custom);
  assert.match(selected,/どちらの期間にも解答の記録がありません/);
  assert.doesNotMatch(selected,/advice-tag|class="advice-reason"/);
  assert.deepEqual(listButtons(selected),[6]);
  assert.deepEqual(listButtons(screen(p,-1,custom)),[]);
  p.settings.limit=3;
  assert.deepEqual(listButtons(screen(p,6,custom)),[]);
});

test('messages separate a drop from today’s accuracy, and explain when data is too sparse for a judgement',()=>{
  const explain=days=>advicePanel(reviewPlan(compare(days)),true).replace(/<[^>]*>/g,'');
  const lower=explain([day(earlier,unit(2,10,9)),day(today,unit(2,10,8))]);
  assert.match(lower,/もう一度練習/);
  assert.match(lower,/正答率 90% → 80%（−10ポイント）/);
  assert.match(lower,/次の５問で解き方を確かめましょう/);
  const mixed=explain([day(earlier,unit(7,10,5)),day(today,unit(7,10,9,3))]);
  assert.match(mixed,/正答率 50% → 90%（＋40ポイント）/);
  assert.match(mixed,/ヒントなしの初回正解率 50% → 30%（−20ポイント）/);
  assert.match(mixed,/うち6問でヒントを使いました/);
  const sparse=explain([day(earlier,unit(2,5)),day(today,unit(2,3,0))]);
  assert.match(sparse,/まずは確認/);assert.match(sparse,/今回の解答は3問/);
  assert.doesNotMatch(sparse,/重点復習|−100ポイント/);
  const missing=weeklyAdvice(compare([]),all);
  assert.match(missing,/ほかの期間/);
  assert.doesNotMatch(missing,/を５問復習/);
});
