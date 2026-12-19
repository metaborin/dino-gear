import { answer, expression, levels, validProblem } from './math.js';
import { clears, defaultSound, isClear, newPlayer, level, route } from './session.js';
import { goals, regionOf, regions, roster } from './islands.js';
import { guide } from './hints.js';
import { localDay, schoolLimit } from './calendar.js';
import { sameProblem, validScope } from './study.js';
import { trendLimit } from './trends.js';
import { realDay } from './period.js';
import { validPlanLog, weekSize } from './planLog.js';
export const key = 'dino-gear.rescue.v1';
export const slots = [1, 2, 3];
export const slotKey = (slot) => key + '.slot.' + slot;
const emptySlot = 'dino-gear.empty-slot.v1'; // Tombstone: an explicitly reset first slot must not reimport legacy data.
const int = (n, max = Number.MAX_SAFE_INTEGER, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max;
const day = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const bool = (v) => typeof v === 'boolean';
const validStep = (n) => int(n, levels.length - 1);
const grade = (v) => v === 'self' || v === 'help' || v === 'model';
const result = (r) => grade(r.outcome) && validProblem(r.problem) &&
    (r.wrong === undefined || int(r.wrong, r.outcome === 'self' ? 0 : r.outcome === 'help' ? 1 : 2));
function validExercise(x) {
    return validProblem(x.problem) && bool(x.hint) && bool(x.helped) && int(x.wrong, 2) &&
        int(x.move, guide(x.problem).end) && (!x.outcome || grade(x.outcome)) &&
        typeof x.input === 'string' && /^\d{0,3}$/.test(x.input) &&
        Array.isArray(x.choices) && x.choices.every(n => int(n, 9, 1)) &&
        (x.problem.op === 'は' ? x.choices.length === 3 && x.choices.includes(answer(x.problem)) : !x.choices.length);
}
function validMix(date, cap, manual, problems) {
    return day(date) && localDay(new Date(date + 'T12:00:00')) === date && !manual && cap <= schoolLimit(date) &&
        problems.length === 5 && problems.every(q => q.step <= cap) && new Set(problems.map(expression)).size === 5;
}
const validScore = (s) => !!s && int(s.total) && int(s.correct, s.total) && int(s.solo, s.correct);
function validTrend(points) {
    if (!Array.isArray(points) || points.length > trendLimit)
        return false;
    for (const p of points) {
        if (!p || !day(p.day) || !validScore(p.before) || !Array.isArray(p.units) ||
            !p.units.length || p.units.length > 5)
            return false;
        let count = 0;
        const steps = new Set();
        for (const u of p.units) {
            if (!u || !validStep(u.step) || steps.has(u.step) || !validScore(u.before) || !validScore(u.added) ||
                u.before.total > p.before.total || !u.added.total || u.added.total > 5)
                return false;
            count += u.added.total;
            steps.add(u.step);
        }
        if (count > 5)
            return false;
    }
    return true;
}
function validDays({ scores, daily }) {
    if (!Array.isArray(daily))
        return false;
    const remaining = scores.map(s => ({ ...s })), seen = new Set();
    for (const d of daily) {
        if (!d || !realDay(d.day) || seen.has(d.day) || !Array.isArray(d.units) || d.units.length > levels.length ||
            (d.legacy !== undefined && !bool(d.legacy)) || (d.partial !== undefined && !bool(d.partial)))
            return false;
        seen.add(d.day);
        const topics = new Set();
        for (const u of d.units) {
            if (!u || !validStep(u.step) || topics.has(u.step) || !validScore(u) || !u.total)
                return false;
            topics.add(u.step);
            const left = remaining[u.step];
            left.total -= u.total;
            left.correct -= u.correct;
            left.solo -= u.solo;
            if (!validScore(left))
                return false;
        }
    }
    return true;
}
function validStudy(study) {
    if (!Array.isArray(study.scores) || study.scores.length !== levels.length ||
        !study.scores.every(validScore) ||
        !Array.isArray(study.mistakes))
        return false;
    const seen = new Set(), remaining = study.scores.map(s => s.total - s.correct);
    for (const m of study.mistakes) {
        if (!validProblem(m.problem) || !bool(m.solved) || !int(m.count, remaining[m.problem.step], 1) ||
            (m.day !== undefined && !day(m.day)) ||
            (m.guess !== undefined && (!int(m.guess, 999) || m.guess === answer(m.problem))))
            return false;
        const key = m.problem.step + ' ' + expression(m.problem);
        if (seen.has(key))
            return false;
        seen.add(key);
        remaining[m.problem.step] -= m.count;
    }
    return remaining.every(n => n === 0);
}
function validDrill(m, questions) {
    if (m.drill === undefined)
        return true;
    if (m.manual || m.mixDay !== undefined || questions.length !== 5 || new Set(questions.map(expression)).size !== 5)
        return false;
    if (m.drill === 'unit')
        return questions.every(q => q.step === m.step);
    if (m.drill !== 'mistakes') {
        if (!validScope(m.drill))
            return false;
        if (m.drill.step !== -1)
            return m.drill.step === m.step && questions.every(q => q.step === m.step);
    }
    return Math.max(...questions.map(q => q.step)) === m.step;
}
function validRun(m) {
    if (!int(m.id) || !validStep(m.step) || !int(m.slot, goals.length - 1) || !validExercise(m.current) ||
        !int(m.results.length, 5) || !m.results.every(result) || !int(m.tasks.length, 5, 4) ||
        !m.tasks.every(validProblem) || !bool(m.gentle) || !bool(m.intro) ||
        (m.manual !== undefined && !bool(m.manual)))
        return false;
    if (m.mixDay !== undefined && !validMix(m.mixDay, m.step, m.manual, m.tasks))
        return false;
    if (!validDrill(m, m.tasks))
        return false;
    const idx = m.results.length - Number(!!m.current.outcome);
    return idx >= 0 && idx < m.tasks.length && sameProblem(m.tasks[idx], m.current.problem) &&
        m.tasks.length === (m.mixDay || m.drill || idx === 4 ? 5 : 4) && m.results.every((r, i) => sameProblem(m.tasks[i], r.problem)) &&
        (!m.manual || m.tasks.every(q => q.step === m.step));
}
export function parse(raw) {
    try {
        const data = JSON.parse(raw);
        const legacy = data.version === 1;
        const ordered = legacy || data.version === 2;
        const maxId = ordered ? 17 : roster.length - 1;
        const p = data;
        if ((!ordered && p.version !== 3) || !int(p.revision) || !int(p.nextId) || !validStep(p.stage))
            return;
        const v = p.settings;
        if (v.sound === undefined)
            v.sound = defaultSound;
        if (p.mixClears !== undefined && !int(p.mixClears))
            return;
        if (p.drillClears !== undefined && !int(p.drillClears))
            return;
        if (p.study !== undefined && !validStudy(p.study))
            return;
        // A damaged optional chart can be rebuilt from retained reports without
        // losing the ledger, rewards, or paused work.
        if (p.study?.trend !== undefined && !validTrend(p.study.trend))
            delete p.study.trend;
        if (p.study?.daily !== undefined && !validDays(p.study))
            delete p.study.daily;
        if (v.sequence !== undefined && (!bool(v.sequence) || v.sequence && v.fixed !== -1))
            return;
        if (!validStep(v.limit) || !int(v.fixed, v.limit, -1) || !bool(v.sound) || !int(v.volume, 100)
            || !['system', 'full', 'less'].includes(v.motion))
            return;
        if (!Array.isArray(p.days) || !p.days.every(day) || new Set(p.days).size !== p.days.length)
            return;
        // The optional forecast can be recomputed independently of the history.
        const week = p.reviewWeek;
        if (week !== undefined && (!week || !realDay(week.day) || !Array.isArray(week.steps) ||
            week.steps.length !== weekSize || !week.steps.every(validStep) || !Array.isArray(week.visits) ||
            week.visits.length !== weekSize || !week.visits.every(n => int(n, weekSize - 1)) ||
            (week.done !== undefined && (week.done !== true || !p.days.includes(week.day)))))
            delete p.reviewWeek;
        if (![p.streak, p.visits].every(arr => arr.length === levels.length && arr.every(n => int(n))))
            return;
        // V1 saved a single reward per day and inferred Rex's balance from that date list.
        // Migrate the earned amounts exactly once. Old extra sets stay in the history.
        if (legacy) {
            if (p.cards.length + p.queue.length !== Math.min(p.days.length, 18))
                return;
            p.power = Math.min(6, p.days.length);
            p.repeats = 0;
            p.paused = [];
        }
        if (!int(p.power) || !int(p.used, p.power) || !int(p.gear, level(p)) || !int(p.repeats, 2))
            return;
        if (!Array.isArray(p.queue) || !Array.isArray(p.cards) || p.cards.length > maxId + 1 ||
            p.cards.length + p.queue.length > clears(p))
            return;
        if (!p.cards.every((card, i) => int(card.id, maxId) && (!ordered || regionOf(i) === regionOf(card.id))
            && int(card.trips) && bool(card.checked)))
            return;
        const ids = new Set(p.cards.map(c => c.id));
        if (ids.size !== p.cards.length || (p.ally !== -1 && !ids.has(p.ally)))
            return;
        // Older cards already earned a day for each support trip. Those days
        // can now be spent once, even when the companion was acquired long ago.
        for (const card of p.cards) {
            const earned = Math.min(6, card.trips);
            if (!int(card.power, legacy ? 6 : Number.MAX_SAFE_INTEGER, earned))
                card.power = earned;
            if (!int(card.used, card.power))
                card.used = 0;
            if (!int(card.gear, level(card)))
                card.gear = level(card);
        }
        // Early v1 notebooks predate the home picker.
        if (!ids.has(p.hero))
            p.hero = -1;
        const dates = new Set(p.days);
        if (p.planLog !== undefined && !validPlanLog(p.planLog, validScore, dates))
            delete p.planLog;
        if (![...p.cards, ...p.queue].every((c, i) => dates.has(c.day) && (!legacy || c.day === p.days[i]) && validProblem(c.problem)))
            return;
        if (!p.reports.every(r => day(r.day) && int(r.id) && validStep(r.step) && int(r.slot, goals.length - 1) &&
            int(r.ally, maxId, -1) && r.results.length === 5 && r.results.every(result)))
            return;
        if (p.reports.filter(r => r.mixDay !== undefined).length > (p.mixClears ?? 0))
            return;
        if (p.reports.filter(r => r.drill !== undefined).length > (p.drillClears ?? 0))
            return;
        for (const r of p.reports) {
            if (!validDrill(r, r.results.map(x => x.problem)))
                return;
            if (r.mixDay !== undefined && !validMix(r.mixDay, r.step, r.manual, r.results.map(x => x.problem)))
                return;
            if (r.trained && (!Array.isArray(r.trained) || r.trained.length > 2 ||
                new Set(r.trained).size !== r.trained.length || !r.trained.every(id => ids.has(id))))
                delete r.trained;
        }
        if (!p.reviews.every(r => int(r.age) && validProblem(r.problem) && (r.wrong === undefined || int(r.wrong, 2)) &&
            (r.priority === 'help' || r.priority === 'model')))
            return;
        if (!Array.isArray(p.paused) || p.paused.filter(m => !m.mixDay && !m.drill).length > levels.length + 1 || p.paused.some(m => !validRun(m) || isClear(m)))
            return;
        if (p.active && !validRun(p.active))
            return;
        const runs = p.active ? [...p.paused, p.active] : p.paused;
        if (new Set(runs.map(route)).size !== runs.length || new Set(runs.map(m => m.id)).size !== runs.length)
            return;
        if (p.active && isClear(p.active) && p.reports[0]?.id !== p.active.id)
            return;
        if (ordered || !int(p.habitat ?? -1, regions.length - 1))
            delete p.habitat;
        p.version = 3;
        return p;
    }
    catch {
        return;
    }
}
/** Store a complete snapshot, including unspent tickets and any in-progress exercise.
 * Invalid or inaccessible data stays untouched until an explicit reset. */
export class Notebook {
    constructor(getStore = () => window.localStorage, recordKey = key, persistentEmpty = false) {
        this.recordKey = recordKey;
        this.persistentEmpty = persistentEmpty;
        this.state = newPlayer();
        this.status = 'saved';
        this.previous = null;
        try {
            this.store = getStore();
            let raw = this.store.getItem(this.recordKey);
            if (this.recordKey === slotKey(1) && raw === null) {
                const legacy = this.store.getItem(key);
                if (legacy !== null) {
                    // The slot is the migration marker. Persist the exact legacy bytes,
                    // even if damaged, so reset cannot silently re-import them later.
                    this.load(legacy);
                    this.store.setItem(this.recordKey, legacy);
                    raw = legacy;
                }
            }
            this.load(raw);
        }
        catch {
            this.status = 'temporary';
        }
    }
    load(raw) {
        this.previous = raw;
        const saved = (raw === null || (this.persistentEmpty && raw === emptySlot)) ? newPlayer() : parse(raw);
        this.status = saved ? 'saved' : 'invalid';
        this.state = saved ?? newPlayer();
    }
    sync() {
        if (!this.store || this.status !== 'saved')
            return false;
        try {
            const now = this.store.getItem(this.recordKey);
            if (now !== this.previous) {
                this.load(now);
                return true;
            }
        }
        catch {
            this.status = 'temporary';
        }
        return false;
    }
    save() {
        if (this.sync())
            return false;
        this.state.revision++;
        if (this.store && this.status === 'saved') {
            try {
                const data = JSON.stringify(this.state);
                this.store.setItem(this.recordKey, data);
                this.previous = data;
            }
            catch {
                this.status = 'temporary';
            }
        }
        return true;
    }
    reset() {
        try {
            if (!this.store)
                throw Error();
            if (this.persistentEmpty)
                this.store.setItem(this.recordKey, emptySlot);
            else
                this.store.removeItem(this.recordKey);
            this.load(this.persistentEmpty ? emptySlot : null);
        }
        catch {
            this.state = newPlayer();
            this.status = 'temporary';
        }
    }
}
export class SaveSlots {
    constructor(getStore = () => window.localStorage) {
        this.getStore = getStore;
        this.temp = new Map();
    }
    open(slot) {
        const previous = this.temp.get(slot);
        if (previous?.status === 'temporary')
            return previous;
        const book = new Notebook(this.getStore, slotKey(slot), true);
        this.temp.set(slot, book);
        return book;
    }
    summary(slot) {
        const temporary = this.temp.get(slot);
        if (temporary?.status === 'temporary')
            return { slot, state: 'temporary', player: temporary.state };
        try {
            const store = this.getStore();
            const saved = store.getItem(slotKey(slot));
            const raw = saved === null && slot === 1 ? store.getItem(key) : saved;
            if (raw === null || raw === emptySlot)
                return { slot, state: 'empty' };
            const player = parse(raw);
            return player ? { slot, state: 'active', player } : { slot, state: 'invalid' };
        }
        catch {
            return { slot, state: 'temporary' };
        }
    }
}
