import {localDay} from './calendar.js';
import type {DayRecord} from './days.js';
import {levels,range} from './math.js';
import {sumScores,type Score,type Metric} from './study.js';

export type DateRange={from:string;to:string};
export type Span='week'|'month'|'quarter'|'custom';
export type Measure=Metric|'total'|'active'|'average';
export type Period=DateRange & {
  compare:boolean; measure:Measure;
  span:Span; series:Metric|'both'; day:string; window:number;weekly:boolean;
};
export const initialPeriod=():Period=>({
  span:'week',from:'',to:'',day:'',series:'both',window:0,weekly:false,compare:false,measure:'correct'
});
// Even a 92-day quarter fits one screen. When paging longer ranges,
// move by whole weeks so a seven-day group never breaks at a page boundary.
export const chartDays=92;
const stride=7*Math.floor(chartDays/7);

// The device decides which local day an answer belongs to. UTC arithmetic
// below operates only on day labels, so daylight-saving changes can't lose a day.
const ms=86400000;
const epoch=(day:string)=>Date.parse(day+'T00:00:00Z');
const iso=(time:number)=>new Date(time).toISOString().slice(0,10);
export const realDay=(day:string)=>typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&
  Number.isFinite(epoch(day))&&iso(epoch(day))===day;
export const shift=(day:string,by:number)=>iso(epoch(day)+by*ms);
export const lengthOf=({from,to}:DateRange)=>(epoch(to)-epoch(from))/ms+1;
export const weekday=(day:string)=>'日月火水木金土'[new Date(epoch(day)).getUTCDay()];
export function rangeError(from:string,to:string,today=localDay()) {
  if(!realDay(from)||!realDay(to))return '開始日と終了日を入力してください。';
  if(from>to)return '開始日は終了日と同じ日か、それより前にしてください。';
  if(to>today)return '終了日は今日までの日付を選んでください。';
  return '';
}

// Both monthly boundaries are anchored to the original end date. For
// March 31, clamping to February 28 must not shift January 31 to the 28th.
function afterMonthsBack(today:string,months:number) {
  const end=new Date(epoch(today));
  const day=end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth()+1-months,0);
  end.setUTCDate(Math.min(day,end.getUTCDate())+1);
  return iso(end.getTime());
}
function monthsIn(f:Period){return f.span==='quarter'?3:f.span==='month'?1:0;}
export function bounds(f:Period,today=localDay()):DateRange {
  if(f.span==='custom'&&!rangeError(f.from,f.to,today))return {from:f.from,to:f.to};
  const months=monthsIn(f);
  return {from:months?afterMonthsBack(today,months):shift(today,-6),to:today};
}

export function preceding(f:Period,today=localDay()):DateRange|undefined {
  const period=bounds(f,today),months=monthsIn(f);
  const from=months?afterMonthsBack(today,2*months):shift(period.from,-lengthOf(period));
  if(!realDay(from)||from<'0001-01-01')return;
  return {from,to:shift(period.from,-1)};
}

export type DayValue={day:string;score:Score;partial:boolean};
// Work back from the end so the newest seven days always form one group.
// Only the leftmost group can be short. Keep the original daily x positions.
export function rateGroups(rows:DayValue[],weekly:boolean) {
  const points=[];
  for(let end=rows.length-1;end>=0;){
    const start=weekly?Math.max(0,end-6):end;
    const days=rows.slice(start,end+1);
    points.push({start,end,day:days[0].day,last:rows[end].day,
      score:sumScores(days.map(d=>d.score)),partial:days.some(d=>d.partial)});
    end=start-1;
  }
  return points.reverse();
}
export type RateGroup=ReturnType<typeof rateGroups>[number];

export function dayScore(d:DayRecord|undefined,step:number):Score {
  if(step<0)return sumScores(d?.units??[]);
  const s=d?.units.find(u=>u.step===step);
  return s?{total:s.total,correct:s.correct,solo:s.solo}:{total:0,correct:0,solo:0};
}

// One aggregation for the daily graph and period comparisons. Multiple
// topics on the same date count as just one study day in the overall total.
export function periodSummary(days:DayRecord[],period:DateRange) {
  const scores:Score[]=levels.map(()=>({total:0,correct:0,solo:0}));
  const activeByUnit=levels.map(()=>0);
  let active=0,partial=false,legacy=false;
  for(const d of days){
    if(d.day<period.from||d.day>period.to)continue;
    if(d.legacy)legacy=true;
    if(d.partial)partial=true;
    if(d.units.some(u=>u.total))active++;
    for(const u of d.units){
      const row=scores[u.step];
      if(u.total)activeByUnit[u.step]++;
      row.total+=u.total;row.correct+=u.correct;row.solo+=u.solo;
    }
  }
  return {period,size:lengthOf(period),active,activeByUnit,scores,score:sumScores(scores),partial,legacy};
}
export type PeriodSummary=ReturnType<typeof periodSummary>;

export function unitSummary(d:PeriodSummary,step:number) {
  return {score:step<0?d.score:d.scores[step],active:step<0?d.active:d.activeByUnit[step],
    size:d.size,partial:d.partial};
}
export type UnitSummary=ReturnType<typeof unitSummary>;

// Keep a long custom range's full totals while drawing one window at a time.
export function periodStats(days:DayRecord[],f:Period,step=-1,today=localDay()) {
  const period=bounds(f,today),summary=periodSummary(days,period);
  const pages=1+Math.ceil(Math.max(0,summary.size-chartDays)/stride);
  const page=Math.min(Math.max(0,f.window),pages-1);
  const last=shift(period.to,-page*stride);
  const first=page===pages-1?period.from:shift(last,1-stride);
  const known=new Map(days.filter(d=>d.day>=first&&d.day<=last).map(d=>[d.day,d]));
  const rows=range(lengthOf({from:first,to:last})).map((_,i):DayValue=>{
    const day=shift(first,i),entry=known.get(day);
    return {day,score:dayScore(entry,step),partial:!!entry?.partial};
  });
  const selected=rows.findIndex(row=>row.day===f.day);
  const latest=rows.reduce((n,r,i)=>r.score.total?i:n,rows.length-1);
  return {...summary,...unitSummary(summary,step),rows,pages,page,index:selected<0?latest:selected};
}
export type PeriodStats=ReturnType<typeof periodStats>;
