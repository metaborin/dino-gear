import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answer,equation,expression,levels,pool,validProblem} from '../docs/js/math.js';
import {advance,clears,draw,exercise,hint,newPlayer,repeatSet,resume,reviewCard,start,startDrill,
  startMix,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {studyOf,totals,rate,focusTopics,drillQuestions} from '../docs/js/study.js';
import {records,defaultFilter,pageSize} from '../docs/js/records.js';
import {parse,Notebook} from '../docs/js/storage.js';
import {home,results} from '../docs/js/base.js';
import {reviewHub,units} from '../docs/js/modes.js';
import {parents} from '../docs/js/parents.js';
import {practiceView} from '../docs/js/practice.js';

const day='2026-12-18',later='2026-12-19',fixed=()=>.36;
function generator(seed=127) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function restore(p){
  const q=parse(JSON.stringify(p));assert.deepEqual(q,p);return q;
}
function enter(ex,n){for(const c of String(n))typeNumber(ex,c);}
function guess(ex){
  const n=answer(ex.problem);
  return ex.choices.length?ex.choices.find(x=>x!==n):n===0?1:0;
}
function respond(p,style='self',date=day){
  const {current:ex,id,results}=p.active,position=results.length;
  const send=(model=false)=>submit(p,id,position,model,date);
  if(style==='model'){send(true);return;}
  if(style==='hint')hint(ex);
  if(style==='miss'||style==='twice'){
    enter(ex,guess(ex));send();
    if(style==='twice'){enter(ex,guess(ex));send();return;}
  }
  enter(ex,answer(ex.problem));send();
}
function complete(p,styles=[],date=day){
  while(p.active){
    const ex=p.active.current;
    if(!ex.outcome)respond(p,styles[p.active.results.length],date);
    assert.ok(ex.outcome);
    advance(p,fixed);
  }
  return p.reports[0];
}
function checkSet(m) {
  assert.ok(m&&m.drill);
  assert.equal(m.tasks.length,5);
  assert.ok(m.tasks.every(validProblem));
  assert.equal(new Set(m.tasks.map(expression)).size,5);
}

test('no practice data means unattempted, never 0% or an invented weakness',()=>{
  const p=newPlayer(),before=structuredClone(p);
  assert.equal(rate(totals(studyOf(p))),'—');
  assert.deepEqual(focusTopics(p),[]);
  assert.equal(startDrill(p,'mistakes'),undefined);
  assert.equal(startDrill(p,'unit',0),undefined);
  assert.equal(startDrill(p,'other'),undefined);
  assert.match(home(p,false),/data-go="review"/);
  assert.match(units(p),/data-go="review"/);
  assert.match(reviewHub(p),/まずは ５もん/);
  assert.equal((records(p,defaultFilter()).match(/未解答/g)||[]).length,10);
  assert.match(records(p,{...defaultFilter(),tab:'errors'}),/まだ間違えた問題の記録はありません/);
  assert.deepEqual(p,before);
});

test('one submitted answer per question counts, even across interruptions, retries and a second mistake',()=>{
  let p=newPlayer();
  const m=startUnit(p,6,fixed);
  const first=m.current,wrong=guess(first);
  submit(p,m.id,0,false,day);
  assert.equal(totals(studyOf(p)).total,0);
  enter(first,wrong);submit(p,m.id,0,false,day);
  assert.deepEqual(totals(studyOf(p)),{total:1,correct:0,solo:0});
  assert.equal(p.study.mistakes[0].guess,0);
  assert.equal(p.study.mistakes[0].day,day);
  p=restore(p);
  respond(p,'self',later);
  submit(p,m.id,0,false,later);
  assert.equal(p.study.mistakes[0].count,1);
  assert.equal(p.study.mistakes[0].solved,false);
  const report=complete(p,['self','twice','hint','self','model'],later);
  assert.deepEqual(report.results.map(r=>r.wrong),[1,2,0,0,0]);
  assert.deepEqual(p.study.scores[6],{total:4,correct:2,solo:1});
  assert.equal(rate(p.study.scores[6]),'50%');
  assert.equal(p.study.mistakes.length,2);
  assert.equal(p.study.mistakes[0].day,later);
  assert.equal(p.study.mistakes[1].day,day);
  assert.equal(p.study.mistakes[0].count,1);
  assert.match(records(p,{...defaultFilter(),tab:'errors'}),/最初の答え <b>0/);
  assert.equal(p.queue.length,1);
  restore(p);
});

test('each mixed problem is attributed to its actual topic, including three-option questions',()=>{
  const p=newPlayer(),rng=generator();
  const m=startMix(p,day,rng);
  const steps=m.tasks.map(q=>q.step);
  complete(p,['miss','hint','self','miss','self']);
  for(const [i,s] of p.study.scores.entries()){
    assert.equal(s.total,steps.filter(j=>i===j).length);
    assert.equal(s.correct,steps.filter((j,k)=>i===j&&k!==0&&k!==3).length);
  }
  startUnit(p,0,fixed);
  const ex=p.active.current,incorrect=guess(ex);
  respond(p,'miss');
  assert.equal(p.study.mistakes[0].guess,incorrect);
  assert.equal(p.study.mistakes[0].problem.step,0);
  assert.equal(totals(p.study).total,6);
  restore(p);
});

test('old notebooks contribute only known answers, including a paused question and outstanding older mistakes',()=>{
  let p=newPlayer();
  startUnit(p,3,fixed);
  const report=complete(p,['miss','hint','self','model','hint']);
  delete report.results[4].wrong;
  const run=startUnit(p,6,fixed);respond(p);
  advance(p,fixed);enter(run.current,0);submit(p,run.id,1,false,day);
  p.reviews.push({problem:pool(7)[0],age:1,wrong:1,priority:'help'});
  delete p.study;
  p=restore(p);
  const old=studyOf(p);
  assert.deepEqual(old.scores[3],{total:3,correct:2,solo:1});
  assert.deepEqual(old.scores[6],{total:2,correct:1,solo:1});
  assert.deepEqual(old.scores[7],{total:1,correct:0,solo:0});
  assert.equal(old.mistakes.length,3);
  assert.ok(old.mistakes.every(m=>m.guess===undefined));
  const previous=structuredClone(p);
  parents(p,'',0,0);records(p,defaultFilter());reviewHub(p);
  assert.deepEqual(p,previous);
  complete(p);
  assert.equal(totals(p.study).total,9);
  assert.equal(p.study.mistakes.length,3);
  assert.equal(totals(studyOf(restore(p))).total,9);
  const ended=newPlayer();
  startUnit(ended,5,fixed);
  for(let i=0;i<5;i++){respond(ended);if(i<4)advance(ended);}
  delete ended.study;
  assert.equal(totals(studyOf(ended)).total,5);
});

test('confirmed mistake stays in history after a solo success and reopens on a new miss',()=>{
  const p=newPlayer();
  const source=startUnit(p,7,fixed).tasks[0];
  complete(p,['miss']);
  let trial=startDrill(p,'unit',7,fixed,0);
  checkSet(trial);
  assert.ok(trial.tasks.every(q=>q.step===7));
  assert.deepEqual(trial.tasks[0],source);
  complete(p,['hint']);
  assert.equal(p.study.mistakes[0].solved,false);
  trial=startDrill(p,'mistakes',-1,fixed);checkSet(trial);
  assert.deepEqual(trial.tasks[0],source);
  complete(p);
  assert.equal(p.study.mistakes[0].solved,true);
  assert.equal(p.study.mistakes.length,1);
  assert.equal(p.reviews.length,0);
  assert.match(records(p,{...defaultFilter(),tab:'errors',show:'solved'}),/自力で正解済み/);
  assert.match(records(p,{...defaultFilter(),tab:'errors',show:'open'}),/復習待ちの式はありません/);
  startDrill(p,'unit',7,fixed,0);
  complete(p,['miss'],later);
  assert.equal(p.study.mistakes.length,1);
  assert.equal(p.study.mistakes[0].solved,false);
  assert.equal(p.study.mistakes[0].count,2);
  assert.equal(p.study.mistakes[0].day,later);
  restore(p);
});

test('mistake drills fill five places with real pending problems, rotating or adding related examples',()=>{
  const p=newPlayer(),random=generator();
  startUnit(p,5,random);complete(p,['miss']);
  const seed=p.study.mistakes[0].problem;
  const first=drillQuestions(p,'mistakes',-1,random);
  assert.deepEqual(first[0],seed);
  assert.ok(first.every(q=>q.step===5));
  assert.equal(new Set(first.map(expression)).size,5);
  startUnit(p,7,random);complete(p,Array(5).fill('twice'));
  startUnit(p,3,random);complete(p,Array(5).fill('miss'));
  assert.equal(p.study.mistakes.length,11);
  const questions=new Set(p.study.mistakes.map(m=>expression(m.problem)));
  const a=startDrill(p,'mistakes',-1,random);
  checkSet(a);
  assert.ok(a.tasks.every(q=>questions.has(expression(q))));
  complete(p,Array(5).fill('miss'));
  const b=repeatSet(p,later,random);
  checkSet(b);
  assert.ok(b.tasks.every(q=>!a.tasks.some(f=>expression(q)===expression(f))));
  restore(p);
});

test('all ten focused units are distinct, can start from an exact parent selection and never leak other units',()=>{
  const p=newPlayer();
  for(let i=0;i<levels.length;i++){
    startUnit(p,i,fixed);complete(p,['miss','miss']);
    const index=p.study.mistakes.findIndex(m=>m.problem.step===i);
    const q=p.study.mistakes[index].problem;
    const m=startDrill(p,'unit',i,fixed,index);checkSet(m);
    assert.deepEqual(m.tasks[0],q);
    assert.ok(m.tasks.every(t=>t.step===i));
    const view=practiceView(p,{ex:m.current,index:0,id:-1,practice:false,intro:false,spoken:false,modelStep:null});
    assert.match(view,/ふくしゅう/);
    const r=complete(p);
    assert.equal(r.drill,'unit');
    assert.match(results(p,r,false),/ふくしゅうを もう５もん/);
    const next=repeatSet(p,later,fixed);checkSet(next);
    assert.ok(next.tasks.every(t=>t.step===i));
    complete(p);
    assert.equal(p.visits[i],1);
    restore(p);
  }
  assert.equal(p.drillClears,20);
  assert.equal(clears(p),30);
});

test('a difficult topic rises in recommendations, restricted units do not leak into a new review',()=>{
  const p=newPlayer();
  startUnit(p,3,fixed);complete(p,['hint']);
  startUnit(p,6,fixed);complete(p,['self','self','self','self','miss']);
  startUnit(p,7,fixed);complete(p,Array(5).fill('twice'));
  assert.equal(focusTopics(p)[0],7);
  const held=startDrill(p,'unit',7,fixed);
  assert.match(home(p,false),/つづきから/);
  p.settings.limit=6;
  assert.equal(focusTopics(p)[0],6);
  const before=structuredClone(p);
  for(const s of [7,10,-1,4.5,NaN])assert.equal(startDrill(p,'unit',s),undefined);
  assert.equal(startDrill(p,'unit',6,fixed,0),undefined);
  assert.equal(startDrill(p,'unit',6,fixed,999),undefined);
  assert.deepEqual(p,before);
  const newRun=startDrill(p,'mistakes',-1,fixed);checkSet(newRun);
  assert.ok(newRun.tasks.every(q=>q.step===6));
  assert.equal(resume(p,held.id),held);
  assert.match(records(p,{...defaultFilter(),tab:'errors',step:7}),/上限外/);
  restore(p);
});

test('review, manual, and mixed sets all resume independently and pay exactly once',()=>{
  let p=newPlayer();
  startUnit(p,2,fixed);complete(p,['miss','miss']);
  const card=draw(p,()=>0);p.hero=p.ally=card.id;
  const manual=startUnit(p,6,fixed);typeNumber(manual.current,'1');hint(manual.current);manual.current.move=1;
  const mix=startMix(p,day,fixed);respond(p);advance(p);
  const retry=startDrill(p,'mistakes',-1,fixed);respond(p);advance(p);hint(retry.current);
  const second=startDrill(p,'unit',2,fixed);
  assert.match(reviewHub(p),/とちゅうの ふくしゅう　2こ/);
  const notebook=new Notebook(()=>{let raw=JSON.stringify(p);return {getItem:()=>raw,setItem:(_,s)=>{raw=s},removeItem:()=>{raw=null}}});
  p=notebook.state;
  assert.deepEqual(start(p),second);
  assert.deepEqual(resume(p,retry.id),retry);
  const previous=structuredClone({visits:p.visits,stage:p.stage,streak:p.streak});
  for(let i=1;i<5;i++){respond(p,'self',later);if(i!==4)advance(p);}
  submit(p,retry.id,4,true,later);
  assert.equal(p.drillClears,1);
  assert.equal(clears(p),2);
  assert.equal(p.power,2);assert.equal(p.queue.length,1);
  assert.equal(p.cards[0].power,1);assert.equal(p.cards[0].trips,1);
  assert.deepEqual({visits:p.visits,stage:p.stage,streak:p.streak},previous);
  assert.ok(notebook.save());p=restore(p);advance(p);
  assert.deepEqual(resume(p,manual.id).current,manual.current);
  assert.deepEqual(resume(p,mix.id).tasks,mix.tasks);
  assert.deepEqual(resume(p,second.id).current,second.current);
  restore(p);
});

test('the ledger outlives the 30 reports; parent filters use the original index and the correct unit',()=>{
  const p=newPlayer(),random=generator(997);
  for(let i=0;i<40;i++){
    startUnit(p,i%10,random);complete(p,['miss','twice','self','self','hint']);
  }
  assert.equal(p.reports.length,30);
  assert.deepEqual(totals(p.study),{total:200,correct:120,solo:80});
  assert.equal(p.study.mistakes.reduce((a,m)=>a+m.count,0),80);
  const firstPage=records(p,{...defaultFilter(),tab:'errors'});
  assert.equal((firstPage.match(/data-go="drill-item-/g)||[]).length,pageSize);
  assert.match(firstPage,/misspage-1/);
  const secondPage=records(p,{...defaultFilter(),tab:'errors',page:1});
  assert.ok(secondPage.includes('data-go="drill-item-'+pageSize+'"'));
  for(let step=0;step<10;step++)for(const show of ['solved','open','all']){
    const page=records(p,{tab:'errors',step,show,page:0});
    const matches=p.study.mistakes.filter(m=>m.problem.step===step&&(show==='all'||m.solved===(show==='solved')));
    assert.equal((page.match(/data-go="drill-item-/g)||[]).length,Math.min(matches.length,pageSize));
    for(const m of matches.slice(0,pageSize)){
      assert.ok(page.includes('data-go="drill-item-'+p.study.mistakes.indexOf(m)+'"'));
      assert.ok(page.includes(equation(m.problem)));
    }
  }
  const before=structuredClone(p.study);
  const friend=draw(p,()=>0),ex=exercise(friend.problem);
  enter(ex,guess(ex));reviewCard(friend,ex,false);reviewCard(friend,ex,true);
  assert.deepEqual(p.study,before);
  restore(p);
});

test('invalid ledger and review data are rejected without affecting the intact notebook',()=>{
  const p=newPlayer();
  startUnit(p,2,fixed);complete(p,['miss']);startDrill(p,'mistakes',-1,fixed);
  for(const mutate of [
    q=>q.study.scores[2].correct=99,
    q=>q.study.scores[2].solo=-1,
    q=>q.study.mistakes[0].guess='<script>',
    q=>q.study.mistakes[0].count=99,
    q=>q.study.mistakes[0].day='broken',
    q=>q.active.drill='bad',
    q=>q.active.tasks[2]=q.active.tasks[1],
    q=>q.active.manual=true,
    q=>q.active.mixDay=day,
    q=>q.drillClears=-1
  ]){
    const bad=structuredClone(p);mutate(bad);
    assert.equal(parse(JSON.stringify(bad)),undefined);
  }
  restore(p);
});

test('a filtered batch drills just the selected outstanding equations, then returns to review when done',()=>{
  let p=newPlayer();
  startUnit(p,6,fixed);complete(p,['miss']);
  startUnit(p,7,fixed);complete(p,Array(5).fill('miss'));
  const scope={step:7,show:'open'};
  const targets=p.study.mistakes.filter(m=>m.problem.step===7).map(m=>expression(m.problem));
  const record=()=>records(p,{...scope,tab:'errors',page:0});
  assert.match(record(),/data-go="drill-list"/);
  const m=startDrill(p,scope,-1,fixed);checkSet(m);
  assert.deepEqual(new Set(m.tasks.map(expression)),new Set(targets));
  assert.match(parents(p,'',0,0),/復習　くりさがり　間違えた問題/);
  respond(p);advance(p);p=restore(p);
  const done=complete(p);
  assert.deepEqual(done.drill,scope);
  assert.doesNotMatch(record(),/data-go="drill-list"/);
  assert.match(results(p,done,false),/まえの もんだいを 5もん ひとりで とけたね/);
  assert.match(results(p,done,false),/data-go="review"[^>]*>ふくしゅうへ/);
  assert.equal(repeatSet(p),undefined);
  assert.equal(p.active,undefined);
  assert.equal(p.study.mistakes.filter(m=>!m.solved).length,1);
  const solved=startDrill(p,{step:7,show:'solved'},-1,fixed);checkSet(solved);
  assert.deepEqual(new Set(solved.tasks.map(expression)),new Set(targets));
  complete(p);
  const again=repeatSet(restore(p));checkSet(again);
  assert.deepEqual(again.drill,{step:7,show:'solved'});
  assert.ok(again.tasks.every(q=>q.step===7));
});

test('filtered practice respects the family limit, including a change during a set',()=>{
  const p=newPlayer();
  startUnit(p,1,fixed);complete(p,['miss']);
  startUnit(p,5,fixed);complete(p,['miss','miss']);
  const scope={step:5,show:'all'};
  const m=startDrill(p,scope,-1,fixed);checkSet(m);
  assert.ok(m.tasks.every(q=>q.step===5));
  for(const f of [{step:5,show:'none'},{step:0,show:'all'},{step:-2,show:'open'}]){
    const bad=structuredClone(p);bad.active.drill=f;
    assert.equal(parse(JSON.stringify(bad)),undefined);
  }
  p.settings.limit=1;
  const r=complete(p,['miss','miss']);
  assert.match(results(p,r,false),/ふくしゅうへ/);
  assert.equal(repeatSet(p),undefined);
  assert.doesNotMatch(records(p,{...scope,tab:'errors',page:0}),/drill-list|drill-item/);
  const fresh=startDrill(p,{step:-1,show:'open'},-1,fixed);checkSet(fresh);
  assert.ok(fresh.tasks.every(q=>q.step===1));
  restore(p);
});

test('a worked example cannot erase old totals on the first day after an update',()=>{
  const p=newPlayer();
  for(let i=0;i<30;i++){startUnit(p,3,fixed);complete(p);}
  delete p.study;
  assert.equal(totals(studyOf(p)).total,150);
  startUnit(p,7,fixed);typeNumber(p.active.current,'8');
  complete(p,Array(5).fill('model'));
  assert.equal(p.reports.length,30);
  assert.deepEqual(totals(studyOf(restore(p))),{total:150,correct:150,solo:150});
  assert.equal(p.study.mistakes.length,0);
  assert.ok(focusTopics(p).includes(7));
});

test('legacy misses corrected in a separate set stay resolved after migrating a paused exercise',()=>{
  let p=newPlayer();
  const m=startUnit(p,3,fixed);
  const ex=m.current;
  enter(ex,guess(ex));submit(p,m.id,0,false,day);
  const retry=startMix(p,day,fixed);
  assert.ok(retry.tasks.some(q=>expression(q)===expression(ex.problem)));
  complete(p);
  delete p.study;
  p=restore(p);
  const s=studyOf(p);
  assert.equal(s.mistakes.length,1);
  assert.equal(s.mistakes[0].solved,true);
  assert.equal(totals(s).total,6);
  resume(p,m.id);
  complete(p);
  assert.equal(totals(p.study).total,10);
  assert.equal(p.study.mistakes[0].count,1);
  assert.equal(p.study.mistakes[0].solved,true);
  assert.equal(p.reviews.length,0,'finishing an old retry cannot re-queue a newer independent success');
  restore(p);
});

test('a single past slip can leave recommendations while its record remains',()=>{
  const p=newPlayer();
  startUnit(p,2,fixed);complete(p,['miss']);
  assert.ok(focusTopics(p).includes(2));
  startDrill(p,'mistakes',-1,fixed);complete(p);
  startDrill(p,'unit',2,fixed);complete(p);
  assert.deepEqual(focusTopics(p),[]);
  assert.equal(p.study.mistakes[0].solved,true);
  assert.match(reviewHub(p),/できた もんだいを もういちど/);
  assert.equal(rate({total:201,correct:200}),'99%超');
  assert.equal(rate({total:201,correct:1}),'1%未満');
  assert.equal(rate({total:201,correct:201}),'100%');
  assert.equal(rate({total:201,correct:0}),'0%');
});
