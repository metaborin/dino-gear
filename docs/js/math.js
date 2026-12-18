/** Every screen, including hints and voice, uses these same operands. */
export const levels = [
    ['01', 'いくつと いくつ（５まで）', '５ は ２ と □'],
    ['01', 'いくつと いくつ（10まで）', '９ は ６ と □'],
    ['02', 'たしざん', '３ ＋ ４'],
    ['03', 'ひきざん', '９ − ３'],
    ['04', '０の けいさん', '６ − ６'],
    ['05', '３つの かず', '４ ＋ ３ − ２'],
    ['06', 'くりあがり', '８ ＋ ５'],
    ['07', 'くりさがり', '13 − ６'],
    ['08', '10ずつの けいさん', '20 ＋ 40'],
    ['08', 'おおきい かず', '38 − ８']
];
export const range = (n) => Array.from({ length: n }, (_, i) => i);
export function pick(items, random = Math.random) {
    if (!items.length)
        throw Error('No candidates');
    return items[Math.floor(random() * items.length)];
}
export function shuffle(items, random) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}
export const firstValue = (p) => p.op === '＋' ? p.a + p.b : p.a - p.b;
export function answer(p) {
    const n = firstValue(p);
    return p.c === undefined ? n : p.last === '＋' ? n + p.c : n - p.c;
}
export function expression(p) {
    if (p.op === 'は')
        return `${p.a} は ${p.b} と`;
    return `${p.a}${p.op}${p.b}${p.last || ''}${p.c ?? ''}`;
}
export function equation(p, show = true) {
    return expression(p) + (p.op === 'は' ? ' ' : '＝') + (show ? answer(p) : '□');
}
const numbers = ['ぜろ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
export function sayNumber(n) {
    if (n < 10)
        return numbers[n];
    if (n === 100)
        return 'ひゃく';
    return (n < 20 ? '' : numbers[Math.floor(n / 10)]) + 'じゅう' + (n % 10 ? numbers[n % 10] : '');
}
const spoken = (op) => op === '＋' ? ' たす ' : ' ひく ';
export function reading(p, show = false) {
    const a = sayNumber(p.a), b = sayNumber(p.b);
    const tail = show ? sayNumber(answer(p)) + '。' : 'いくつ？';
    if (p.op === 'は')
        return `${a} は ${b} と ${tail}`;
    const third = p.last ? spoken(p.last) + sayNumber(p.c) : '';
    return a + spoken(p.op) + b + third + ' は ' + tail;
}
const bank = levels.map(() => []);
for (let a = 1; a <= 10; a++) {
    for (let b = 1; b <= 9; b++) {
        if (b < a) {
            const step = a <= 5 ? 0 : 1;
            bank[step].push({ step, a, b, op: 'は' });
            bank[3].push({ step: 3, a, b, op: '−' });
        }
        if (a === 10)
            continue;
        const step = a + b <= 10 ? 2 : 6;
        bank[step].push({ step, a, b, op: '＋' });
        if (step === 6)
            bank[7].push({ step: 7, a: a + b, b, op: '−' });
        for (let c = 1; c <= 9; c++) {
            for (const op of ['＋', '−'])
                for (const last of ['＋', '−']) {
                    const p = { step: 5, a, b, c, op, last };
                    if (firstValue(p) >= 0 && firstValue(p) <= 10 && answer(p) >= 0 && answer(p) <= 10)
                        bank[5].push(p);
                }
        }
    }
    bank[4].push({ step: 4, a: 0, b: a, op: '＋' }, { step: 4, a, b: 0, op: '＋' }, { step: 4, a, b: 0, op: '−' }, { step: 4, a, b: a, op: '−' });
    for (let b = 1; b <= 10; b++) {
        if (a + b <= 10)
            bank[8].push({ step: 8, a: a * 10, b: b * 10, op: '＋' });
        if (a >= b)
            bank[8].push({ step: 8, a: a * 10, b: b * 10, op: '−' });
    }
}
for (let a = 10; a < 100; a++)
    for (let b = 1; b <= 9; b++) {
        if (a % 10 + b <= 9)
            bank[9].push({ step: 9, a, b, op: '＋' });
        if (a % 10 - b >= 0)
            bank[9].push({ step: 9, a, b, op: '−' });
    }
const table = bank.map(group => new Map(group.map(p => [expression(p), p])));
export function validProblem(p) {
    if (!p || typeof p !== 'object')
        return false;
    const ref = table[p.step]?.get(expression(p));
    return !!ref && ['a', 'b', 'c', 'op', 'last', 'step'].every(k => ref[k] === p[k]);
}
export function pool(step, gentle = false, intro = false) {
    if (step === 5 && intro)
        return bank[5].filter(p => p.op === '＋' && p.last === '＋');
    if (!gentle || step < 2 || step === 4)
        return bank[step];
    return bank[step].filter(p => {
        switch (step) {
            case 2: return answer(p) <= 7;
            case 3: return p.a <= 7;
            case 5: return p.a <= 5 && p.b <= 5 && p.c <= 4;
            case 6: return p.a >= 7 && answer(p) <= 13;
            case 7: return p.a <= 13;
            case 8: return p.a <= 50 && p.b <= 40;
            default: return p.a < 30;
        }
    });
}
export function options(p, random = Math.random) {
    if (p.op !== 'は')
        return [];
    const correct = answer(p);
    const lower = Math.max(1, Math.min(correct - 1, p.step === 0 ? 2 : 7));
    return shuffle([lower, lower + 1, lower + 2], random);
}
export function warmup(step, random) {
    if (step === 6)
        return pick(bank[2].filter(p => answer(p) === 10), random);
    if (step === 7)
        return pick(bank[3].filter(p => p.a === 10), random);
}
/** Reserve question 5 until help on Q2–4 is known. */
export function choose(step, used, random, gentle = false, intro = false, near, previous = []) {
    const keys = new Set(used.map(expression));
    const left = pool(step, gentle, intro).filter(p => !keys.has(expression(p)));
    if (!near) {
        // Vary consecutive sets without suppressing targeted review or transfer questions.
        const recent = new Set(previous.map(r => expression(r.problem)));
        const fresh = left.filter(p => !recent.has(expression(p)));
        return pick(fresh.length ? fresh : left, random);
    }
    const distance = (p) => (p.op === near.op && p.last === near.last ? 0 : 800)
        + (p.a === near.a ? 0 : 300) + Math.abs(p.a - near.a) + Math.abs(p.b - near.b)
        + Math.abs((p.c || 0) - (near.c || 0));
    const scores = left.map(distance);
    const best = Math.min(...scores);
    return pick(left.filter((_, i) => scores[i] === best), random);
}
