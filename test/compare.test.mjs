import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance,hint,newPlayer,startDrill,startUnit,submit,typeNumber} from '../docs/js/session.js';
import {answer,levels} from '../docs/js/math.js';
import {bounds,initialPeriod,lengthOf,periodStats,preceding,shift} from '../docs/js/period.js';
import {comparePeriods,deltaLabel,difference,measureKeys,measureLabel,measureValue,scaleFor} from '../docs/js/compare.js';
import {comparisonView} from '../docs/js/compareView.js';
import {dailyView} from '../docs/js/dailyView.js';
import {dailyOf} from '../docs/js/days.js';
import {studyOf} from '../docs/js/study.js';
import {parse} from '../docs/js/storage.js';

const today='2026-12-18';
const filter=(span='week',rest={})=>({...initialPeriod(),compare:true,span,...rest});
const custom=(from,to)=>filter('custom',{from,to});
const period=(from,to)=>({from,to});
const score=(total,correct=total,solo=correct)=>({total,correct,solo});
const unit=(step,...s)=>({step,...score(...s)});
const day=(date,...units)=>({day:date,units});
const row=(n,c,s,active=1,size=7)=>({score:score(n,c,s),size,active,partial:false});
const html=(days,step=-1,f=filter())=>comparisonView(days,f,step,today,'');
const fixture=[
  day('2026-12-04',unit(7,99)),  // Outside both weeks
  day('2026-12-05',unit(7,1,0),unit(2,3,3,1)),
  day('2026-12-11',unit(7,4,3,3)),
  day('2026-12-12',unit(7,5,4,2),unit(6,3,0)),
  day('2026-12-15',unit(7,2,1,1)),
  day('2026-12-18',unit(7,3,3,1),unit(6,2,0)),
  day('2026-12-19',unit(7,99))
];

test('week, month, quarter and inclusive custom ranges compare against the immediately preceding period',()=>{
  assert.deepEqual(preceding(filter(),today),period('2026-12-05','2026-12-11'));
  assert.deepEqual(preceding(filter('month'),today),period('2026-10-19','2026-11-18'));
  assert.deepEqual(preceding(filter('quarter'),today),period('2026-06-19','2026-09-18'));
  assert.deepEqual(preceding(filter(),'2027-01-02'),period('2026-12-20','2026-12-26'));
  assert.deepEqual(preceding(custom('2026-12-10','2026-12-14'),today),period('2026-12-05','2026-12-09'));
  assert.deepEqual(preceding(custom('2025-01-01','2025-01-01'),today),period('2024-12-31','2024-12-31'));
  assert.deepEqual(preceding(custom('2024-03-01','2024-03-02'),today),period('2024-02-28','2024-02-29'));
});

test('two monthly boundaries use the same original day even across shorter months and leap years',()=>{
  for(const [end,lastMonth,thisMonth] of [
    ['2027-03-31','2027-02-01','2027-03-01'],
    ['2027-03-30','2027-01-31','2027-03-01'],
    ['2028-03-31','2028-02-01','2028-03-01'],
    ['2028-03-29','2028-01-30','2028-03-01'],
    ['2028-02-29','2027-12-30','2028-01-30'],
    ['2027-01-31','2026-12-01','2027-01-01'],
    ['2027-12-01','2027-10-02','2027-11-02']
  ]){
    const d=comparePeriods([],filter('month'),end);
    assert.deepEqual(d.before.period,period(lastMonth,shift(thisMonth,-1)));
    assert.deepEqual(d.after.period,period(thisMonth,end));
  }
  assert.deepEqual(preceding(filter('quarter'),'2028-05-31'),period('2027-12-01','2028-02-29'));
  for(let i=0;i<1461;i++){
    const end=shift('2025-01-01',i);
    for(const [span,min,max] of [['week',7,7],['month',28,31],['quarter',89,92]]){
      const f=filter(span),a=bounds(f,end),b=preceding(f,end);
      assert.equal(a.to,end);
      assert.equal(shift(b.to,1),a.from);
      for(const s of [a,b])assert.ok(lengthOf(s)>=min&&lengthOf(s)<=max);
    }
  }
});

test('comparison counts answered topics and distinct active dates, including a unit on only one side',()=>{
  const before=structuredClone(fixture);
  const result=comparePeriods(fixture,filter(),today);
  assert.deepEqual(result.all.before.score,score(8,6,4));
  assert.deepEqual(result.all.after.score,score(15,8,4));
  assert.equal(result.all.before.active,2);assert.equal(result.all.after.active,3);
  assert.deepEqual(result.studied.map(d=>d.step),[2,6,7]);
  const seven=result.units[7];
  assert.deepEqual(seven.before,row(5,3,3,2));
  assert.deepEqual(seven.after,row(10,8,4,3));
  assert.equal(difference(seven,'correct'),20);
  assert.equal(difference(seven,'solo'),-20);
  assert.equal(difference(seven,'total'),5);
  assert.equal(difference(seven,'active'),1);
  assert.equal(difference(seven,'average'),5/7);
  assert.equal(difference(result.all,'average'),1);
  assert.equal(result.units[6].after.active,2);
  assert.equal(result.units[2].before.active,1);
  assert.deepEqual(fixture,before);
});

test('differences use actual fractions before rounding even when a tiny change looks unchanged',()=>{
  const sample={before:row(3,1,1),after:row(3,2,1)};
  assert.equal(deltaLabel(difference(sample,'correct'),'correct'),'＋33.3ポイント');
  assert.equal(deltaLabel(difference(sample,'solo'),'solo'),'変化なし');
  const tiny={before:row(10000,7060,7059),after:row(10000,7059,7059)};
  assert.equal(measureLabel(tiny.before,'correct'),measureLabel(tiny.after,'correct'));
  assert.equal(deltaLabel(difference(tiny,'correct'),'correct'),'0.1ポイント未満の低下');
  assert.equal(deltaLabel(-1,'total'),'−1問');
  assert.equal(deltaLabel(2,'active'),'＋2日');
  assert.equal(deltaLabel(0,'average'),'変化なし');
  assert.equal(deltaLabel(-.003,'average'),'0.01問未満の減少');
  assert.equal(measureLabel(row(1,1,1,1,92),'average'),'0.01問');
  assert.equal(measureLabel(row(1,1,1,1,365),'average'),'0.01問未満');
  const a={before:row(20,0,0,15,31),after:row(17,0,0,13,30)};
  assert.equal(measureLabel(a.before,'average'),'0.65問');
  assert.equal(measureLabel(a.after,'average'),'0.57問');
  assert.equal(deltaLabel(difference(a,'average'),'average'),'−0.08問');
});

test('average per calendar day allows unequal month lengths without treating days off as missing',()=>{
  const d=comparePeriods([day('2026-10-19',unit(0,31,27)),day('2026-12-18',unit(0,30,23))],filter('month'),today);
  assert.equal(d.before.size,31);assert.equal(d.after.size,30);
  const pair=d.all;
  assert.equal(difference(pair,'total'),-1);
  assert.equal(difference(pair,'active'),0);
  assert.equal(difference(pair,'average'),0);
  assert.equal(measureLabel(pair.after,'average'),'1問');
  assert.equal(scaleFor([pair],'active'),31);
  assert.equal(scaleFor([pair],'total'),31);
  assert.equal(scaleFor([pair],'average'),1);
});

test('a genuine 0% is distinct from no answers or an incomplete prior record',()=>{
  const {units,studied}=comparePeriods(fixture,filter(),today);
  const n=units[6],old=units[2];
  assert.equal(measureLabel(n.before,'correct'),'—');
  assert.equal(measureLabel(n.after,'correct'),'0%');
  assert.equal(measureLabel(n.before,'total'),'0問');
  assert.equal(difference(n,'correct'),undefined);
  assert.equal(difference(n,'total'),5);
  assert.equal(difference(old,'correct'),undefined);
  assert.equal(difference(old,'solo'),undefined);
  assert.equal(difference(old,'total'),-3);
  assert.equal(difference(old,'active'),-1);
  assert.equal(scaleFor(studied,'total'),10);
  assert.equal(scaleFor(studied,'correct'),100);
  assert.equal(scaleFor(studied,'solo'),100);
  assert.equal(scaleFor(studied,'average'),10/7);
  const missing=[{...day('2026-12-11'),partial:true,legacy:true},day(today,unit(7,5,3,2))];
  const {all}=comparePeriods(missing,filter(),today);
  for(const key of measureKeys){
    assert.equal(measureValue(all.before,key),undefined);
    assert.equal(measureLabel(all.before,key),'—');assert.equal(difference(all,key),undefined);
  }
  assert.match(html(missing),/参考値/);
  assert.equal((html(missing).match(/一部の記録のみ/g)||[]).length,1);
  assert.match(html(missing),/内訳なし/);
  assert.doesNotMatch(html(missing),/＋5問|−100ポイント/);
  assert.match(html(fixture,6),/前の期間は解答の記録がない/);
  assert.match(html(fixture,2),/今回の期間は解答の記録がない/);
  assert.match(html([],7),/どちらの期間にも解答の記録がありません/);
  assert.match(html([]),/両方の期間に１問以上/);
  assert.doesNotMatch(html([],7),/NaN|Infinity|undefined|変化なし/);
});

test('every group for a topic uses the same scale, and switching metrics does not change the focus summary',()=>{
  for(const measure of measureKeys){
    const h=html(fixture,7,filter('week',{measure}));
    assert.match(h,/前の１週間/);assert.match(h,/直近１週間/);
    assert.match(h,/2026\/12\/5〜<wbr>12\/11/);
    assert.match(h,/2026\/12\/12〜<wbr>12\/18/);
    assert.match(h,/くりさがりの変化/);
    assert.match(h,/＋20ポイント/);assert.match(h,/−20ポイント/);
    assert.match(h,/＋5問/);assert.match(h,/＋1日/);
    assert.match(h,/＋0\.71問/);
    assert.match(h,/たしざんの２期間を比較/);
    assert.match(h,/くりあがりの２期間を比較/);
    assert.equal((h.match(/class="compare-card /g)||[]).length,4);
    assert.equal((h.match(/class="compare-unit /g)||[]).length,3);
    assert.equal((h.match(/class="compare-bar prior"/g)||[]).length,7);
    assert.equal((h.match(/class="compare-bar current"/g)||[]).length,7);
    assert.match(h,new RegExp('data-go="measure-'+measure+'"[^>]+aria-pressed="true"'));
    assert.doesNotMatch(h,/NaN|Infinity|undefined/);
    for(const [,w] of h.matchAll(/width:([\d.]+)%/g))assert.ok(Number(w)>=0&&Number(w)<=100);
  }
});

test('custom comparisons use the whole range even when the daily view needs several pages',()=>{
  const first='2026-01-01',last='2026-12-01',f=custom(first,last);
  const v=preceding(f,today);
  assert.equal(lengthOf(v),lengthOf(f));
  const data=[day(v.from,unit(2,2)),day(v.to,unit(7,1)),day(first,unit(2,4)),day(last,unit(7,9))];
  const expected=comparePeriods(data,f,today);
  assert.deepEqual(expected.before.score,score(3));
  assert.deepEqual(expected.after.score,score(13));
  for(const window of [0,1,2,3]){
    const options={...f,window,weekly:true,day:first,series:'solo'};
    assert.deepEqual(comparePeriods(data,options,today),expected);
    assert.deepEqual(expected.after.score,periodStats(data,options,-1,today).score);
  }
  const extreme=custom('0001-01-01',today);
  assert.equal(preceding(extreme,today),undefined);
  assert.match(html([],6,extreme),/開始日を後に/);
});

test('old and current dates, practice, review and a pending first miss survive a read-only comparison',()=>{
  const p=newPlayer();
  const fixed=()=>.32;
  const complete=(m,stamp)=>{
    for(let i=0;i<5;i++){
      const e=m.current;
      if(i<2)hint(e);
      for(const c of String(answer(e.problem)))typeNumber(e,c);
      submit(p,m.id,i,false,stamp);
      advance(p,fixed);
    }
  };
  complete(startUnit(p,6,fixed),'2026-12-11');
  complete(startDrill(p,'unit',6,fixed),'2026-12-11');
  delete p.study.daily;
  complete(startUnit(p,7,fixed),'2026-12-12');
  const m=startUnit(p,6,fixed);
  typeNumber(m.current,'0');submit(p,m.id,0,false,today);
  const original=structuredClone(p),study=studyOf(p),d=comparePeriods(dailyOf(p,study),filter(),today);
  assert.deepEqual(d.all.before.score,score(10,10,6));
  assert.deepEqual(d.all.after.score,score(6,5,3));
  assert.deepEqual(d.units[6].after.score,score(1,0));
  assert.equal(d.before.legacy,true);assert.equal(d.after.legacy,false);
  assert.equal(difference(d.units[6],'correct'),-100);
  const h=dailyView(p,study,filter(),6,today);
  assert.match(h,/前の期間と比較/);
  assert.match(h,/更新前の記録/);assert.match(h,/−100ポイント/);
  assert.match(h,/くりあがりを５問復習/);
  assert.doesNotMatch(h,/id="day-cursor"/);
  const normal=dailyView(p,study,initialPeriod(),6,today);
  assert.match(normal,/id="day-cursor"/);assert.match(normal,/前の期間と比較/);
  assert.doesNotMatch(normal,/class="period-comparison"/);
  assert.deepEqual(parse(JSON.stringify(p)),original);
  assert.deepEqual(p,original);
  assert.equal(d.units.length,levels.length);
});
