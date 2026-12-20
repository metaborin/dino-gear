import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answer,equation,expression,levels,pool,reading} from '../docs/js/math.js';
import {advance,charge,check,exercise,hint,newPlayer,start,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {parse} from '../docs/js/storage.js';
import {guide} from '../docs/js/hints.js';
import {howto,startWords} from '../docs/js/path.js';
import {lessonVoice,practiceView} from '../docs/js/practice.js';
import {detail,growth,hangar,home,results,team} from '../docs/js/base.js';
import {drawId} from './draw-helper.mjs';

const random=()=>.4;
const ui=(ex,options={})=>({ex,index:0,id:-1,practice:false,intro:false,spoken:false,modelStep:null,...options});
const problem=(step,formula)=>pool(step).find(q=>expression(q)===formula);
const text=html=>html.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const actions=html=>Array.from(html.matchAll(/data-go="([^"]+)"/g),m=>m[1]);
function solve(p){
  const m=p.active;
  for(const digit of String(answer(m.current.problem)))typeNumber(m.current,digit);
  submit(p,m.id,m.results.length);
}
test('home, instructions and the empty capsule room always offer the same next activity',()=>{
  const p=newPlayer();
  const launch=expected=>{
    assert.equal(startWords(p),expected);
    for(const content of [home(p,false),howto(p),...(p.queue.length?[]:[hangar(p)])]){
      assert.ok(actions(content).includes('start'));
      assert.ok(text(content).includes(expected));
    }
  };
  launch('おまかせ ５もん');
  p.settings.sequence=true;
  launch('５もん はじめる');
  assert.ok(!actions(home(p,false)).includes('heroes'));
  assert.equal(howto(p).match(/<li>/g).length,3);
  const m=start(p,undefined,random);
  const first=practiceView(p,ui(m.current,{intro:true}));
  assert.match(first,/class="groups"/);
  assert.equal(actions(first).filter(s=>s.startsWith('pick-')).length,3);
  assert.doesNotMatch(first,/data-go="submit"/);
  for(let i=0;i<5;i++){
    solve(p);
    assert.equal(p.queue.length,Number(i===4));
    const view=practiceView(p,ui(m.current,{index:i}));
    assert.equal((view.match(/class="finished/g)||[]).length,i+1);
    assert.match(view,/class="flower"/);
    assert.doesNotMatch(view,/エネルギー/);
    assert.ok(text(view).includes(i<4?'あと '+(4-i)+' もん！':'ごほうびを みる'));
    if(i!==4)advance(p,random);
    launch(i<4?'つづきから':'ごほうびを みる');
  }
  const saved=parse(JSON.stringify(p));
  assert.equal(startWords(saved),'ごほうびを みる');
  advance(saved);
  assert.equal(saved.queue.length,1);
  const result=results(saved,saved.reports[0],false);
  assert.ok(result.includes(equation(m.current.problem)));
  assert.match(result,/ガチャけん ＋１/);
  assert.match(result,/コア ＋１/);
  assert.equal(startWords(saved),'５もん はじめる');
});
test('all ten topics mark exactly one movable piece until the last hint tap',()=>{
  const p=newPlayer();
  for(const [step] of levels.entries())for(const q of pool(step)){
    const ex=exercise(q,random);
    hint(ex);
    const end=guide(q).end;
    for(let n=0;n<=end;n++){
      ex.move=n;
      const view=practiceView(p,ui(ex));
      const count=view.split(' touch-next').length-1;
      assert.equal(count,Number(n<end),expression(q)+' move '+n);
      if(n===end){
        assert.ok(!view.includes('data-go="step"'));
        continue;
      }
      const g=guide(q,n);
      const sign=q.last&&n>=q.b?q.last:q.op;
      const expected=sign==='−'?'circle':q.op==='は'?'covered':'gem';
      assert.equal(g[g.next.area][g.next.index],expected);
      assert.ok(view.includes('class="'+expected+(g.tens?' bundle':'')+' touch-next"'),expression(q));
      assert.ok(view.includes('data-go="step"'));
    }
  }
});
test('a hidden group is described without telling the answer and bundles use their own unit',()=>{
  const p=newPlayer();
  const intro=exercise(problem(0,'3 は 1 と'));
  hint(intro);
  const cue=guide(intro.problem).label;
  assert.match(cue,/かくれている/);
  assert.doesNotMatch(cue,/2こ/);
  assert.match(practiceView(p,ui(intro)),/１こ あける/);
  const bundle=exercise(problem(8,'90＋10'));
  check(bundle,true);
  const demo=practiceView(p,ui(bundle));
  assert.ok(demo.includes('１たばずつ みる'));
  assert.ok(demo.includes('100'));
  assert.ok(!practiceView(p,ui(bundle,{modelStep:0,walking:true})).includes('１こずつ'));
});
test('wrong answers retry gently, accepting a hint still gives credit and explains the calculation',()=>{
  const p=newPlayer();
  const ex=exercise(problem(6,'8＋5'));
  typeNumber(ex,'7');check(ex);
  const retry=practiceView(p,ui(ex));
  assert.match(retry,/もういちど/);
  assert.match(retry,/10に するには/);
  assert.doesNotMatch(retry,/class="flower"|data-go="next"|8＋5＝13/);
  assert.equal(ex.input,'');
  ex.move=2;
  assert.ok(text(practiceView(p,ui(ex))).includes('10と 3で いくつ？'));
  assert.match(lessonVoice(ui(ex)),/はち たす ご は いくつ/);
  typeNumber(ex,'1');typeNumber(ex,'3');check(ex);
  const solved=practiceView(p,ui(ex));
  assert.ok(text(solved).includes(guide(ex.problem).solve));
  assert.match(solved,/いっしょに できたね！/);
  assert.ok(lessonVoice(ui(ex)).includes(reading(ex.problem,true)));
  assert.equal(ex.outcome,'help');
});
test('a direct answer and a partial hint both explain the intermediate number in print and voice',()=>{
  const p=newPlayer();
  for(const mode of ['self','help','model']){
    const ex=exercise(problem(5,'6＋3−3'));
    if(mode==='help'){hint(ex);ex.move=1;}
    typeNumber(ex,'6');check(ex,mode==='model');
    const description='6＋3は 9。9−3は 6。';
    assert.ok(text(practiceView(p,ui(ex))).includes(description));
    assert.ok(lessonVoice(ui(ex)).includes(description));
  }
});
test('walking through a worked example never changes recorded progress, answers or rewards',()=>{
  const p=newPlayer();
  const m=startUnit(p,7,random);
  const ex=m.current;
  submit(p,m.id,0,true);
  const before=structuredClone(p),total=guide(ex.problem).end;
  for(let n=0;n<total;n++){
    const view=practiceView(p,ui(ex,{modelStep:n,walking:true}));
    assert.equal((view.match(/class="finished/g)||[]).length,1);
    assert.match(view,/data-go="walk"/);
    assert.doesNotMatch(view,/class="solved|data-go="next"|data-go="submit"/);
  }
  const end=practiceView(p,ui(ex));
  assert.match(end,/１こずつ みる/);
  assert.match(end,/data-go="next"/);
  assert.doesNotMatch(end,/class="flower"|せいかい/);
  const card=practiceView(p,ui(ex,{practice:true}));
  assert.match(card,/カードの １もん/);
  assert.doesNotMatch(card,/journey|ticket-art|ごほうび/);
  assert.deepEqual(p,before);
});
test('a paused hint restores its board and digits without duplicating the read-aloud line',()=>{
  const p=newPlayer();
  const m=startUnit(p,6,random);
  hint(m.current);m.current.move=1;typeNumber(m.current,'1');
  const reloaded=parse(JSON.stringify(p));
  const resumed=reloaded.active.current;
  const view=practiceView(reloaded,ui(resumed,{spoken:true}));
  const description=guide(resumed.problem,1).text;
  assert.equal(text(view).split(description).length,2);
  assert.ok(view.includes(reading(resumed.problem)));
  assert.match(view,/class="entered [^"]*">1<\/output>/);
  assert.match(view,/data-go="undo"/);
  assert.match(view,/くりあがり/);
});
test('ready evolutions appear before unused cores without changing a single stored card',()=>{
  const p=newPlayer();
  for(const id of [0,1,20,35]){
    p.queue.push({day:'2026-12-18',problem:pool(2)[0]});
    drawId(p,id);
  }
  p.cards[2].power=1;
  p.cards[3].power=3;
  const before=structuredClone(p);
  const order=actions(team(p,-1)).filter(a=>a.startsWith('growth-'));
  assert.deepEqual(order,['growth-35','growth-20','growth-rex','growth-0','growth-1']);
  assert.deepEqual(before,p);
});
test('training keeps unseen forms secret and counts banked cores before evolution',()=>{
  const p=newPlayer();
  assert.ok(actions(growth(p,0,false)).includes('start'));
  const fresh=growth(p,2,false);
  assert.match(fresh,/コア 3こで しんか　あと 3こ/);
  assert.match(fresh,/コア 6こで しんか　あと 6こ/);
  assert.deepEqual(actions(fresh).filter(a=>a.startsWith('form-')),['form-0']);
  assert.doesNotMatch(fresh+howto(p),/みほん|ジェットレックス|ソーラーレックス|media\/(jet|solar)/);
  for(let i=0;i<3;i++){
    start(p,undefined,random);
    for(let k=0;k<5;k++){solve(p);advance(p,random)}
    const view=growth(p,0,false);
    assert.match(view,i<2?/コアを いれる/:/しんか する！/);
    assert.ok(view.includes('もっている コア '+(i+1)+'こ'));
  }
  const later=growth(p,2,false);
  assert.match(later,/コア 6こで しんか　あと 3こ/);
  assert.ok(actions(later).includes('charge'));
  assert.doesNotMatch(later,/ジェット|ソーラー|media\/(jet|solar)|form-[12]|replayEquip/);
  assert.deepEqual(charge(p),[1]);
  const evolved=growth(p,2,true);
  assert.match(evolved,/form-1/);
  assert.match(evolved,/jet-idle\.mp4/);
  assert.doesNotMatch(evolved,/ソーラー|media\/solar|form-2/);
  assert.ok(actions(growth(p,0,false)).includes('wear'));
  const c=drawId(p,0);
  const choices=()=>actions(detail(p,c.id,true,false));
  assert.ok(choices().includes('pair')&&choices().includes('hero-0'));
  p.ally=c.id;
  assert.ok(!choices().includes('pair'));
  p.hero=c.id;
  assert.ok(!choices().includes('hero-0'));
  assert.ok(choices().includes('growth-0'));
  assert.match(howto(p),/おともは けいさん/);
});
