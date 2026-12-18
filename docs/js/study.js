import { answer, expression, levels, pick, pool, range, shuffle } from './math.js';
import { practiceNeeds } from './adaptive.js';
export function rate(s, metric = 'correct', decimal = false) {
    if (!s.total)
        return '—';
    const factor = decimal ? 10 : 1;
    const n = Math.round(s[metric] * 100 * factor / s.total) / factor;
    if (n === 100 && s[metric] < s.total)
        return decimal ? '99.9%超' : '99%超';
    if (!n && s[metric])
        return decimal ? '0.1%未満' : '1%未満';
    return n + '%';
}
export const sameProblem = (a, b) => a.step === b.step && expression(a) === expression(b);
function add(study, problem, correct, solo, day, guess) {
    const s = study.scores[problem.step];
    s.total++;
    if (correct)
        s.correct++;
    if (solo)
        s.solo++;
    if (correct && !solo)
        return;
    const at = study.mistakes.findIndex(m => sameProblem(m.problem, problem));
    if (correct) {
        if (at >= 0)
            study.mistakes[at].solved = true;
        return;
    }
    const previous = at < 0 ? undefined : study.mistakes.splice(at, 1)[0];
    study.mistakes.unshift({ problem: { ...problem }, count: (previous?.count ?? 0) + 1, solved: false,
        ...(day ? { day } : {}), ...(guess === undefined ? {} : { guess }) });
}
// First submitted answer. A hint alone is not a mistake, and a worked
// example with no answer (or an unknown legacy result) has no denominator.
export function firstAnswer(r) {
    if (r.wrong)
        return 'wrong';
    if (r.outcome === 'self')
        return 'solo';
    if (r.outcome === 'help' && r.wrong === 0)
        return 'help';
}
// Import only known first attempts from the old, rolling 30-set log. Helpers
// and worked examples used to include both missed and unattempted questions.
// Never count a finished set twice while its reward is still on screen.
export function studyOf(p) {
    if (p.study)
        return p.study;
    const study = { scores: levels.map(() => ({ total: 0, correct: 0, solo: 0 })), mistakes: [] };
    const solo = new Set();
    const key = (q) => q.step + ' ' + expression(q);
    const restore = (r, day) => {
        const outcome = firstAnswer(r);
        if (outcome === 'solo')
            solo.add(key(r.problem));
        if (outcome)
            add(study, r.problem, outcome !== 'wrong', outcome === 'solo', day);
    };
    for (const r of [...p.reports].reverse())
        for (const v of r.results)
            restore(v, r.day);
    for (const m of [...p.paused, p.active]) {
        if (!m || m.results.length === 5)
            continue;
        for (const v of m.results)
            restore(v);
        if (!m.current.outcome && m.current.wrong)
            add(study, m.current.problem, false, false);
    }
    // A paused miss may have been retried in a different, completed set.
    // The old live review queue tracks the most recent unresolved attempt.
    for (const m of study.mistakes)
        if (solo.has(key(m.problem)))
            m.solved = true;
    // Some uncorrected misses predate the oldest retained report. Their date
    // and entered answer were not stored. Do not guess either of these fields.
    for (const r of p.reviews) {
        if (!r.wrong)
            continue;
        const known = study.mistakes.find(m => sameProblem(m.problem, r.problem));
        if (known)
            known.solved = false;
        else {
            study.scores[r.problem.step].total++;
            study.mistakes.push({ problem: { ...r.problem }, count: 1, solved: false });
        }
    }
    return study;
}
// Called before check() clears a wrong entry. Retry taps, unsubmitted input,
// gallery practice and showing an example do not change the denominator.
export function recordAttempt(p, ex, day, showModel) {
    if (ex.outcome || (!showModel && ex.input === ''))
        return;
    // Snapshot old results before a worked example or a retry can roll the
    // oldest report off the end of the log, even without a new first answer.
    p.study ??= studyOf(p);
    if (showModel || ex.wrong)
        return;
    const guess = Number(ex.input), correct = guess === answer(ex.problem);
    add(p.study, ex.problem, correct, correct && !ex.helped, day, guess);
}
export function solvedCount(p, results) {
    const { mistakes } = studyOf(p);
    return results.filter(r => r.outcome === 'self' && mistakes.some(m => m.solved && sameProblem(m.problem, r.problem))).length;
}
export const totals = (study) => sumScores(study.scores);
export function sumScores(scores) {
    return scores.reduce((all, s) => ({
        total: all.total + s.total, correct: all.correct + s.correct, solo: all.solo + s.solo
    }), { total: 0, correct: 0, solo: 0 });
}
// Prefer current difficulties to a low percentage from one old attempt.
// Keep a worked example available for practice without calling it a miss.
export function focusTopics(p, study = studyOf(p)) {
    const needs = practiceNeeds(p.reports, p.settings.limit);
    const pending = new Set(study.mistakes.filter(m => !m.solved).map(m => m.problem.step));
    const supported = new Set(p.reviews.map(r => r.problem.step));
    return range(p.settings.limit + 1).map(step => {
        const s = study.scores[step];
        const history = (s.total - s.correct) / (s.total + 3);
        // An isolated slip can stop being recommended after a run of successes.
        const score = needs[step] + (history >= .15 ? history : 0) +
            (pending.has(step) ? .45 : supported.has(step) ? .12 : 0);
        return { step, score };
    }).filter(t => t.score > 0 && canPractice(p, t.step, study))
        .sort((a, b) => b.score - a.score || b.step - a.step).map(t => t.step);
}
export function validScope(v) {
    return !!v && Number.isInteger(v.step) && v.step >= -1 && v.step < levels.length &&
        (v.show === 'all' || v.show === 'open' || v.show === 'solved');
}
export function inScope(m, f) {
    return (f.step === -1 || f.step === m.problem.step) && (f.show === 'all' || m.solved === (f.show === 'solved'));
}
export function eligibleMisses(p, study = studyOf(p), scope) {
    return study.mistakes.filter(m => m.problem.step <= p.settings.limit && (!scope || inScope(m, scope)));
}
export function canRepeatDrill(p, kind, unit) {
    if (kind === 'unit')
        return canPractice(p, unit);
    return eligibleMisses(p, studyOf(p), kind === 'mistakes' ? undefined : kind).length > 0;
}
export function canPractice(p, step, study = studyOf(p)) {
    return Number.isInteger(step) && step >= 0 && step <= p.settings.limit &&
        (study.scores[step].total > 0 || p.reviews.some(r => r.problem.step === step));
}
// Fill a short review with fresh examples from the same topic, preserving
// the operations when possible (important for three-number problems).
function similar(seed, used, recent, random, keepFirst) {
    const available = pool(seed.step).filter(q => !used.has(expression(q)));
    const fresh = available.filter(q => !recent.has(expression(q)));
    const choices = fresh.length ? fresh : available;
    const like = choices.filter(q => q.op === seed.op && q.last === seed.last);
    const sameStart = like.filter(q => q.a === seed.a);
    const others = like.filter(q => q.a !== seed.a);
    const close = keepFirst ? sameStart : others;
    return pick(close.length ? close : like.length ? like : choices, random);
}
// A specific item selected by a parent always comes first. Repeated sets
// rotate through the outstanding mistakes before already mastered ones.
export function drillQuestions(p, kind, unit, random, index) {
    const scope = typeof kind === 'object' ? kind : undefined;
    if (kind !== 'mistakes' && kind !== 'unit' && !validScope(kind))
        return;
    const study = studyOf(p);
    if (kind === 'unit' && !canPractice(p, unit, study))
        return;
    const target = index === undefined ? undefined : study.mistakes[index]?.problem;
    if (index !== undefined && (!target || kind !== 'unit' || target.step !== unit))
        return;
    const errors = eligibleMisses(p, study, kind === 'unit' ? { step: unit, show: 'open' } : scope);
    if (kind !== 'unit' && !errors.length)
        return;
    const prior = p.reports.find(r => scope ?
        typeof r.drill === 'object' && r.drill.step === scope.step && r.drill.show === scope.show :
        r.drill === kind && (kind === 'mistakes' || r.step === unit));
    const recent = new Set(prior?.results.map(r => expression(r.problem)));
    const tasks = [], used = new Set();
    const take = (q) => {
        if (tasks.length >= 5 || used.has(expression(q)))
            return;
        tasks.push({ ...q });
        used.add(expression(q));
    };
    if (target)
        take(target);
    // Randomize equal candidates. Keep the same equation out of a single set
    // even if 10−10 was missed under two different topic labels.
    const pending = errors.filter(m => !m.solved);
    const ordered = shuffle(pending.length ? pending : [...errors], random).sort((a, b) => Number(recent.has(expression(a.problem))) - Number(recent.has(expression(b.problem))) ||
        b.count - a.count);
    if (kind !== 'unit') {
        for (const m of ordered) {
            if (tasks.length === 5)
                break;
            take(m.problem);
        }
    }
    else {
        // A focused unit includes up to two direct retries and several fresh
        // examples. A hint alone is useful here but never enters mistake history.
        for (const m of ordered)
            if (tasks.length < 2)
                take(m.problem);
        for (const r of p.reviews)
            if (r.problem.step === unit && tasks.length < 2)
                take(r.problem);
    }
    const seeds = tasks.slice();
    // Prefer new variants over accidentally drawing a history item from the
    // opposite status filter when fewer than five matching equations remain.
    if (scope && scope.show !== 'all') {
        for (const m of study.mistakes)
            if (!inScope(m, scope))
                recent.add(expression(m.problem));
    }
    if (kind !== 'unit' || target) {
        for (let k = 0; tasks.length < 5; k++)
            take(similar(seeds[k % seeds.length], used, recent, random, k < seeds.length));
    }
    else {
        const options = shuffle([...pool(unit)], random).sort((a, b) => Number(recent.has(expression(a))) - Number(recent.has(expression(b))));
        for (const q of options) {
            if (tasks.length === 5)
                break;
            take(q);
        }
    }
    return tasks;
}
