import type {Result} from './math.js';
import type {Player,Report} from './session.js';
import {firstAnswer,studyOf,sumScores,type Metric,type Score,type Study} from './study.js';

// Keep snapshots of completed reviews even after detailed reports roll off.
// Only retain the aggregate and the topics actually answered in this set.
export type ReviewPoint={
  day:string;
  before:Score;
  units:{step:number;before:Score;added:Score}[];
};
export const trendLimit=365;
export const pageLength=5;

function subtract(s:Score,v:Score) {
  s.total-=v.total;s.correct-=v.correct;s.solo-=v.solo;
  return s.total>=s.correct&&s.correct>=s.solo&&s.solo>=0;
}
function attempts(results:Iterable<Result>) {
  const units=new Map<number,Score>();
  for(const r of results){
    const outcome=firstAnswer(r);
    if(!outcome)continue;
    const step=r.problem.step;
    const s=units.get(step)??{total:0,correct:0,solo:0};
    s.total++;
    if(outcome!=='wrong')s.correct++;
    if(outcome==='solo')s.solo++;
    units.set(step,s);
  }
  return units;
}

function* unfinished(p:Player):Iterable<Result> {
  for(const m of [...p.paused,p.active]){
    if(!m||m.results.length===5)continue;
    yield* m.results;
    const {problem,wrong,outcome}=m.current;
    if(!outcome&&wrong)yield {problem,wrong,outcome:'help'};
  }
}
export function pendingAnswers(p:Player,step=-1) {
  const units=attempts(unfinished(p));
  return step===-1?sumScores([...units.values()]).total:units.get(step)?.total??0;
}

// The ledger includes first answers right away. Strip unfinished work first,
// so "before" and "after" differ by precisely the scored answers in one set.
// Completion order (including multiple sets on the same day) is authoritative.
function snapshots(p:Player,study:Study,reports:Report[]) {
  const scores=study.scores.map(s=>({...s}));
  const points:ReviewPoint[]=[];
  for(const [step,s] of attempts(unfinished(p)))if(!subtract(scores[step],s))return points;
  for(const r of reports){
    const changes=attempts(r.results);
    for(const [step,s] of changes)if(!subtract(scores[step],s))return points;
    if(!r.drill||!changes.size)continue;
    const units=Array.from(changes,([step,added])=>({step,before:{...scores[step]},added}));
    points.push({day:r.day,before:sumScores(scores),units});
  }
  return points;
}

// Reading the family screen must never change saved progress. On the first
// completion after upgrade, import old reviews before truncating the reports.
export function historyOf(p:Player,study=studyOf(p)) {
  return study.trend??snapshots(p,study,p.reports);
}
export function recordReview(p:Player) {
  const study=p.study??=studyOf(p);
  if(!study.trend)study.trend=snapshots(p,study,p.reports);
  else if(p.reports[0]?.drill)study.trend.unshift(...snapshots(p,study,[p.reports[0]]));
  if(study.trend.length>trendLimit)study.trend.length=trendLimit;
}

export type Comparison={day:string;steps:number[];before:Score;after:Score;added:Score};
// A mixed review contributes once to the overall trend. A topic filter uses
// just its answers, not the whole set or its highest topic.
export function comparisons(history:ReviewPoint[],step=-1) {
  const out:Comparison[]=[];
  for(const point of history){
    const unit=point.units.find(u=>u.step===step);
    if(step!==-1&&!unit)continue;
    const before=unit?.before??point.before;
    const added=unit?.added??sumScores(point.units.map(u=>u.added));
    const steps=unit?[step]:point.units.map(u=>u.step);
    out.push({day:point.day,steps,before,added,after:sumScores([before,added])});
  }
  return out;
}

// Compute differences from the raw fractions rather than rounded labels.
export function change(c:Comparison,metric:Metric) {
  const {before,after}=c;
  if(!before.total)return;
  return (after[metric]*before.total-before[metric]*after.total)*100/(after.total*before.total);
}
export function changeLabel(points:number|undefined) {
  if(points===undefined)return '初回の記録';
  if(points===0)return '変化なし';
  const abs=Math.abs(points);
  if(abs<.05)return '0.1ポイント未満の'+(points>0?'上昇':'低下');
  return (points>0?'＋':'−')+(Math.round(abs*10)/10)+'ポイント';
}
