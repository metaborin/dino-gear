import { block, weekSize, weekStart } from './planLog.js';
import { shift } from './period.js';
export function carryFrom(units) {
    return units.filter(u => u.weak || u.missed > 0)
        .sort((a, b) => Number(b.weak) - Number(a.weak) || b.missed - a.missed || a.step - b.step)
        .map(({ step, weak, missed }) => ({ step, weak, missed }));
}
// Work backwards over *planned* dates only. If the app was not opened
// for a while, pick up the outstanding topics on the first week back.
// A partial return week can pass the remaining topics to its successor.
export function incoming(log, from, today) {
    const earlier = log.days.filter(d => d.date < from);
    const seen = new Set(), result = [];
    let end = earlier.length;
    while (end > 0 && earlier.length - end < weekSize) {
        const start = weekStart(log.start, earlier[end - 1].date);
        const previous = block(log, start, today);
        if (!previous.rows.length)
            break;
        for (const c of carryFrom(previous.units)) {
            if (!seen.has(c.step))
                result.push(start === shift(from, -weekSize) ? c : { ...c, earlier: true });
        }
        for (const row of previous.rows)
            seen.add(row.step);
        end -= previous.rows.length;
    }
    return result;
}
// A rolling forecast can contain the end of this plan and the start of the
// next. Reserve dates in the destination week only. Keep the existing lesson
// for today and never add a second set to a day.
export function reserveReviews(log, day, steps, pinned, allowed, fixed = false, ranked = []) {
    const groups = new Map();
    for (const i of steps.keys()) {
        const start = weekStart(log.start, shift(day, i));
        if (!groups.has(start))
            groups.set(start, []);
        groups.get(start).push(i);
    }
    const marks = steps.map(() => undefined);
    // The next block should see the just-assigned dates in the first block,
    // including on the day the family returns after a break.
    const projected = { start: log.start, days: log.days.filter(d => d.date < day) };
    const rank = (step) => ranked.includes(step) ? ranked.indexOf(step) : ranked.length;
    const frequency = (step) => steps.filter(s => s === step).length;
    for (const [from, indices] of groups) {
        const carries = incoming(projected, from, day).filter(c => allowed(c.step));
        const past = log.days.filter(d => d.date >= from && d.date < day);
        const count = (s) => past.filter(d => d.step === s).length + indices.filter(i => steps[i] === s).length;
        const protectedCounts = new Map();
        for (const c of carries)
            protectedCounts.set(c.step, 1);
        function reserve(c, goal) {
            if (fixed || count(c.step) >= goal)
                return;
            const possible = indices.filter(i => (i !== 0 || !pinned) && steps[i] !== c.step &&
                steps[i - 1] !== c.step && steps[i + 1] !== c.step &&
                count(steps[i]) > (protectedCounts.get(steps[i]) ?? 0) &&
                (goal === 1 || !ranked.includes(steps[i]) ||
                    (frequency(steps[i]) > 1 && rank(steps[i]) > rank(c.step))));
            // Replace a repeated slot first. Prefer an early date for a catch-up
            // and leave a gap before checking a difficult topic again.
            possible.sort((i, j) => frequency(steps[j]) - frequency(steps[i]) ||
                rank(steps[j]) - rank(steps[i]) ||
                count(steps[j]) - count(steps[i]) || (goal === 1 ? i - j : j - i));
            if (possible.length)
                steps[possible[0]] = c.step;
        }
        for (const c of carries)
            reserve(c, 1);
        for (const c of carries)
            if (c.weak) {
                reserve(c, 2);
                protectedCounts.set(c.step, 2);
            }
        for (const i of indices) {
            marks[i] = carries.find(c => c.step === steps[i]);
            const date = shift(day, i), saved = log.days.find(d => d.date === date);
            projected.days.push(saved?.done ? saved : { date, step: steps[i] });
        }
    }
    return marks;
}
