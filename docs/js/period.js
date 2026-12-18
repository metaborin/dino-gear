import { localDay } from './calendar.js';
import { levels, range } from './math.js';
import { sumScores } from './study.js';
export const initialPeriod = () => ({ span: 'week', from: '', to: '', day: '', series: 'both', window: 0, weekly: false });
// Even a 92-day quarter fits one screen. When paging longer ranges,
// move by whole weeks so a seven-day group never breaks at a page boundary.
export const chartDays = 92;
const stride = 7 * Math.floor(chartDays / 7);
// The device decides which local day an answer belongs to. UTC arithmetic
// below operates only on day labels, so daylight-saving changes can't lose a day.
const ms = 86400000;
const epoch = (day) => Date.parse(day + 'T00:00:00Z');
const iso = (time) => new Date(time).toISOString().slice(0, 10);
export const realDay = (day) => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(epoch(day)) && iso(epoch(day)) === day;
export const shift = (day, by) => iso(epoch(day) + by * ms);
export const lengthOf = ({ from, to }) => (epoch(to) - epoch(from)) / ms + 1;
export const weekday = (day) => '日月火水木金土'[new Date(epoch(day)).getUTCDay()];
export function rangeError(from, to, today = localDay()) {
    if (!realDay(from) || !realDay(to))
        return '開始日と終了日を入力してください。';
    if (from > to)
        return '開始日は終了日と同じ日か、それより前にしてください。';
    if (to > today)
        return '終了日は今日までの日付を選んでください。';
    return '';
}
// A rolling month ends today and begins the day after the corresponding
// date in the previous month. Clamp to the last day of shorter months.
export function bounds(f, today = localDay()) {
    if (f.span === 'custom' && !rangeError(f.from, f.to, today))
        return { from: f.from, to: f.to };
    if (f.span === 'month' || f.span === 'quarter') {
        const [y, m, d] = today.split('-').map(Number);
        const month = m - 1 - (f.span === 'month' ? 1 : 3);
        const end = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
        return { from: iso(Date.UTC(y, month, Math.min(end, d) + 1)), to: today };
    }
    return { from: shift(today, -6), to: today };
}
// Work back from the end so the newest seven days always form one group.
// Only the leftmost group can be short. Keep the original daily x positions.
export function rateGroups(rows, weekly) {
    const points = [];
    for (let end = rows.length - 1; end >= 0;) {
        const start = weekly ? Math.max(0, end - 6) : end;
        const days = rows.slice(start, end + 1);
        points.push({ start, end, day: days[0].day, last: rows[end].day,
            score: sumScores(days.map(d => d.score)), partial: days.some(d => d.partial) });
        end = start - 1;
    }
    return points.reverse();
}
export function dayScore(d, step) {
    if (step < 0)
        return sumScores(d?.units ?? []);
    const s = d?.units.find(u => u.step === step);
    return s ? { total: s.total, correct: s.correct, solo: s.solo } : { total: 0, correct: 0, solo: 0 };
}
// Weight topics and days by answered questions. For a long custom range,
// keep the summary for the entire range while drawing one window at a time.
export function periodStats(days, f, step = -1, today = localDay()) {
    const period = bounds(f, today), size = lengthOf(period);
    const pages = 1 + Math.ceil(Math.max(0, size - chartDays) / stride);
    const page = Math.min(Math.max(0, f.window), pages - 1);
    const last = shift(period.to, -page * stride);
    const first = page === pages - 1 ? period.from : shift(last, 1 - stride);
    const scores = levels.map(() => ({ total: 0, correct: 0, solo: 0 }));
    const known = new Map();
    let active = 0, partial = false, legacy = false;
    for (const d of days) {
        if (d.day < period.from || d.day > period.to)
            continue;
        known.set(d.day, d);
        if (d.legacy)
            legacy = true;
        if (d.partial)
            partial = true;
        if (dayScore(d, step).total)
            active++;
        for (const u of d.units) {
            const row = scores[u.step];
            row.total += u.total;
            row.correct += u.correct;
            row.solo += u.solo;
        }
    }
    const rows = range(lengthOf({ from: first, to: last })).map((_, i) => {
        const day = shift(first, i), entry = known.get(day);
        return { day, score: dayScore(entry, step), partial: !!entry?.partial };
    });
    const selected = rows.findIndex(row => row.day === f.day);
    const latest = rows.reduce((n, r, i) => r.score.total ? i : n, rows.length - 1);
    const score = step < 0 ? sumScores(scores) : scores[step];
    return { period, size, active, score, scores, rows, partial, legacy, pages, page, index: selected < 0 ? latest : selected };
}
