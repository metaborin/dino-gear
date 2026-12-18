import { answer, firstValue, range } from './math.js';
const count = (n, type) => range(n).map(() => type);
const pad = (cells) => cells.concat(count(10 - cells.length, 'empty'));
/** A 2 × 5 frame, shapes in transit and bundles of ten share one motion index. */
export function guide(p, requested = 0) {
    const { a, b, op, c, last } = p;
    const tens = p.step === 8;
    const extraTens = p.step === 9 ? Math.floor(a / 10) : 0;
    const first = tens ? a / 10 : extraTens ? a % 10 : a;
    const n = tens ? b / 10 : b;
    const taking = op === '−';
    const carry = p.step === 6, borrow = p.step === 7, split = op === 'は';
    const firstMoves = split ? a - b : carry ? 10 - a : n;
    const end = firstMoves + (c ?? 0);
    const step = Math.max(0, Math.min(end, requested));
    const moved = Math.min(step, firstMoves);
    const left = firstMoves - moved;
    const mid = firstValue(p), result = answer(p);
    const unit = tens ? 'たば' : 'こ';
    const takeNow = (c !== undefined && step >= firstMoves ? last : op) === '−';
    const action = split ? '１こ あける' : takeNow ? '１' + unit + ' とる' : '１' + unit + ' うごかす';
    let text = '', solve = '', box = [], outside = [];
    if (split) {
        box = [...count(b, 'circle'), ...count(moved, 'gem'), ...count(left, 'covered')];
        text = left ? `${a}この うち ${b}こは まる。のこりは？` : 'でてきたのは なんこ？';
        solve = `${b}と ${result}で ${a}に なるね。`;
    }
    else if (c !== undefined && step >= firstMoves) {
        const shifted = step - firstMoves;
        if (last === '＋') {
            box = [...count(mid, 'circle'), ...count(shifted, 'gem')];
            outside = count(c - shifted, 'gem');
        }
        else {
            box = [...count(mid - shifted, 'circle'), ...count(shifted, 'removed')];
        }
        text = step === end ? 'いまは いくつ？' :
            `${a}${op}${b}は ${mid}。つぎは ${mid}${last}${c}。`;
    }
    else if (carry) {
        box = [...count(a, 'circle'), ...count(moved, 'gem')];
        outside = count(n - moved, 'gem');
        text = left ? (step ? `あと ${left}こで 10だよ。` : '10に するには あと いくつ？') :
            `10と ${result - 10}で いくつ？`;
        solve = `${n}を ${firstMoves}と ${result - 10}に わけたよ。10と ${result - 10}で ${result}。`;
    }
    else if (borrow) {
        box = [...count(10 - moved, 'circle'), ...count(moved, 'removed')];
        outside = count(a - 10, 'gem');
        text = left ? (step ? `あと ${left}こ とろう。` : `10から ${n}こ とろう。`) :
            `のこりは ${10 - n}と ${a - 10}。いくつかな？`;
        solve = `10から ${n}こ とると ${10 - n}。${10 - n}と ${a - 10}で ${result}。`;
    }
    else {
        if (taking) {
            box = [...count(first - moved, 'circle'), ...count(moved, 'removed')];
            text = left ? `${first}${unit}から あと ${left}${unit} とろう。` :
                n === 0 ? '０こ とると どうなるかな？' :
                    'のこりは いくつ？';
            solve = `${a}から ${b} とると ${result}。`;
        }
        else {
            box = [...count(first, 'circle'), ...count(moved, 'gem')];
            outside = count(left, 'gem');
            text = left ? `あと ${left}${unit} はこに いれよう。` :
                b === 0 ? '０こ たすと どうなるかな？' : 'あわせて いくつ？';
            solve = `${a}と ${b}を あわせると ${result}。`;
        }
        if (tens) {
            text = left ? `10の たばを ${left}こ ${taking ? 'とろう。' : 'うごかそう。'}` : '10の たばが いくつ あるかな？';
            solve = `10が ${result / 10}こで ${result}。`;
        }
        if (extraTens) {
            text = left ? `ばらを あと ${left}こ ${taking ? 'とろう。' : 'いれよう。'}` : '10の たばと ばらを あわせよう。';
            solve = `10の たばが ${extraTens}こ。ばらが ${result % 10}こで ${result}。`;
        }
        if (c !== undefined)
            text = `まず ${a}${op}${b}を やろう。`;
    }
    // A correct answer can arrive before the hint reaches the second move.
    // Feedback and speech must always explain both operations in that case.
    if (c !== undefined)
        solve = `${a}${op}${b}は ${mid}。${mid}${last}${c}は ${result}。`;
    const parts = ['circle', 'gem', 'removed', 'covered'].map((kind, i) => {
        const k = box.filter(x => x === kind).length;
        if (kind === 'covered')
            return k ? 'まだ かくれているよ' : '';
        return k ? ['もとから', split ? 'みえた' : 'うごかした', 'とった'][i] + ' ' + k + unit : '';
    }).filter(Boolean);
    const label = [
        extraTens ? `10の たば ${extraTens}こ` : tens ? '１たばは 10' : '',
        'はこの なか', parts.join('、') || 'からっぽ', outside.length ? 'はこの そと ' + outside.length + unit : ''
    ].filter(Boolean).join('。');
    const next = step === end ? null :
        split ? { area: 'box', index: box.indexOf('covered') } :
            takeNow ? { area: 'box', index: box.lastIndexOf('circle') } :
                { area: 'outside', index: outside.length - 1 };
    return { box: pad(box), outside, step, end, action, text, solve, label, tens, extraTens, next };
}
export function suggestion(p) {
    if (p.op === 'は')
        return `「${p.a}こから ${p.b}こかくすと、いくつみえる？」と、おはじきなどで試してみてください。`;
    switch (p.step) {
        case 4: return '「０こってどういうことかな？」と、空の箱で確かめてみてください。';
        case 5: return '「はじめのふたつでいくつになった？」と、途中の数を一緒に確かめてみてください。';
        case 6: return `「${p.a}を10にするには、${p.b}からいくつもらう？」と聞いてみてください。`;
        case 7: return `「10から${p.b}をとると、いくつのこる？」と、残りの数に目を向けます。`;
        case 8:
        case 9: return '「10のたばはいくつ？ ばらはいくつ？」と分けて考えてみてください。';
        default: return p.op === '＋' ? '「いくつ増えたかな？」と、２種類の形に注目してみてください。' : '「いくつ取ったのかな？」と、図に残った跡を一緒に数えてみてください。';
    }
}
