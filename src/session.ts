import {
  answer, choose, expression, levels, options, warmup,
  type Outcome, type Problem, type Random, type Result
} from './math.js';

import {goals, members, regionOf, regions, roster, weight} from './islands.js';

export type Settings = {
  limit: number; fixed: number;
  sound: boolean; volume: number; motion: 'system' | 'less' | 'full';
};
export type Exercise = {
  problem: Problem; choices: number[]; input: string;
  helped: boolean; wrong: number; hint: boolean; move: number; outcome?: Outcome;
};
export type Mission = {
  id: number; slot: number; step: number; intro: boolean; gentle: boolean;
  tasks: Problem[]; results: Result[]; current: Exercise; manual?: boolean;
};
export type Review = { problem: Problem; priority: 'help' | 'model'; age: number };
export type Report = {
  id: number; day: string; slot: number; step: number; results: Result[];
  ally: number; first: boolean; core: boolean; ticket: boolean; trained?: number[]; manual?: boolean;
};
export type Ticket = { day: string; problem: Problem };
export type Card = Ticket & {
  id: number; checked: boolean; trips: number;
  // The first six cores unlock gear. Every core fitted after that adds one star.
  power: number; used: number; gear: number;
};
export type Player = {
  version: 3; revision: number; nextId: number;
  power: number; repeats: number; paused: Mission[]; habitat?: number;
  settings: Settings; days: string[]; stage: number; streak: number[]; visits: number[];
  reviews: Review[]; reports: Report[]; active?: Mission;
  queue: Ticket[]; cards: Card[]; ally: number; hero: number; used: number; gear: number;
};

export function newPlayer(): Player {
  return {
    version:3, revision:0, nextId:1, days:[], stage:0, power:0, repeats:0, paused:[],
    settings:{limit:levels.length-1, fixed:-1, sound:false, volume:50, motion:'system'},
    streak:levels.map(()=>0), visits:levels.map(()=>0),
    reviews:[], reports:[], queue:[], cards:[], ally:-1, hero:-1, used:0, gear:0
  };
}

export function localDay(date = new Date()) {
  const pad = (n:number) => String(n).padStart(2,'0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}
export const clears=(p:Player)=>p.visits.reduce((a,b)=>a+b,0);
export const nextSlot=(p:Player)=>((p.reports[0]?.slot??-1)+1)%goals.length;
export const level=(unit:Player|Card)=>Math.min(2,Math.floor(unit.used/3));
export const stars=(unit:Player|Card)=>Math.max(0,unit.used-6);
export const cores=(unit:Player|Card)=>unit.power-unit.used;
export const getCard = (p: Player, id=p.ally) => p.cards.find(c=>c.id===id);
export const trainee=(p:Player,id:number) => id===-1?p:Number.isInteger(id)?getCard(p,id):undefined;
export const equipped=(p:Player,id:number) => trainee(p,id)?.gear??0;
export function wear(p:Player,id:number,gear:number) {
  const unit=trainee(p,id);
  if (!unit || !Number.isInteger(gear) || gear<0 || gear>level(unit)) return false;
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
export const focus = (p: Player) => Math.min(p.settings.limit,p.settings.fixed<0?p.stage:p.settings.fixed);
export const isClear = (run: Mission) => run.results.length===5;
export const companionRank = (c: Card) => c.trips>=6?2:c.trips>=3?1:0;

export function nextReview(p: Player, unit?:number): Problem | undefined {
  const {limit}=p.settings;
  const fixed=unit??p.settings.fixed;
  const target=unit??focus(p);
  const eligible=p.reviews.filter(r=>r.problem.step<=limit &&
    (fixed<0 ? r.problem.step<=target : r.problem.step===target));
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
  return {problem, choices:options(problem,random), input:'', helped:false, wrong:0, hint:false, move:0};
}
// A standard mission and each chosen topic have their own resume point.
// A switch parks even a partially entered answer. A completed round is already saved.
export const route=(m:Mission)=>m.manual?m.step:-1;
export function unfinished(p:Player,unit:number) {
  return [p.active,...p.paused].find(m=>m&&!isClear(m)&&route(m)===unit);
}
const passed=(r:Result[])=>r[4].outcome==='self' && r.slice(1).filter(x=>x.outcome==='self').length>=3;
const recent=(p:Player,step:number)=>p.reports.find(r=>r.step===step);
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
export function startUnit(p:Player,unit:number,random:Random=Math.random) {
  if (!Number.isInteger(unit)||unit<-1||unit>=levels.length) return;
  const saved=unfinished(p,unit);
  if (unit>p.settings.limit&&!saved) return;
  if (saved&&p.active===saved) return saved;
  if (p.active&&!isClear(p.active)) p.paused.push(p.active);
  if (saved) p.paused.splice(p.paused.indexOf(saved),1);
  const next=saved??prepare(p,unit,random);
  next.slot=nextSlot(p);
  p.active=next;
  return next;
}
export function start(p:Player,_day=localDay(),random:Random=Math.random) {
  return p.active??startUnit(p,-1,random)!;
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

function updateReviews(p: Player, mission: Mission) {
  for (const {outcome,problem} of mission.results) {
    const key = expression(problem);
    p.reviews=p.reviews.filter(r=>expression(r.problem)!==key);
    if (outcome!=='self') p.reviews.push({problem, priority:outcome, age:mission.id});
  }
  const step=mission.step;
  p.visits[step]++;
  // A focused practice set updates review history, not the auto-advance streak.
  if (mission.manual) return;
  p.streak[step]=passed(mission.results)?Math.min(2,p.streak[step]+1):0;
  if (p.streak[step]===2 && step===p.stage && step<p.settings.limit && p.settings.fixed<0) p.stage++;
}
export function memory(results: Result[]): Problem {
  return (results.find(r=>r.outcome==='model') ?? results.find(r=>r.outcome==='help') ?? results[4]).problem;
}

// Submit guards the round id, answer index and outcome. Commit all rewards with Q5.
function closeMission(p: Player, m: Mission, day: string): Report {
  const first=!p.days.includes(day);
  const report:Report={id:m.id,day,step:m.step,slot:m.slot,results:m.results,ally:p.ally,
    first,ticket:true,core:true,...(m.manual?{manual:true}:{})};
  updateReviews(p,m);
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
  p.reports.length=Math.min(p.reports.length,30);
  return report;
}

export function submit(p: Player, missionId: number, index: number, showModel=false, day=localDay()) {
  const m=p.active;
  if (!m || m.id!==missionId || m.results.length!==index || isClear(m)) return;
  const outcome=check(m.current,showModel);
  if (!outcome) return;
  m.results.push({problem:m.current.problem,outcome});
  if (isClear(m)) return closeMission(p,m,day);
}

export function advance(p: Player, random: Random = Math.random) {
  const m=p.active;
  if (!m?.current.outcome) return;
  if (isClear(m)) {
    delete p.active;
    return;
  }
  if (m.results.length===4) {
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
