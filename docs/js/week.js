import { reviewPlan } from './advice.js';
import { reserveReviews } from './carry.js';
import { addCompletion, logOf, weekSize, withForecast } from './planLog.js';
import { localDay } from './calendar.js';
import { comparePeriods } from './compare.js';
import { dailyOf } from './days.js';
import { initialPeriod, lengthOf, shift } from './period.js';
import { canPractice, focusTopics, studyOf } from './study.js';
export { weekSize } from './planLog.js';
function allocation(eligible, priorities) {
    const count = eligible.length;
    if (count === 1)
        return [7];
    if (count === 2)
        return [4, 3];
    if (priorities >= 3)
        return [3, 2, 2];
    if (priorities >= 1)
        return [4, 2, 1];
    // No evidence of a weak topic. Spread checks across the practised range.
    return eligible.map((_, i) => Math.floor((weekSize + count - 1 - i) / count));
}
// Honour already announced dates if they still fit the new priorities.
// Fill open slots by how far each topic is behind its share of the week.
function distribute(topics, weights, prior, today) {
    if (topics.length === 1)
        return [today, ...Array(weekSize - 1).fill(topics[0])];
    // Tomorrow through day seven contain six slots. At most three of those
    // can go to any one unit without practising it on consecutive days.
    const remaining = [...weights], index = topics.indexOf(today);
    remaining[weights[0] === 4 ? 0 : index >= 0 ? index : weights.length - 1]--;
    const steps = [today];
    for (let n = 1; n < weekSize; n++) {
        const available = topics.map((step, i) => ({ step, i })).filter(({ step, i }) => remaining[i] > 0 && step !== steps.at(-1));
        // With five dates left, a topic still needing three must go first.
        const due = available.find(({ i }) => 2 * remaining[i] > weekSize - n);
        const keep = available.find(({ step }) => step === prior[n]);
        const choice = due ?? keep ?? available.sort((a, b) => remaining[b.i] - remaining[a.i])[0];
        remaining[choice.i]--;
        steps.push(choice.step);
    }
    return steps;
}
export function weeklyReview(p, day = localDay(), study = studyOf(p), replan = false) {
    const allowed = (i) => canPractice(p, i, study);
    const comparison = comparePeriods(dailyOf(p, study), initialPeriod(), day);
    const advice = reviewPlan(comparison, -1, allowed);
    const ranked = advice.choices.map(x => x.pair.step);
    const studied = study.scores.map((_, i) => i).filter(allowed);
    const first = !studied.length;
    // Begin a new plan with the leading recommendation. Fill free days with
    // other attempted topics, even when the last dated answer is older.
    const backups = advice.items.filter(x => allowed(x.pair.step)).sort((a, b) => b.priority - a.priority || a.pair.after.active - b.pair.after.active || a.pair.step - b.pair.step);
    const topics = first ? [0] : Array.from(new Set([...ranked, ...backups.map(x => x.pair.step),
        ...focusTopics(p, study), ...studied])).slice(0, advice.focus.length ? 3 : weekSize);
    const weights = allocation(topics, advice.focus.length);
    const saved = p.reviewWeek;
    const age = saved ? lengthOf({ from: saved.day, to: day }) - 1 : -1;
    const prior = saved && age >= 0 && age < weekSize ? saved.steps.slice(age) : [];
    const inScope = (step) => allowed(step) || first && step === 0;
    const open = (step) => [p.active, ...[...p.paused].reverse()].find((m) => !!m && m.drill === 'unit' && m.step === step && m.results.length < 5);
    // A change of comparison window at midnight must not displace the
    // lesson already shown for this date. A new family limit takes priority.
    const log = logOf(p, day);
    const pinned = !!prior.length && inScope(prior[0]);
    // Reopening the same plan must not reshuffle the non-priority slots
    // displaced by a catch-up. Rebalance after a set or range change.
    const fixed = !replan && !!p.planLog && age === 0 && prior.every(inScope);
    const steps = fixed ? prior : distribute(topics, weights, prior, pinned ? prior[0] : topics[0]);
    const carry = reserveReviews(log, day, steps, pinned, inScope, fixed, advice.focus.length ? ranked : []);
    const today = steps[0];
    const done = (age === 0 && !!saved?.done && today === prior[0]) ||
        log.days.some(d => d.date === day && d.step === today && d.done);
    const visits = [];
    for (const [i, step] of steps.entries()) {
        const last = i ? steps.lastIndexOf(step, i - 1) : -1;
        const previous = prior[i] === step ? saved?.visits[age + i] : undefined;
        visits.push(last < 0 ? previous ?? 0 : (visits[last] + 1) % weekSize);
    }
    const snapshot = { day, steps, visits, ...(done ? { done: true } : {}) };
    const pending = open(today);
    const assessments = new Map(advice.items.map(x => [x.pair.step, x]));
    const days = steps.map((step, i) => ({ step, date: shift(day, i), assessment: assessments.get(step),
        visit: visits[i], carry: carry[i] }));
    return { snapshot, comparison, advice, days, today, pending, done, first, log, limit: p.settings.limit };
}
// Viewing the plan is pure. A family visit or a unit review can save it
// with the notebook. Do not create a blank notebook just to display it.
export function rememberWeek(p, week = weeklyReview(p)) {
    if (week.first && !p.reviewWeek)
        return false;
    const previous = p.reviewWeek, next = week.snapshot;
    if (p.planLog && previous?.day === next.day && previous.done === next.done &&
        previous.steps.every((s, i) => s === next.steps[i] && previous.visits[i] === next.visits[i]))
        return false;
    saveWeek(p, week);
    return true;
}
export function saveWeek(p, week) {
    const log = withForecast(week.log, week.snapshot);
    p.planLog = log;
    p.reviewWeek = week.snapshot;
    return log;
}
export function updateWeek(p, m, day) {
    if (!p.reviewWeek)
        return;
    // The day is pinned even if a perfect last answer changed the ranking.
    const study = studyOf(p);
    const week = weeklyReview(p, day, study);
    if (m.drill === 'unit' && m.step === week.today) {
        week.snapshot.done = true;
        addCompletion(saveWeek(p, week), day, m, p);
    }
    saveWeek(p, weeklyReview(p, day, study, true));
}
