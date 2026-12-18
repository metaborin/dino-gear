import type {Result} from './math.js';
import type {Player} from './session.js';
import type {Score,Study} from './study.js';

// Only store counts for topics actually answered on that local day.
export type UnitScore=Score & {step:number};
export type DayRecord={day:string;units:UnitScore[];legacy?:boolean;partial?:boolean};

// The first submitted answer determines both rates. With no submitted
// answer or unknown legacy assistance there is no denominator.
export function firstAnswer(r:Result) {
  if(r.wrong)return 'wrong';
  if(r.outcome==='self')return 'solo';
  if(r.outcome==='help'&&r.wrong===0)return 'help';
}
export function attempts(results:Iterable<Result>) {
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

function merge(entry:DayRecord,step:number,s:Score) {
  const unit=entry.units.find(u=>u.step===step);
  if(unit){
    unit.total+=s.total;
    unit.correct+=s.correct;
    unit.solo+=s.solo;
  }else entry.units.push({step,total:s.total,correct:s.correct,solo:s.solo});
}

export function recordDay(days:DayRecord[],day:string,step:number,correct:boolean,solo:boolean) {
  let entry=days.find(d=>d.day===day);
  if(!entry){entry={day,units:[]};days.unshift(entry);}
  merge(entry,step,{total:1,correct:Number(correct),solo:Number(solo)});
}

// The previous app retained the last 30 completed sets and a longer series
// of review-only snapshots. Match the two as a multiset so that even
// identical reviews on the same date are counted exactly once.
function signature(day:string,units:Map<number,Score>) {
  return day+' '+[...units].map(([i,v])=>[i,v.total,v.correct,v.solo].join('/')).sort().join(',');
}
export function dailyOf(p:Player,study:Study):DayRecord[] {
  if(study.daily)return study.daily;
  const archive=new Map<string,DayRecord>();
  const included=new Map<string,number>();
  function entry(day:string){
    let d=archive.get(day);
    if(!d){d={day,units:[],legacy:true};archive.set(day,d);}
    return d;
  }
  const completeDays=new Set<string>();
  for(const r of p.reports){
    const d=entry(r.day);
    completeDays.add(r.day);
    const units=attempts(r.results);
    for(const [step,s] of units)merge(d,step,s);
    if(r.results.some(v=>v.outcome!=='self'&&v.wrong===undefined))d.partial=true;
    if(r.drill&&units.size){
      const key=signature(r.day,units);
      included.set(key,(included.get(key)??0)+1);
    }
  }
  for(const review of study.trend??[]){
    const units=new Map(review.units.map(u=>[u.step,u.added]));
    const key=signature(review.day,units),count=included.get(key)??0;
    if(count){included.set(key,count-1);continue;}
    const d=entry(review.day);
    d.partial=true;
    for(const [step,s] of units)merge(d,step,s);
  }
  // A completion date without detailed answers is different from a day off.
  for(const day of p.days)if(!completeDays.has(day))entry(day).partial=true;
  const oldest=p.reports.at(-1);
  const finished=p.visits.reduce((n,v)=>n+v,0)+(p.mixClears??0)+(p.drillClears??0);
  if(oldest&&finished>p.reports.length)entry(oldest.day).partial=true;
  return [...archive.values()].sort((a,b)=>b.day.localeCompare(a.day));
}
