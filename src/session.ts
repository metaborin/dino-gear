import {
  answer, choose, expression, levels, options, pool, shuffle, warmup,
  type Outcome, type Problem, type Random, type Result
} from './math.js';

import {localDay,schoolLimit} from './calendar.js';
import {mixPlan,mixQuestions,mixReview} from './adaptive.js';
import {drillQuestions,recordAttempt,sameProblem,type Drill,type Study} from './study.js';
import {recordReview} from './trends.js';
import {saveWeek,weeklyReview,updateWeek,type ReviewWeek} from './week.js';
import type {PlanLog} from './planLog.js';
export {localDay} from './calendar.js';
import {goals, members, regionOf, regions, roster, weight} from './islands.js';

export type Settings = {
  limit: number; fixed: number; sequence?: boolean;
  sound: boolean; volume: number; motion: 'system' | 'less' | 'full';
};
export type Exercise = {
  problem: Problem; choices: number[]; input: string;
  helped: boolean; wrong: number; hint: boolean; move: number; outcome?: Outcome;
};
export type Mission = {
  id: number; slot: number; step: number; intro: boolean; gentle: boolean;
  tasks: Problem[]; results: Result[]; current: Exercise; manual?: boolean; mixDay?: string; drill?: Drill;
};
export type Review = { problem: Problem; priority: 'help' | 'model'; age: number; wrong?: number };
export type Report = {
  id: number; day: string; slot: number; step: number; results: Result[];
  ally: number; first: boolean; core: boolean; ticket: boolean; trained?: number[]; manual?: boolean; mixDay?: string; drill?: Drill;
};
export type Ticket = { day: string; problem: Problem };
export type Card = Ticket & {
  id: number; checked: boolean; trips: number;
  // The first six cores unlock gear. Every core fitted after that adds one star.
  power: number; used: number; gear: number;
};
export type Player = {
  version: 3; revision: number; nextId: number; mixClears?: number; drillClears?: number; study?: Study;
  power: number; repeats: number; paused: Mission[]; habitat?: number;
  settings: Settings; days: string[]; stage: number; streak: number[]; visits: number[];
  reviews: Review[]; reports: Report[]; active?: Mission; reviewWeek?: ReviewWeek; planLog?: PlanLog;
  queue: Ticket[]; cards: Card[]; ally: number; hero: number; used: number; gear: number;
};

export const defaultSound=true;

export function newPlayer(): Player {
  return {
    version:3, revision:0, nextId:1, days:[], stage:0, power:0, repeats:0, paused:[],
    settings:{limit:levels.length-1, fixed:-1, sound:defaultSound, volume:50, motion:'system'},
    streak:levels.map(()=>0), visits:levels.map(()=>0),
    reviews:[], reports:[], queue:[], cards:[], ally:-1, hero:-1, used:0, gear:0
  };
}

export const clears=(p:Player)=>(p.mixClears??0)+(p.drillClears??0)+p.visits.reduce((a,b)=>a+b,0);
export const nextSlot=(p:Player)=>((p.reports[0]?.slot??-1)+1)%goals.length;
export const level=(unit:Player|Card)=>Math.min(2,Math.floor(unit.used/3));
export const stars=(unit:Player|Card)=>Math.max(0,unit.used-6);
export const cores=(unit:Player|Card)=>unit.power-unit.used;
export const getCard = (p: Player, id=p.ally) => p.cards.find(c=>c.id===id);
export const trainee=(p:Player,id:number) => id===-1?p:Number.isInteger(id)?getCard(p,id):undefined;
export const equipped=(p:Player,id:number) => trainee(p,id)?.gear??0;
// Only cores already spent on this dinosaur unlock its evolved forms.
// The family sound sampler also offers the base form of uncollected friends.
export function canShowForm(p:Player,id:number,tier:number) {
  if(!Number.isInteger(id)||id < -1||id>=roster.length||!Number.isInteger(tier)||tier<0)return false;
  const unit=trainee(p,id);
  return tier===0||(!!unit&&tier<=level(unit));
}
export function wear(p:Player,id:number,gear:number) {
  const unit=trainee(p,id);
  if (!unit||!canShowForm(p,id,gear))return false;
  unit.gear=gear;
  return true;
}
// The home star is independent of the support card earning trips and of Rex's gear.
// -1 always means Rex in his currently equipped form. Card zero is a real choice.
export function setHero(p: Player, id: number) {
  if (!Number.isInteger(id) || (id!==-1 && !getCard(p,id))) return false;
  p.hero=id;
  return true;
}
export const byDate=(p:Player)=>p.settings.fixed<0&&!p.settings.sequence;
export const focus=(p:Player,day=localDay())=>byDate(p)?schoolLimit(day,p.settings.limit):
  Math.min(p.settings.limit,p.settings.fixed<0?p.stage:p.settings.fixed);
export const continuation=(p:Player)=>p.active??p.paused.at(-1);
export const isClear = (run: Mission) => run.results.length===5;
export const companionRank = (c: Card) => c.trips>=6?2:c.trips>=3?1:0;

export function nextReview(p:Player,unit?:number) {
  if(unit===undefined&&byDate(p))return mixReview(p.reviews,focus(p))?.problem;
  return reviewInRange(p,unit??focus(p),(unit??p.settings.fixed)>=0);
}
function reviewInRange(p:Player,target:number,exact:boolean) {
  const eligible=p.reviews.filter(r=>r.problem.step<=p.settings.limit &&
    (exact?r.problem.step===target:r.problem.step<=target));
  const last=p.reports[0]?.results[0].problem;
  eligible.sort((a,b) => {
    if (last && eligible.length>1) {
      const diff = Number(expression(a.problem)===expression(last))-Number(expression(b.problem)===expression(last));
      if (diff) return diff;
    }
    if (a.priority!==b.priority) return a.priority==='model'?-1:1;
    return a.age-b.age;
  });
  return eligible[0]?.problem;
}

export function exercise(problem: Problem, random: Random = Math.random): Exercise {
  return {problem:{...problem}, choices:options(problem,random), input:'', helped:false, wrong:0, hint:false, move:0};
}
// A standard mission and each chosen topic have their own resume point.
// A switch parks even a partially entered answer. A completed round is already saved.
export const route=(m:Mission)=>m.mixDay||m.drill?-2-m.id:m.manual?m.step:-1;
export function unfinished(p:Player,unit:number) {
  return [p.active,...p.paused].find(m=>m&&!isClear(m)&&route(m)===unit);
}
const passed=(r:Result[])=>r[4].outcome==='self' && r.slice(1).filter(x=>x.outcome==='self').length>=3;
const recent=(p:Player,step:number)=>p.reports.find(r=>!r.mixDay&&!r.drill&&r.step===step);
function prepare(p:Player,unit:number,random:Random):Mission {
  const manual=unit>=0, step=manual?unit:focus(p);
  const intro=step===5 && !p.visits[step];
  const last=recent(p,step);
  const gentle=manual?!!last&&!passed(last.results):p.visits[step]>0&&p.streak[step]===0;
  const review=nextReview(p,manual?step:undefined);
  const prep=review ?? (!manual&&p.settings.fixed===-1 ? warmup(step,random) : undefined);
  const tasks:Problem[]=prep?[prep]:[];
  if (!p.visits[0] && step===0 && !prep) {
    tasks.push(...[[3,1],[4,2],[5,4],[3,2]].map(([a,b]): Problem=>({a,b,op:'は',step:0})));
  }
  while (tasks.length<4) tasks.push(choose(step,tasks,random,gentle,intro,undefined,last?.results));
  return {id:p.nextId++,slot:nextSlot(p),step,intro,gentle,tasks,results:[],
    current:exercise(tasks[0],random),...(manual?{manual:true}:{})};
}
function activate(p:Player,next:Mission) {
  if (p.active===next) return next;
  const at=p.paused.indexOf(next);
  if (at>=0) p.paused.splice(at,1);
  if (p.active&&!isClear(p.active)) p.paused.push(p.active);
  next.slot=nextSlot(p);
  p.active=next;
  return next;
}
export function resume(p:Player,id:number) {
  const saved=p.active?.id===id?p.active:p.paused.find(m=>m.id===id);
  return saved?activate(p,saved):undefined;
}

// A request for おまかせ always starts a fresh set, even when the paused
// set was itself a mix. Freeze all five problems across midnight and reloads.
export function startMix(p:Player,day=localDay(),random:Random=Math.random) {
  const plan=mixPlan(p,day);
  const step=plan.limit;
  const previous=p.reports.find(r=>r.mixDay);
  const gentle=!!previous&&!passed(previous.results);
  // When switching away from a paused set, offer different equations even
  // if it was only just started. Deliberate review still has priority.
  const pending=continuation(p);
  const recent=pending?.tasks.map(problem=>({problem}))??p.reports[0]?.results??[];
  const tasks=mixQuestions(plan,random,recent,gentle);
  return activate(p,{id:p.nextId++,slot:nextSlot(p),step,intro:false,gentle,mixDay:day,
    tasks,results:[],current:exercise(tasks[0],random)});
}
// A drill is its own resumable mission. It never consumes a paused normal
// set, or creates an artificial pass on the sequential learning path.
export function startDrill(p:Player,kind:Drill,unit=-1,random:Random=Math.random,index?:number) {
  const tasks=drillQuestions(p,kind,unit,random,index);
  if(!tasks)return;
  const step=kind==='unit'?unit:Math.max(...tasks.map(q=>q.step));
  return activate(p,{id:p.nextId++,slot:nextSlot(p),step,intro:false,gentle:false,
    drill:kind,tasks,results:[],current:exercise(tasks[0],random)});
}

// The home and family shortcuts open the same unit. Reuse any unfinished
// review of that unit, including an existing answer or hint.
export function startToday(p:Player,day=localDay(),random:Random=Math.random){
  const week=weeklyReview(p,day);
  saveWeek(p,week);
  if(week.pending)return activate(p,week.pending);
  if(!week.first)return startDrill(p,'unit',week.today,random);
  // A new player has no evidence to rank yet. The starter is the simplest
  // five-question unit and does not mark a topic as weak or advance a stage.
  const tasks=shuffle([...pool(0)],random).slice(0,5).map(q=>({...q}));
  return activate(p,{id:p.nextId++,slot:nextSlot(p),step:0,intro:false,gentle:true,
    drill:'unit',tasks,results:[],current:exercise(tasks[0],random)});
}

export function startUnit(p:Player,unit:number,random:Random=Math.random,day=localDay()) {
  if (!Number.isInteger(unit)||unit<-1||unit>=levels.length) return;
  const saved=unfinished(p,unit);
  if (saved) return activate(p,saved);
  if (unit>p.settings.limit) return;
  if (unit===-1&&byDate(p)) return startMix(p,day,random);
  return activate(p,prepare(p,unit,random));
}
export function start(p:Player,day=localDay(),random:Random=Math.random) {
  const saved=continuation(p);
  return saved?activate(p,saved):startUnit(p,-1,random,day)!;
}
export function repeatSet(p:Player,day=localDay(),random:Random=Math.random) {
  const last=p.reports[0];
  if (p.active)return p.active;
  if (last?.drill)return startDrill(p,last.drill,last.step,random);
  if (last?.mixDay) return startMix(p,day,random);
  const unit=last?.manual&&last.step<=p.settings.limit?last.step:-1;
  return startUnit(p,unit,random,day)!;
}

export function typeNumber(ex: Exercise, digit: string) {
  if (ex.outcome || !/^[0-9]$/.test(digit)) return;
  if (ex.choices.length && !ex.choices.includes(+digit)) return;
  if (ex.input==='0'||ex.choices.length) ex.input='';
  const max = ex.problem.step===8?3:2;
  if (ex.input.length<max) ex.input+=digit;
}
export function hint(ex: Exercise) {
  if (ex.outcome) return;
  ex.hint=true; ex.helped=true;
}
export function check(ex: Exercise, showModel=false): Outcome | undefined {
  if (ex.outcome) return;
  if (showModel) return ex.outcome='model';
  if (ex.input==='') return;
  if (Number(ex.input)===answer(ex.problem)) return ex.outcome=ex.helped?'help':'self';
  ex.input='';
  ex.wrong++;
  hint(ex);
  if (ex.wrong>=2) return ex.outcome='model';
}

// Register an actual miss immediately, even if the child pauses before
// finishing this set. Only an independent success retires the exact problem.
function remember(p:Player,id:number,result:Result) {
  const {problem,outcome}=result;
  // A different set may have cleared this miss while the first attempt
  // was paused on its hint. Finishing that old retry must not reopen it.
  if(result.wrong&&p.study?.mistakes.some(m=>m.solved&&sameProblem(m.problem,problem)))return;
  const index=p.reviews.findIndex(r=>sameProblem(r.problem,problem));
  const prior=index<0?undefined:p.reviews.splice(index,1)[0];
  if(outcome==='self')return;
  const wrong=Math.max(result.wrong??0,prior?.wrong??0);
  p.reviews.push({problem,priority:outcome,age:id,...(wrong?{wrong}:{})});
}
function updateProgress(p: Player, mission: Mission) {
  // Partial sets from the old app queued their reviews only at completion.
  for(const result of mission.results)if(result.wrong===undefined)remember(p,mission.id,result);
  if(mission.drill) {
    p.drillClears=(p.drillClears??0)+1;
    return;
  }
  if (mission.mixDay) {
    // One mixed set is not a completed exercise in its highest available unit.
    p.mixClears=(p.mixClears??0)+1;
    return;
  }
  const step=mission.step;
  p.visits[step]++;
  // A focused practice set updates review history, not the auto-advance streak.
  if (mission.manual) return;
  p.streak[step]=passed(mission.results)?Math.min(2,p.streak[step]+1):0;
  if (p.streak[step]===2 && step===p.stage && step<p.settings.limit && p.settings.fixed<0 && p.settings.sequence) p.stage++;
}
export function memory(results: Result[]): Problem {
  return (results.find(r=>r.outcome==='model') ?? results.find(r=>r.outcome==='help') ?? results[4]).problem;
}

// Submit guards the round id, answer index and outcome. Commit all rewards with Q5.
function closeMission(p: Player, m: Mission, day: string): Report {
  const first=!p.days.includes(day);
  const report:Report={id:m.id,day,step:m.step,slot:m.slot,results:m.results,ally:p.ally,
    first,ticket:true,core:true,...(m.manual?{manual:true}:{}),...(m.mixDay?{mixDay:m.mixDay}:{}),...(m.drill?{drill:m.drill}:{})};
  updateProgress(p,m);
  if (first) p.days.push(day);
  p.queue.push({day,problem:memory(m.results)});
  p.power++;
  const ally=getCard(p);
  if (ally) ally.trips++;
  for (const id of new Set([p.hero,p.ally])) {
    const card=getCard(p,id);
    if (card) {
      card.power++;
      (report.trained??=[]).push(id);
    }
  }
  p.reports.unshift(report);
  recordReview(p);
  p.reports.length=Math.min(p.reports.length,30);
  updateWeek(p,m,day);
  return report;
}

export function submit(p: Player, missionId: number, index: number, showModel=false, day=localDay()) {
  const m=p.active;
  if (!m || m.id!==missionId || m.results.length!==index || isClear(m)) return;
  recordAttempt(p,m.current,day,showModel);
  const before=m.current.wrong;
  const outcome=check(m.current,showModel);
  const {problem,wrong}=m.current;
  if (!outcome) {
    if(wrong>before)remember(p,m.id,{problem,outcome:'help',wrong});
    return;
  }
  const result={problem,outcome,wrong};
  remember(p,m.id,result);
  m.results.push(result);
  if (isClear(m)) return closeMission(p,m,day);
}

export function advance(p: Player, random: Random = Math.random) {
  const m=p.active;
  if (!m?.current.outcome) return;
  if (isClear(m)) {
    delete p.active;
    return;
  }
  if (m.results.length===4 && !m.mixDay && !m.drill) {
    const near=m.results.slice(1).find(r=>r.outcome!=='self')?.problem;
    m.tasks.push(choose(m.step,m.tasks,random,m.gentle,m.intro,near,recent(p,m.step)?.results));
  }
  m.current=exercise(m.tasks[m.results.length],random);
}

export const duplicateCores=2;
export const guarantee=(p:Player)=>p.cards.length<roster.length&&p.repeats>=2;
export const remaining=(p:Player,region:number)=>members(region).filter(id=>!getCard(p,id));
const validRegion=(region:number)=>Number.isInteger(region)&&region>=0&&region<regions.length;
export function nextRegion(p:Player,preferred=p.habitat??-1) {
  // Keep the chosen habitat for reunions, unless the next ticket promises a new friend.
  if(validRegion(preferred)&&(!guarantee(p)||remaining(p,preferred).length))return preferred;
  const last=regionOf(p.cards.at(-1)?.id??0);
  if(remaining(p,last).length||p.cards.length===roster.length)return last;
  return regions.findIndex((_,i)=>remaining(p,i).length>0);
}
export function chooseRegion(p:Player,region:number) {
  if (!validRegion(region)||nextRegion(p,region)!==region) return false;
  p.habitat=region;
  return true;
}
export function drawPool(p:Player,region:number) {
  if(!validRegion(region))return [];
  return guarantee(p)?remaining(p,region):members(region);
}
export function draw(p:Player,random:Random=Math.random,region=nextRegion(p)) {
  if (!p.queue.length) return;
  const pool=drawPool(p,region);
  if (!pool.length) return; // Never spend a ticket on an invalid or ineligible region.
  const total=pool.reduce((n,id)=>n+weight(id),0);
  const spin=random();
  if(!Number.isFinite(spin)||spin<0||spin>=1)return;
  let boundary=0;
  const id=pool.find(i=>spin<(boundary+=weight(i))/total)!;
  const ticket=p.queue.shift()!;
  if(p.habitat!==undefined)p.habitat=region;
  const friend=getCard(p,id);
  if (friend) {
    friend.power+=duplicateCores;
    p.repeats=p.cards.length===roster.length?0:p.repeats+1;
    return friend;
  }
  p.repeats=0;
  const card:Card={id,...ticket,trips:0,checked:false,power:0,used:0,gear:0};
  p.cards.push(card);
  return card;
}
export function charge(p: Player|Card) {
  if (cores(p)===0) return [];
  const old=level(p);
  p.used=p.power;
  const unlocked=[1,2].filter(n=>n>old && n<=level(p));
  if (unlocked.length) p.gear=level(p);
  return unlocked;
}
export function reviewCard(card: Card, exercise: Exercise, showModel: boolean) {
  if (expression(card.problem)!==expression(exercise.problem)) return;
  if (check(exercise,showModel)==='self') card.checked=true;
}
export function stats(results: Result[]) {
  return (['self','help','model'] as const).map(value=>results.filter(r=>r.outcome===value).length);
}
