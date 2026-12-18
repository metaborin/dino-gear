import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answer,expression,pool} from '../docs/js/math.js';
import {daysSinceStart,localDay} from '../docs/js/calendar.js';
import {mixPlan,mixQuestions,mixTopics} from '../docs/js/adaptive.js';
import {advance,clears,hint,newPlayer,repeatSet,resume,startMix,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {parse} from '../docs/js/storage.js';
import {parents} from '../docs/js/parents.js';
import {home} from '../docs/js/base.js';

const day='2026-12-18';
const fixed=()=>.37;
const restored=p=>{
  const saved=parse(JSON.stringify(p));
  assert.deepEqual(saved,p);
  return saved;
};
function respond(p,mode='self') {
  const {current:ex,id,results}=p.active;
  const send=(show=false)=>submit(p,id,results.length,show,day);
  if(mode==='hint')hint(ex);
  if(mode==='model'){send(true);return;}
  if(mode==='miss'||mode==='twice'){
    const value=answer(ex.problem);
    const wrong=ex.choices.length?ex.choices.find(n=>n!==value):value===0?1:0;
    typeNumber(ex,String(wrong));
    send();
    if(mode==='twice'){typeNumber(ex,String(wrong));send();return;}
  }
  for(const digit of String(answer(ex.problem)))typeNumber(ex,digit);
  send();
}
function finish(p,modes=[]){
  while(p.active){
    const m=p.active;
    if(!m.current.outcome)respond(p,modes[m.results.length]);
    assert.ok(m.current.outcome);
    advance(p,fixed);
  }
  return p.reports[0];
}

test('calendar weights use elapsed days within the same school year, even in January or a leap year',()=>{
  assert.equal(daysSinceStart(day,7),28);
  assert.equal(daysSinceStart(day,6),64);
  assert.equal(daysSinceStart('2027-01-01',7),42);
  assert.equal(daysSinceStart('2027-01-25',8),0);
  assert.equal(daysSinceStart('2028-03-01',9),29);
  assert.equal(daysSinceStart('2028-04-01',0),0);
  const p=newPlayer(),dec=mixPlan(p,day);
  assert.equal(dec.limit,7);
  assert.ok(dec.shares[7]>dec.shares[6]&&dec.shares[6]>dec.shares[5]);
  assert.ok(dec.shares[7]+dec.shares[6]>=450);
  assert.ok(dec.shares[7]>dec.shares[0]*3);
  assert.ok(mixPlan(p,'2026-11-20').shares[7]>dec.shares[7]);
  assert.ok(mixPlan(p,'2027-01-24').shares[7]<dec.shares[7]);
  assert.equal(mixPlan(p,'2027-04-01').shares[0],1000);
});

test('across all 200 offsets, actual sampled frequencies equal the family percentages exactly',()=>{
  const p=newPlayer();
  for(let i=0;i<10;i++){
    p.settings.limit=i;
    for(const target of [-1,0,i]){
      p.reviews=target<0?[]:[{problem:pool(target)[0],priority:'help',age:1,wrong:1}];
      const plan=mixPlan(p,'2027-02-10');
      assert.equal(plan.limit,i);
      for(const constant of [0,.499,.99999]){
        const counts=Array(i+1).fill(0);
        for(let pos=0;pos<200;pos++){
          let first=true;
          const topics=mixTopics(plan,()=>{if(!first)return constant;first=false;return (pos+.5)/200;});
          assert.equal(topics.length,5);
          assert.ok(topics.every((s,n)=>s<=i&&(!i||!n||topics[n-1]!==s)));
          assert.ok(new Set(topics).size>=Math.min(i+1,3));
          if(target>=0)assert.ok(topics.includes(target));
          for(const step of topics)counts[step]++;
        }
        assert.deepEqual(counts,plan.shares);
      }
    }
  }
});

test('actual errors precede voluntary hints and examples, and a solo success clears the expression',()=>{
  let p=newPlayer();
  startUnit(p,2,fixed);
  const r=finish(p,['hint','model','miss','twice']);
  assert.deepEqual(r.results.map(x=>x.wrong),[0,0,1,2,0]);
  assert.deepEqual(r.results.map(x=>x.outcome),['help','model','help','model','self']);
  p=restored(p);
  const first=r.results[2].problem,second=r.results[3].problem;
  assert.deepEqual(mixPlan(p,day).review.problem,first);
  const m=startMix(p,day,fixed);
  assert.equal(m.tasks.filter(q=>expression(q)===expression(first)).length,1);
  assert.ok(m.tasks.every(q=>q.step<=7));
  finish(p);
  assert.ok(!p.reviews.some(x=>expression(x.problem)===expression(first)));
  assert.deepEqual(mixPlan(p,day).review.problem,second);
  const another=repeatSet(p,day,fixed);
  assert.ok(another.tasks.some(q=>expression(q)===expression(second)));
  finish(p);
  assert.equal(p.queue.length,3);
  assert.equal(clears(p),3);
  assert.equal(p.power,3);
  restored(p);
});

test('a blank or an unfinished entry is not a miss; an actual wrong submission survives pause and reload',()=>{
  let p=newPlayer();
  const manual=startUnit(p,6,fixed);
  submit(p,manual.id,0,false,day);
  typeNumber(manual.current,'1');
  assert.equal(p.reviews.length,0);
  submit(p,manual.id,0,false,day);
  assert.equal(p.reviews.length,1);
  assert.equal(p.reviews[0].wrong,1);
  assert.equal(p.reports.length,0);
  p=restored(p);
  const run=startMix(p,day,fixed);
  assert.ok(run.tasks.some(q=>expression(q)===expression(manual.current.problem)));
  assert.equal(p.queue.length,0);
  p=restored(p);
  const original=resume(p,manual.id);
  assert.equal(original.current.wrong,1);
  assert.equal(original.current.hint,true);
  respond(p);
  assert.equal(p.reviews.length,1);
  assert.equal(p.reviews[0].wrong,1);
  assert.deepEqual(resume(p,run.id).tasks,run.tasks);
});

test('retrying with a hint retains confirmed error priority, while rotating among multiple misses',()=>{
  const p=newPlayer();
  startUnit(p,6,fixed);
  const r=finish(p,['miss','miss']);
  const a=r.results[0].problem,b=r.results[1].problem;
  const mix=startMix(p,day,fixed);
  const modes=mix.tasks.map(q=>q.step===6?'hint':'self');
  finish(p,modes);
  assert.equal(p.reviews.find(x=>expression(x.problem)===expression(a)).wrong,1);
  assert.deepEqual(mixPlan(p,day).review.problem,b);
  restored(p);
});

test('topic difficulty is inferred from the actual exercises and is independent of a reserved review',()=>{
  const p=newPlayer(),base=mixPlan(p,day);
  const compare=(modes)=>{
    const q=newPlayer();
    startUnit(q,2,fixed);
    finish(q,modes);
    // Isolate the unit boost from the extra slot for the exact expression.
    return mixPlan({...q,reviews:[]},day).shares[2];
  };
  const correct=compare([]),hints=compare(Array(5).fill('hint'));
  const mistakes=compare(Array(5).fill('miss')),examples=compare(Array(5).fill('twice'));
  assert.equal(correct,base.shares[2]);
  assert.ok(correct<hints&&hints<mistakes&&mistakes<examples);
  assert.ok(compare(['miss'])<compare(['self','self','self','self','miss']));
  startMix(p,day,fixed);
  const r=finish(p,['miss']);
  const first=r.results[0].problem.step;
  const mix=mixPlan(p,day);
  assert.ok(mix.needs[first]>0);
  assert.ok(mix.needs.every((v,i)=>i===first||v===0));
  assert.ok(mix.shares[first]>base.shares[first]);
});

test('successful attempts gradually remove the unit boost; a solved item never sticks in the queue',()=>{
  const p=newPlayer(),base=mixPlan(p,day);
  startUnit(p,3,fixed);
  const r=finish(p,['self','self','self','self','miss']);
  const problem=r.results.at(-1).problem;
  const weak=mixPlan(p,day);
  assert.ok(weak.shares[3]>=200);
  const next=startUnit(p,3,fixed);
  assert.deepEqual(next.current.problem,problem);
  finish(p);
  const better=mixPlan(p,day);
  assert.equal(better.review,undefined);
  assert.ok(weak.shares[3]>better.shares[3]&&better.shares[3]>base.shares[3]);
  startUnit(p,3,fixed);finish(p);
  assert.deepEqual(mixPlan(p,day).shares,base.shares);
  restored(p);
});

test('a lower parent limit, an earlier date or an April reset excludes both the miss and the weak unit',()=>{
  const p=newPlayer();
  startUnit(p,7,fixed);
  finish(p,Array(5).fill('twice'));
  const plain=newPlayer();
  for(const [date,cap] of [['2026-11-19',9],[day,6],['2027-04-01',9]]){
    p.settings.limit=plain.settings.limit=cap;
    const plan=mixPlan(p,date);
    assert.deepEqual(plan,mixPlan(plain,date));
    assert.ok(mixQuestions(plan,fixed,[]).every(q=>q.step<=plan.limit));
  }
  assert.equal(mixPlan(p,day).review.problem.step,7);
  p.settings.fixed=2;
  const mix=startMix(p,day,fixed);
  assert.ok(mix.tasks.some(q=>q.step===7));
  const manual=startUnit(p,2,fixed);
  assert.ok(manual.tasks.every(q=>q.step===2));
  assert.deepEqual(resume(p,mix.id),mix);
});

test('a reserved review stays unique even when both zero and multiples of ten contain 10−10',()=>{
  const p=newPlayer();
  for(const unit of [4,8]){
    const problem=pool(unit).find(q=>expression(q)==='10−10');
    p.reviews=[{problem,age:1,priority:'model',wrong:2}];
    const plan=mixPlan(p,'2027-03-31');
    for(let pos=0;pos<200;pos++){
      let first=true;
      const questions=mixQuestions(plan,()=>{if(!first)return 0;first=false;return (pos+.5)/200;},[]);
      assert.equal(new Set(questions.map(expression)).size,5);
      assert.equal(questions.find(q=>expression(q)==='10−10').step,unit);
    }
  }
});

test('previously saved support records and partially completed sets still work without inferring exact misses',()=>{
  let p=newPlayer();
  startUnit(p,2,fixed);
  finish(p,['hint']);
  for(const r of p.reports[0].results)delete r.wrong;
  const manual=startUnit(p,3,fixed);
  respond(p,'model');
  delete manual.results[0].wrong;
  p.reviews=p.reviews.filter(q=>q.problem.step!==3);
  p=restored(p);
  const old=mixPlan(p,day);
  assert.equal(old.review.wrong,undefined);
  assert.ok(old.needs[2]>0);
  finish(p);
  assert.equal(mixPlan(p,day).review.problem.step,3);
  restored(p);
  for(const [key,value] of [['reviews',-1],['reviews',3],['reports',3],['reports',1.5]]){
    const bad=structuredClone(p);
    const target=key==='reviews'?bad.reviews[0]:bad.reports[0].results[0];
    target.wrong=value;
    assert.equal(parse(JSON.stringify(bad)),undefined);
  }
});

test('the parent view shows real current shares and the next retry, without labeling the child',()=>{
  const p=newPlayer();
  startUnit(p,0,fixed);finish(p,['miss']);
  const plan=mixPlan(p,localDay()),page=parents(p,'',0,0);
  const section=page.split('class="topic-shares"')[1].split('</ol>')[0];
  const displayed=Array.from(section.matchAll(/<b>([\d.]+)%<\/b>/g),m=>Math.round(Number(m[1])*10));
  assert.deepEqual(displayed,[...plan.shares].sort((a,b)=>b-a));
  assert.match(page,/次に解き直す式/);
  assert.match(page,/解き直して正解/);
  assert.doesNotMatch(home(p,false),/苦手|誤答|解き直し/);
});
