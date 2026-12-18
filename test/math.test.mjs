import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answer, choose, expression, firstValue, levels, options, pool, reading, validProblem
} from '../docs/js/math.js';
import {guide} from '../docs/js/hints.js';
import {exercise, typeNumber, check} from '../docs/js/session.js';

const find=(s,formula)=>pool(s).find(p=>expression(p)===formula);
const isBlock=x=>['gem','circle'].includes(x);
const valueOfDiagram=g=>
 (g.tens?10:1)*(g.box.filter(isBlock).length+g.outside.filter(isBlock).length)+10*g.extraTens;
const sum=(op,a,b)=>op==='＋'?a+b:a-b;

test('all 10 levels have distinct, in-range problems and exact readouts',()=>{
  for(const [i] of levels.entries()) {
    const set=pool(i);
    assert.ok(set.length>=5);
    assert.equal(new Set(set.map(expression)).size,set.length);
    for(const p of set){
      assert.ok(validProblem(p),i+' '+expression(p));
      const mid=sum(p.op,p.a,p.b);
      const total=p.last?sum(p.last,mid,p.c):mid;
      assert.equal(answer(p),total);
      assert.ok(total>=0 && total<=100 && mid>=0);
      assert.ok(total>0 || i>=4);
      assert.ok(!reading(p,true).includes('undefined'));
      assert.ok(!reading(p).match(/[0-9]/));
      if (i<=1) {
        assert.ok(p.b>0 && p.b<p.a && p.a>=(i===0?2:6) && p.a<=(i===0?5:10));
        for(const random of [()=>0,()=>.56,()=>.99999]){
          const list=options(p,random);
          assert.equal(list.length,3);
          assert.ok(list.includes(total));
          assert.equal(new Set(list).size,3);
        }
      }
      if (i===2) assert.ok(p.a>0 && p.b>0 && total<=10);
      if (i===3) assert.ok(p.a>=2 && p.a<=10 && p.b>=1 && total>0);
      if (i===4) assert.ok(p.a===0 || p.b===0 || p.op==='−' && p.b===p.a);
      if (i===5) assert.ok(mid<=10 && total<=10 && [p.a,p.b,p.c].every(x=>x>=1&&x<=9));
      if (i===6) assert.ok(total>=11&&total<=18&&p.a<=9&&p.b<=9);
      if (i===7) assert.ok(p.a>=11&&p.a<=18&&total<=9&&!!find(6,`${total}＋${p.b}`));
      if (i===8) assert.ok(p.a%10===0 && p.b%10===0);
      if (i===9) assert.equal(Math.floor(p.a/10),Math.floor(total/10));
      const ex=exercise(p);
      for(const digit of String(total)) typeNumber(ex,digit);
      assert.equal(check(ex),'self');
    }
  }
});

test('every diagram ends at the answer, without exceeding its frame at any intermediate move',()=>{
  for (const [step] of levels.entries()) for(const p of pool(step)){
    const g=guide(p,1000);
    assert.ok(g.step===g.end);
    if (p.op==='は') {
      assert.equal(g.box.filter(c=>c==='gem').length,answer(p));
      assert.equal(g.box.filter(c=>c==='circle').length,p.b);
    } else assert.equal(valueOfDiagram(g),answer(p),expression(p));
    for(let move=0;move<=g.end;move++){
      const h=guide(p,move);
      assert.equal(h.box.length,10);
      assert.ok(h.outside.length<=9 || (h.outside.length===10 && expression(p)==='0＋10' && move===0));
      assert.ok(h.text && h.label && !h.text.includes('undefined'));
      if (step===5 && move===p.b) {
        assert.equal(h.box.filter(isBlock).length,firstValue(p));
      }
    }
  }
});
test('all three-number explanations give both operations regardless of the hint position',()=>{
  for(const p of pool(5)){
    const mid=p.op==='＋'?p.a+p.b:p.a-p.b;
    const last=p.last==='＋'?mid+p.c:mid-p.c;
    const both=`${p.a}${p.op}${p.b}は ${mid}。${mid}${p.last}${p.c}は ${last}。`;
    for(let moved=0;moved<=p.b+p.c;moved++)assert.equal(guide(p,moved).solve,both);
  }
});
test('carry uses two moves for 8+5, borrow removes six from the ten for 13-6',()=>{
  const carry=find(6,'8＋5'), borrow=find(7,'13−6');
  assert.equal(guide(carry).end,2);
  assert.equal(guide(carry,1).outside.length,4);
  assert.equal(guide(carry,2).box.filter(x=>x==='gem').length,2);
  assert.equal(guide(carry,2).outside.length,3);
  assert.equal(guide(borrow,6).box.filter(x=>x==='removed').length,6);
  assert.equal(guide(borrow,6).outside.length,3);
  assert.equal(guide(borrow,6).box.filter(x=>x==='circle').length,4);
});
test('zero, repeated tens and three digits stay valid in their own levels',()=>{
  for (const [step,f,n] of [[2,'9＋1',10],[6,'9＋2',11],[6,'9＋9',18],[7,'11−9',2],[7,'18−9',9],
    [4,'0＋8',8],[4,'10−10',0],[8,'10−10',0],[8,'90＋10',100],[8,'100−100',0],[9,'38−8',30]]) {
    const p=find(step,f);
    assert.equal(answer(p),n);
    assert.ok(validProblem(p));
  }
  assert.equal(guide(find(4,'0＋10')).outside.length,10);
  const ex=exercise(find(8,'90＋10'));
  for (const digit of '01004') typeNumber(ex,digit);
  assert.equal(ex.input,'100');
  assert.equal(check(ex),'self');
  assert.equal(ex.outcome,'self');
});
test('fifth question retains a supported first operand when possible',()=>{
  const carry=find(6,'8＋5');
  const choices=[find(2,'8＋2'),carry,find(6,'9＋4'),find(6,'7＋4')];
  assert.equal(expression(choose(6,choices,()=>0,false,false,carry)),'8＋4');
  assert.ok(pool(5,false,true).every(p=>p.op==='＋'&&p.last==='＋'));
});
