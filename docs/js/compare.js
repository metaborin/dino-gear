import { localDay } from './calendar.js';
import { bounds, periodSummary, preceding, unitSummary } from './period.js';
import { rate } from './study.js';
import { change, changeLabel } from './trends.js';
export const measures = { correct: '正答率', solo: 'ヒントなし', total: '解答数', active: '学習日数', average: '１日平均' };
export const measureKeys = Object.keys(measures);
export function comparePeriods(days, filter, today = localDay()) {
    const prior = preceding(filter, today);
    if (!prior)
        return;
    const before = periodSummary(days, prior), after = periodSummary(days, bounds(filter, today));
    const pair = (step) => ({ step, before: unitSummary(before, step), after: unitSummary(after, step) });
    const units = after.scores.map((_, i) => pair(i));
    // Keep topics that were only practised in the earlier period as well.
    const studied = units.filter(u => u.before.score.total || u.after.score.total);
    return { before, after, all: pair(-1), units, studied };
}
export function measureValue(row, key) {
    const { score, active, partial, size } = row;
    if (!score.total && partial)
        return;
    if (key === 'total')
        return score.total;
    if (key === 'active')
        return active;
    if (key === 'average')
        return score.total / size;
    if (score.total)
        return score[key] * 100 / score.total;
}
export function measureLabel(row, key) {
    const n = measureValue(row, key);
    if (n === undefined)
        return '—';
    if (key === 'correct' || key === 'solo')
        return rate(row.score, key, true);
    if (key === 'average')
        return n > 0 && n < .005 ? '0.01問未満' : Math.round(n * 100) / 100 + '問';
    return n + (key === 'active' ? '日' : '問');
}
// Use original fractions, including for questions per calendar day.
// A skipped day contributes no questions but is part of the interval.
export function difference({ before, after }, key) {
    if (key === 'correct' || key === 'solo')
        return change({ before: before.score, after: after.score }, key);
    if (measureValue(before, key) === undefined || measureValue(after, key) === undefined)
        return;
    if (key === 'active')
        return after.active - before.active;
    if (key === 'total')
        return after.score.total - before.score.total;
    return (after.score.total * before.size - before.score.total * after.size) / (before.size * after.size);
}
export function deltaLabel(value, key) {
    if (value === undefined)
        return '比較できません';
    if (value === 0)
        return '変化なし';
    if (key === 'correct' || key === 'solo')
        return changeLabel(value);
    const abs = Math.abs(value), sign = value > 0 ? '＋' : '−';
    if (key === 'average' && abs < .005)
        return '0.01問未満の' + (value > 0 ? '増加' : '減少');
    return sign + (key === 'average' ? Math.round(abs * 100) / 100 : abs) + (key === 'active' ? '日' : '問');
}
// All topics in a given graph share a scale, including those with no work
// on one side. Days use the larger calendar length, rates always use 100%.
export function scaleFor(items, key) {
    if (key === 'correct' || key === 'solo')
        return 100;
    const sides = items.flatMap(u => [u.before, u.after]);
    const max = Math.max(...sides.map(s => key === 'active' ? s.size : measureValue(s, key) ?? 0));
    return max > 0 ? max : 1;
}
