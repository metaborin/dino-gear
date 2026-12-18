import { choose, levels, range, shuffle } from './math.js';
// Approximate dates inside a Japanese school year (April through March).
// The publisher specifies teaching periods. The exact days below are our
// estimates for practice, not deadlines or a claim about a particular class.
// Tokyo Shoseki, 新編 新しい算数 1年, 2024-02, units 1, 3, 4, 9, 11, 13 and 14.
// https://ten.tokyo-shoseki.co.jp/text/shou/sansu/data/sansu_keikaku_saian_1_20240131.pdf
export const schoolPlan = [
    [4, 1], // Up to 5, also available as preparation before classes start
    [5, 10], // Up to 10
    [6, 1], // Addition up to 10
    [6, 15], // Subtraction up to 10
    [6, 25], // Both operations with zero
    [9, 21], // Three operands
    [10, 15], // Carry
    [11, 20], // Borrow
    [1, 25], // Multiples of ten
    [2, 1] // Two digits +/- one digit
];
export function localDay(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function dateLabel(day) {
    return Number(day.slice(5, 7)) + '月' + Number(day.slice(8, 10)) + '日';
}
const offset = (month, day) => ((month + 8) % 12) * 100 + day;
export function schoolLimit(date = localDay(), familyLimit = levels.length - 1) {
    const today = offset(Number(date.slice(5, 7)), Number(date.slice(8, 10)));
    let last = 0;
    for (const [step, [month, day]] of schoolPlan.entries()) {
        if (today < offset(month, day))
            break;
        last = step;
    }
    return Math.min(last, familyLimit);
}
// Sample topics first so a large bank (three operands, for example) cannot
// overwhelm the small ones. A review takes ONE of that topic's slots. Each
// cycle visits a topic at most once. Randomize the order within each cycle.
export function mixQuestions(limit, random, previous, review, gentle = false) {
    const picked = [];
    const topics = range(limit + 1);
    while (picked.length < 5) {
        const n = Math.min(5 - picked.length, topics.length);
        const includeReview = !picked.length && review && review.step <= limit;
        const group = includeReview ?
            shuffle([review.step, ...shuffle(topics.filter(s => s !== review.step), random).slice(0, n - 1)], random) :
            shuffle([...topics], random);
        if (group.length > 1 && group[0] === picked.at(-1)?.step)
            [group[0], group[1]] = [group[1], group[0]];
        for (const step of group.slice(0, n)) {
            const q = includeReview && review.step === step ? review : choose(step, picked, random, gentle, false, undefined, previous);
            picked.push(q);
        }
    }
    return picked;
}
