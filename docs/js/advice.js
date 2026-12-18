import { difference } from './compare.js';
// These are transparent practice suggestions for one five-question set,
// not a mastery grade. Never mix in attempts outside the selected dates.
export const adviceRules = { minimum: 5, growth: 5, drop: 10, correct: 80, solo: 70, limit: 3 };
const enough = (s) => !s.partial && s.score.total >= adviceRules.minimum;
function below(s, metric) {
    return s.score[metric] * 100 < s.score.total * adviceRules[metric];
}
export function assess(pair) {
    const { before, after } = pair;
    const { total, correct, solo } = after.score;
    const comparable = enough(before) && enough(after);
    let gain, decline;
    if (comparable) {
        // On ties, highlight independent progress and explain a decline with
        // the overall accuracy. Keep opposite changes as separate signals.
        for (const metric of ['solo', 'correct']) {
            const points = difference(pair, metric);
            if (points >= adviceRules.growth && (!gain || points > gain.points))
                gain = { metric, points };
            if (points <= -adviceRules.drop && total - after.score[metric] >= 2 && (!decline || points <= decline.points))
                decline = { metric, points };
        }
    }
    const reason = after.partial ? 'partial' : !total ? 'gap' : !enough(after) ? 'sample' :
        below(after, 'correct') ? 'mistakes' : below(after, 'solo') ? 'hints' : decline ? 'decline' : 'keep';
    const focus = reason === 'mistakes' || reason === 'hints' || reason === 'decline';
    // Mutually exclusive outcomes: a miss weighs twice a correct answer
    // with help. Normalise by volume before adding the drop in points.
    const priority = total ? (2 * (total - correct) + (correct - solo)) * 100 / total - (decline?.points ?? 0) : 0;
    return { pair, reason, focus, priority, comparable, gain, decline };
}
const byPriority = (a, b) => b.priority - a.priority ||
    b.pair.after.active - a.pair.after.active || b.pair.after.score.total - a.pair.after.score.total ||
    a.pair.step - b.pair.step;
export function reviewPlan(c, step = -1, allowed = () => true) {
    const items = c.studied.filter(x => step < 0 || x.step === step).map(assess);
    const gains = items.filter(x => x.gain).sort((a, b) => b.gain.points - a.gain.points ||
        b.pair.after.score.total - a.pair.after.score.total || a.pair.step - b.pair.step);
    const available = items.filter(x => allowed(x.pair.step));
    const focus = available.filter(x => x.focus).sort(byPriority);
    const choices = focus.slice(0, adviceRules.limit);
    // With no clear priority, offer just one low-pressure check. A topic
    // missing from the latest period is never treated as zero accuracy.
    if (!choices.length && available.length) {
        const current = available.filter(x => x.pair.after.score.total);
        const candidates = current.length ? current : available;
        // If there is no current evidence at all, use the earlier results
        // only to choose a check-in, never to assert an ongoing difficulty.
        const past = (x) => {
            const { before } = x.pair;
            return enough(before) ? (before.score.total - before.score.solo) / before.score.total : 0;
        };
        // For equally secure topics, offer the one practised less often.
        // Completing a perfect check should not keep it first indefinitely.
        const checkOrder = (a, b) => {
            if (!current.length)
                return past(b) - past(a) || a.pair.step - b.pair.step;
            const x = a.pair.after, y = b.pair.after;
            if (a.reason === 'keep' && b.reason === 'keep') {
                return b.priority - a.priority || x.active - y.active || x.score.total - y.score.total || a.pair.step - b.pair.step;
            }
            if (a.reason === 'keep' || b.reason === 'keep')
                return a.reason === 'keep' ? -1 : 1;
            return byPriority(a, b);
        };
        choices.push([...candidates].sort(checkOrder)[0]);
    }
    return { items, gains, choices, focus };
}
