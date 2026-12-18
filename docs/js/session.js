import { answer, choose, expression, levels, options, pick, warmup } from './math.js';
export function newPlayer() {
    return {
        version: 1, revision: 0, nextId: 1, days: [], stage: 0,
        settings: { limit: levels.length - 1, fixed: -1, sound: false, volume: 50, motion: 'system' },
        streak: levels.map(() => 0), visits: levels.map(() => 0),
        reviews: [], reports: [], queue: [], cards: [], ally: -1, hero: -1, used: 0, gear: 0
    };
}
export function localDay(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function nextSlot(player, today) {
    const index = player.days.indexOf(today);
    return (index >= 0 ? index : player.days.length) % 18;
}
export const level = (unit) => Math.floor(unit.used / 3);
export const cores = (unit) => ('days' in unit ? Math.min(unit.days.length, 6) : unit.power) - unit.used;
export const getCard = (p, id = p.ally) => p.cards.find(c => c.id === id);
export const trainee = (p, id) => id === -1 ? p : Number.isInteger(id) ? getCard(p, id) : undefined;
export const equipped = (p, id) => trainee(p, id)?.gear ?? 0;
export function wear(p, id, gear) {
    const unit = trainee(p, id);
    if (!unit || !Number.isInteger(gear) || gear < 0 || gear > level(unit))
        return false;
    unit.gear = gear;
    return true;
}
// The home star is independent of the support card earning trips and of Rex's gear.
// -1 always means Rex in his currently equipped form. Card zero is a real choice.
export function setHero(p, id) {
    if (!Number.isInteger(id) || (id !== -1 && !getCard(p, id)))
        return false;
    p.hero = id;
    return true;
}
export const focus = (p) => Math.min(p.settings.limit, p.settings.fixed < 0 ? p.stage : p.settings.fixed);
export const isClear = (run) => run.results.length === 5;
export const companionRank = (c) => c.trips >= 6 ? 2 : c.trips >= 3 ? 1 : 0;
export function nextReview(p) {
    const { fixed, limit } = p.settings;
    const target = focus(p);
    const eligible = p.reviews.filter(r => r.problem.step <= limit &&
        (fixed < 0 ? r.problem.step <= target : r.problem.step === target));
    const last = p.reports[0]?.results[0].problem;
    eligible.sort((a, b) => {
        if (last && eligible.length > 1) {
            const diff = Number(expression(a.problem) === expression(last)) - Number(expression(b.problem) === expression(last));
            if (diff)
                return diff;
        }
        if (a.priority !== b.priority)
            return a.priority === 'model' ? -1 : 1;
        return a.age - b.age;
    });
    return eligible[0]?.problem;
}
export function exercise(problem, random = Math.random) {
    return { problem, choices: options(problem, random), input: '', helped: false, wrong: 0, hint: false, move: 0 };
}
export function start(p, day = localDay(), random = Math.random) {
    if (p.active)
        return p.active;
    const step = focus(p);
    const intro = step === 5 && p.visits[step] === 0;
    const gentle = p.visits[step] > 0 && p.streak[step] === 0;
    const review = nextReview(p);
    const prep = review ?? (p.settings.fixed === -1 ? warmup(step, random) : undefined);
    const tasks = prep ? [prep] : [];
    if (!p.visits[0] && step === 0 && !prep) {
        tasks.push(...[[3, 1], [4, 2], [5, 4], [3, 2]].map(([a, b]) => ({ a, b, op: 'は', step: 0 })));
    }
    while (tasks.length < 4)
        tasks.push(choose(step, tasks, random, gentle, intro));
    p.active = { id: p.nextId++, slot: nextSlot(p, day), step, intro, gentle, tasks,
        results: [], current: exercise(tasks[0], random) };
    return p.active;
}
export function typeNumber(ex, digit) {
    if (ex.outcome || !/^[0-9]$/.test(digit))
        return;
    if (ex.choices.length && !ex.choices.includes(+digit))
        return;
    if (ex.input === '0' || ex.choices.length)
        ex.input = '';
    const max = ex.problem.step === 8 ? 3 : 2;
    if (ex.input.length < max)
        ex.input += digit;
}
export function hint(ex) {
    if (ex.outcome)
        return;
    ex.hint = true;
    ex.helped = true;
}
export function check(ex, showModel = false) {
    if (ex.outcome)
        return;
    if (showModel)
        return ex.outcome = 'model';
    if (ex.input === '')
        return;
    if (Number(ex.input) === answer(ex.problem))
        return ex.outcome = ex.helped ? 'help' : 'self';
    ex.input = '';
    ex.wrong++;
    hint(ex);
    if (ex.wrong >= 2)
        return ex.outcome = 'model';
}
function updateReviews(p, mission) {
    for (const { outcome, problem } of mission.results) {
        const key = expression(problem);
        p.reviews = p.reviews.filter(r => expression(r.problem) !== key);
        if (outcome !== 'self')
            p.reviews.push({ problem, priority: outcome, age: mission.id });
    }
    const step = mission.step;
    const lastFour = mission.results.slice(1);
    const passed = lastFour[3].outcome === 'self' && lastFour.filter(r => r.outcome === 'self').length >= 3;
    p.visits[step]++;
    p.streak[step] = passed ? Math.min(2, p.streak[step] + 1) : 0;
    if (p.streak[step] === 2 && step === p.stage && step < p.settings.limit && p.settings.fixed < 0)
        p.stage++;
}
export function memory(results) {
    return (results.find(r => r.outcome === 'model') ?? results.find(r => r.outcome === 'help') ?? results[4]).problem;
}
// Question 5, record and daily reward are applied to the same local save.
function closeMission(p, m, day) {
    const first = !p.days.includes(day);
    const ticket = first && p.days.length < 18, core = first && p.days.length < 6;
    m.slot = nextSlot(p, day);
    const report = { id: m.id, day, step: m.step, slot: m.slot, results: m.results, ally: p.ally, first, ticket, core };
    updateReviews(p, m);
    if (ticket)
        p.queue.push({ day, problem: memory(m.results) });
    if (first) {
        p.days.push(day);
        const ally = getCard(p);
        if (ally)
            ally.trips++;
        // A shared hero/support gets a single daily core. Training never spends Rex's cores.
        for (const id of new Set([p.hero, p.ally])) {
            const card = getCard(p, id);
            if (card && card.power < 6) {
                card.power++;
                (report.trained ??= []).push(id);
            }
        }
    }
    p.reports.unshift(report);
    p.reports.length = Math.min(p.reports.length, 30);
    return report;
}
export function submit(p, missionId, index, showModel = false, day = localDay()) {
    const m = p.active;
    if (!m || m.id !== missionId || m.results.length !== index || isClear(m))
        return;
    const outcome = check(m.current, showModel);
    if (!outcome)
        return;
    m.results.push({ problem: m.current.problem, outcome });
    if (isClear(m))
        return closeMission(p, m, day);
}
export function advance(p, random = Math.random) {
    const m = p.active;
    if (!m?.current.outcome)
        return;
    if (isClear(m)) {
        delete p.active;
        return;
    }
    if (m.results.length === 4) {
        const near = m.results.slice(1).find(r => r.outcome !== 'self')?.problem;
        m.tasks.push(choose(m.step, m.tasks, random, m.gentle, m.intro, near));
    }
    m.current = exercise(m.tasks[m.results.length], random);
}
export function draw(p, random = Math.random) {
    if (!p.queue.length || p.cards.length >= 18)
        return;
    const region = Math.floor(p.cards.length / 6) * 6;
    const open = [0, 1, 2, 3, 4, 5].map(i => i + region).filter(i => !getCard(p, i));
    const card = { id: pick(open, random), ...p.queue.shift(), trips: 0, checked: false, power: 0, used: 0, gear: 0 };
    p.cards.push(card);
    return card;
}
export function charge(p) {
    if (cores(p) === 0)
        return [];
    const old = level(p);
    p.used += cores(p);
    const unlocked = [1, 2].filter(n => n > old && n <= level(p));
    if (unlocked.length)
        p.gear = level(p);
    return unlocked;
}
export function reviewCard(card, exercise, showModel) {
    if (expression(card.problem) !== expression(exercise.problem))
        return;
    if (check(exercise, showModel) === 'self')
        card.checked = true;
}
export function stats(results) {
    return ['self', 'help', 'model'].map(value => results.filter(r => r.outcome === value).length);
}
