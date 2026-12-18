import { adviceRules } from './advice.js';
import { attempts } from './days.js';
import { levels } from './math.js';
import { lengthOf, realDay, shift } from './period.js';
import { sumScores } from './study.js';
// The child sees a rolling forecast. For reporting each date belongs to
// just one seven-day interval, anchored on the first saved plan.
export const weekSize = 7;
export const historyWeeks = 52;
export function weekStart(start, date) {
    const offset = lengthOf({ from: start, to: date }) - 1;
    return shift(date, -((offset % weekSize + weekSize) % weekSize));
}
export const weekEnd = (from) => shift(from, weekSize - 1);
// An older release retained its latest seven dates and only that day's
// check mark. Do not infer past assignments from unrelated practice.
export function logOf(p, day) {
    if (p.planLog)
        return p.planLog;
    const saved = p.reviewWeek;
    if (!saved)
        return { start: day, days: [] };
    const days = saved.steps.map((step, i) => ({
        date: shift(saved.day, i), step, ...(i === 0 && saved.done ? { done: true, partial: true } : {})
    }));
    return { start: saved.day, days };
}
export function validPlanLog(log, validScore, completed) {
    if (!log || !realDay(log.start) || !Array.isArray(log.days) || !log.days.length || log.days.length > (historyWeeks + 1) * weekSize)
        return false;
    let previous = '';
    for (const entry of log.days) {
        if (!entry || !realDay(entry.date) || entry.date < log.start || entry.date <= previous ||
            !Number.isInteger(entry.step) || entry.step < 0 || entry.step >= levels.length)
            return false;
        previous = entry.date;
        if (entry.done !== undefined && (entry.done !== true || !completed.has(entry.date)))
            return false;
        if (entry.done && !entry.partial && !entry.score)
            return false;
        if (entry.partial !== undefined && (entry.partial !== true || !entry.done))
            return false;
        if (entry.score !== undefined && (!entry.done || !validScore(entry.score)))
            return false;
        if (entry.before !== undefined && (!entry.score?.total || !validScore(entry.before)))
            return false;
        if (entry.score?.total && !entry.before && !entry.partial)
            return false;
    }
    return true;
}
// Preserve what was actually set for each elapsed day. Later changes to the
// ranking, the family's limit or the device clock cannot erase a completion.
export function withForecast(log, week) {
    const { day, steps } = week;
    const last = weekEnd(day);
    const days = log.days.filter(d => d.date < day || d.date > last);
    for (const [i, step] of steps.entries()) {
        const date = shift(day, i), saved = log.days.find(d => d.date === date);
        days.push(saved?.done ? saved : { date, step });
    }
    days.sort((a, b) => a.date.localeCompare(b.date));
    const start = day < log.start ? weekStart(log.start, day) : log.start;
    // Anchor retention on today's block. A device clock correction must not
    // let a far-future entry push the current day out of its own report.
    const cutoff = shift(weekStart(start, day), -(historyWeeks - 1) * weekSize);
    return { start, days: days.filter(d => d.date >= cutoff).slice(0, (historyWeeks + 1) * weekSize) };
}
// Called once from the protected fifth-answer path, after recordReview.
// The trend snapshot already excludes pending answers in other missions.
export function addCompletion(log, day, m, p) {
    if (m.drill !== 'unit' || m.results.length !== 5)
        return;
    const at = log.days.findIndex(d => d.date === day && d.step === m.step);
    if (at < 0)
        return;
    const row = { ...log.days[at], done: true };
    const added = attempts(m.results).get(m.step);
    if (added) {
        const point = p.study?.trend?.[0];
        const unit = point?.day === day ? point.units.find(u => u.step === m.step) : undefined;
        if (!row.score?.total) {
            if (unit)
                row.before = { ...unit.before };
            else
                row.partial = true;
        }
        row.score = row.score ? sumScores([row.score, added]) : { ...added };
    }
    else if (!row.score)
        row.score = { total: 0, correct: 0, solo: 0 };
    log.days[at] = row;
}
export function unitWeeks(rows, today) {
    const byStep = new Map();
    for (const d of rows) {
        if (!byStep.has(d.step))
            byStep.set(d.step, { step: d.step, planned: 0, done: 0, missed: 0, partial: false,
                score: { total: 0, correct: 0, solo: 0 }, weak: false });
        const item = byStep.get(d.step);
        item.planned++;
        if (!d.done || d.date > today) {
            if (d.date < today)
                item.missed++;
            continue;
        }
        item.done++;
        if (d.partial)
            item.partial = true;
        if (!d.score?.total)
            continue;
        item.before ??= d.before;
        item.score = sumScores([item.score, d.score]);
    }
    for (const item of byStep.values()) {
        // An imported completion has no breakdown. Once new answers exist,
        // compare only the measurable portion from its first known baseline.
        const { score, before } = item;
        if (before)
            item.after = sumScores([before, score]);
        // Judge current review work itself. Large historical totals can mask
        // fresh difficulty, and a single missed day is not a low test score.
        item.weak = score.total >= adviceRules.minimum &&
            (100 * score.correct < adviceRules.correct * score.total || 100 * score.solo < adviceRules.solo * score.total);
    }
    return [...byStep.values()];
}
export function block(log, from, today) {
    const to = weekEnd(from);
    const rows = log.days.filter(d => d.date >= from && d.date <= to);
    const done = rows.filter(d => d.date <= today && d.done).length;
    const missed = rows.filter(d => d.date < today && !d.done).length;
    const due = rows.filter(d => d.date <= today).length;
    const percent = rows.length ? Math.round(100 * done / rows.length) : undefined;
    return { from, to, rows, done, missed, due, percent, units: unitWeeks(rows, today) };
}
export function planBlocks(log, today) {
    const starts = new Set(log.days.filter(d => d.date <= today).map(d => weekStart(log.start, d.date)));
    return [...starts].slice(-historyWeeks).reverse().map(from => block(log, from, today));
}
