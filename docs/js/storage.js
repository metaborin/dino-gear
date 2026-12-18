import { answer, expression, levels, validProblem } from './math.js';
import { newPlayer, level } from './session.js';
import { guide } from './hints.js';
export const key = 'dino-gear.rescue.v1';
const int = (n, max = Number.MAX_SAFE_INTEGER, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max;
const day = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const bool = (v) => typeof v === 'boolean';
const validStep = (n) => int(n, levels.length - 1);
const grade = (v) => v === 'self' || v === 'help' || v === 'model';
const result = (r) => grade(r.outcome) && validProblem(r.problem);
function validExercise(x) {
    return validProblem(x.problem) && bool(x.hint) && bool(x.helped) && int(x.wrong, 2) &&
        int(x.move, guide(x.problem).end) && (!x.outcome || grade(x.outcome)) &&
        typeof x.input === 'string' && /^\d{0,3}$/.test(x.input) &&
        Array.isArray(x.choices) && x.choices.every(n => int(n, 9, 1)) &&
        (x.problem.op === 'は' ? x.choices.length === 3 && x.choices.includes(answer(x.problem)) : !x.choices.length);
}
export function parse(raw) {
    try {
        const p = JSON.parse(raw);
        if (p.version !== 1 || !int(p.revision) || !int(p.nextId) || !validStep(p.stage))
            return;
        const v = p.settings;
        if (!validStep(v.limit) || !int(v.fixed, v.limit, -1) || !bool(v.sound) || !int(v.volume, 100)
            || !['system', 'full', 'less'].includes(v.motion))
            return;
        if (!Array.isArray(p.days) || !p.days.every(day) || new Set(p.days).size !== p.days.length)
            return;
        if (!int(p.used, Math.min(6, p.days.length)) || !int(p.gear, level(p)))
            return;
        if (![p.streak, p.visits].every(arr => arr.length === levels.length && arr.every(n => int(n))))
            return;
        if (p.cards.length + p.queue.length !== Math.min(p.days.length, 18))
            return;
        if (!p.cards.every((card, i) => int(card.id, 17) && Math.floor(i / 6) === Math.floor(card.id / 6)
            && int(card.trips) && bool(card.checked)))
            return;
        const ids = new Set(p.cards.map(c => c.id));
        if (ids.size !== p.cards.length || (p.ally !== -1 && !ids.has(p.ally)))
            return;
        // Existing v1 saves predate the home picker. Only repair this optional preference.
        if (!ids.has(p.hero))
            p.hero = -1;
        if (![...p.cards, ...p.queue].every((c, i) => c.day === p.days[i] && validProblem(c.problem)))
            return;
        if (!p.reports.every(r => day(r.day) && int(r.id) && validStep(r.step) && int(r.slot, 17) &&
            int(r.ally, 17, -1) && r.results.length === 5 && r.results.every(result)))
            return;
        if (!p.reviews.every(r => int(r.age) && validProblem(r.problem) &&
            (r.priority === 'help' || r.priority === 'model')))
            return;
        const m = p.active;
        if (m) {
            if (!int(m.id) || !validStep(m.step) || !int(m.slot, 17) || !validExercise(m.current)
                || !int(m.results.length, 5) || !m.results.every(result) || !int(m.tasks.length, 5, 4)
                || !m.tasks.every(validProblem))
                return;
            const idx = m.results.length - Number(!!m.current.outcome);
            if (expression(m.tasks[idx]) !== expression(m.current.problem))
                return;
        }
        return p;
    }
    catch {
        return;
    }
}
/** Store a complete snapshot, including unspent tickets and any in-progress exercise.
 * Invalid or inaccessible data stays untouched until an explicit reset. */
export class Notebook {
    constructor(getStore = () => window.localStorage) {
        this.state = newPlayer();
        this.status = 'saved';
        this.previous = null;
        try {
            this.store = getStore();
            this.load(this.store.getItem(key));
        }
        catch {
            this.status = 'temporary';
        }
    }
    load(raw) {
        this.previous = raw;
        const saved = raw === null ? newPlayer() : parse(raw);
        this.status = saved ? 'saved' : 'invalid';
        this.state = saved ?? newPlayer();
    }
    sync() {
        if (!this.store || this.status !== 'saved')
            return false;
        try {
            const now = this.store.getItem(key);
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
                this.store.setItem(key, data);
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
            this.store.removeItem(key);
            this.load(null);
        }
        catch {
            this.state = newPlayer();
            this.status = 'temporary';
        }
    }
}
