import { daysSinceStart, localDay, schoolLimit } from './calendar.js';
import { choose, range, shuffle } from './math.js';
// Reviews are in order of the last attempt. An unresolved miss takes precedence
// over a voluntary hint. Retrying moves a problem to the back of its group.
export function mixReview(reviews, limit) {
    const eligible = reviews.filter(r => r.problem.step <= limit);
    return eligible.find(r => r.wrong) ?? eligible.find(r => r.priority === 'model') ?? eligible[0];
}
// Use the question's own topic, never the highest topic allowed in a report.
// An unassisted answer discounts earlier evidence. The old notebook did not
// distinguish a corrected mistake from opening a hint, so treat it gently.
function difficulty({ outcome, wrong }) {
    if (outcome === 'self')
        return 0;
    if (wrong)
        return outcome === 'model' ? 1 : .8;
    if (outcome === 'model')
        return .65;
    return wrong === undefined ? .4 : .25;
}
export function practiceNeeds(reports, limit) {
    const needs = range(limit + 1).map(() => 0), seen = needs.slice();
    // Newest first, including focused practice. Eight successes completely
    // displace an earlier difficulty even if it is still in the 30-set log.
    for (const report of reports.slice(0, 30)) {
        for (let i = report.results.length - 1; i >= 0; i--) {
            const result = report.results[i], s = result.problem.step;
            if (s > limit || seen[s] >= 8)
                continue;
            needs[s] += .32 * .68 ** seen[s] * difficulty(result);
            seen[s]++;
        }
    }
    return needs;
}
// One thousand parts per set, or 200 per question. Keep the displayed
// tenths of a percent and the distribution actually sampled in lockstep.
const perQuestion = 200;
function shares(weights, reviewStep) {
    if (weights.length === 1)
        return [1000];
    const sum = weights.reduce((a, b) => a + b, 0);
    if (weights.length === 2) {
        // With no adjacent repeats the only possible splits are 3:2 and 2:3.
        const first = 400 + Math.round(perQuestion * weights[0] / sum);
        return [first, 1000 - first];
    }
    // Reserve an exact review if due, then distribute the other questions.
    // A smooth cap leaves even the hottest topic below two questions on
    // average. Solve for the common scale giving exactly five in total.
    function counts(scale) {
        return weights.map((w, s) => {
            const reserved = Number(s === reviewStep);
            return reserved + (2 - reserved) * w / (w + scale);
        });
    }
    let lo = 0, hi = sum;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (counts(mid).reduce((a, b) => a + b, 0) > 5)
            lo = mid;
        else
            hi = mid;
    }
    const raw = counts(hi).map(n => n * perQuestion);
    const rounded = raw.map(Math.floor);
    const left = 1000 - rounded.reduce((a, b) => a + b, 0);
    const order = range(weights.length).sort((a, b) => (raw[b] - rounded[b]) - (raw[a] - rounded[a]));
    for (const s of order.slice(0, left))
        rounded[s]++;
    return rounded;
}
export function mixPlan(p, day = localDay()) {
    const limit = schoolLimit(day, p.settings.limit);
    const review = mixReview(p.reviews, limit);
    const needs = practiceNeeds(p.reports, limit);
    // These are design parameters, not curriculum dates. The calendar bonus
    // halves every 40 days. The baseline keeps old material in the rotation.
    const weights = needs.map((need, step) => 1 + 24 * 2 ** (-daysSinceStart(day, step) / 40) + 16 * need);
    return { limit, review, needs, shares: shares(weights, review?.problem.step) };
}
export function mixTopics(plan, random) {
    // Systematic sampling: one random offset and five equally spaced points.
    // Each topic receives its expected count rounded either up or down. Shuffle
    // the intervals first to avoid coupling the same pairs of topics each time.
    const topics = [];
    let end = 0, point = Math.floor(random() * perQuestion);
    for (const s of shuffle(range(plan.shares.length), random)) {
        end += plan.shares[s];
        while (point < end) {
            topics.push(s);
            point += perQuestion;
        }
    }
    // Space repetitions out. A strict majority must go next or the remaining
    // copies cannot be separated. Otherwise any topic except the last is safe.
    const bag = shuffle(topics, random), ordered = [];
    while (bag.length) {
        const forced = bag.find(s => bag.filter(t => s === t).length * 2 > bag.length);
        const at = forced === undefined ? bag.findIndex(s => s !== ordered.at(-1)) : bag.indexOf(forced);
        ordered.push(bag.splice(at, 1)[0]);
    }
    return ordered;
}
export function mixQuestions(plan, random, previous, gentle = false) {
    let due = plan.review?.problem;
    // Reserve the expression as well as the topic: 10−10 belongs to two units.
    const used = due ? [due] : [];
    return mixTopics(plan, random).map(step => {
        if (due && step === due.step) {
            const review = due;
            due = undefined;
            return review;
        }
        const q = choose(step, used, random, gentle, false, undefined, previous);
        used.push(q);
        return q;
    });
}
