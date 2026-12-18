import { adviceRules, reviewPlan } from './advice.js';
import { deltaLabel, measureLabel } from './compare.js';
import { shortUnit } from './modes.js';
import { button as b, svg } from './ui.js';
// Keep each prompt in step with the calculation shown in the child's hint.
const prompts = [
    '５個のうち２個を隠して「何個見えるかな？」',
    '「７とあといくつで10になるかな？」指を使って確かめましょう。',
    '「３個と４個を合わせると、いくつかな？」',
    '「９個から３個取ったら、いくつ残るかな？」',
    '「６から０を引くと？ ６から６を引くと？」２つの違いを確かめましょう。',
    '「４＋３−２の、最初の４＋３はいくつ？」途中の答えを声に出してみましょう。',
    '「８＋５で、８を10にするには５からいくつもらう？ 残りはいくつ？」',
    '「13−６で、まず10から６を引くといくつ？ 残りの３を足すと？」',
    '「20＋40は、10のたばがいくつになるかな？」',
    '「38は10のたばがいくつと、ばらがいくつ？ ばらから８を引くと？」'
];
const flags = { mistakes: '重点復習', hints: 'ヒントなしに挑戦', decline: 'もう一度練習',
    sample: 'まずは確認', partial: 'まずは確認', gap: '思い出す練習', keep: '定着の確認' };
function signalText(item, signal) {
    const { before, after } = item.pair, { metric, points } = signal;
    const label = metric === 'solo' ? 'ヒントなしの初回正解率' : '正答率';
    const rates = `${measureLabel(before, metric)} → ${measureLabel(after, metric)}`;
    return `${label} <span class="advice-values"><span>${rates}</span><span>（${deltaLabel(points, metric)}）</span></span>`;
}
function evidence(item) {
    const { before, after } = item.pair;
    const { total, correct, solo } = after.score;
    const drop = item.decline ? `<span class="advice-drop">${signalText(item, item.decline)}</span>` : '';
    switch (item.reason) {
        case 'mistakes': return drop + `今回は${total}問中${total - correct}問で１回目に間違えました。`;
        case 'hints': {
            const hits = correct === total ? total + '問すべて' : total + '問中' + correct + '問';
            return drop + `今回は${hits}で１回目に正解し、うち${correct - solo}問でヒントを使いました。`;
        }
        case 'decline': return drop + `今回は${total}問に答えました。次の５問で解き方を確かめましょう。`;
        case 'sample': return `今回の解答は${total}問です。まず５問解いて、様子を見ましょう。`;
        case 'partial': return '今回の内訳は一部しか残っていません。５問で今の解き方を確かめましょう。';
        case 'gap': return `前の期間に${before.score.total}問の記録があり、今回は解答がありません。５問で思い出してみましょう。`;
        case 'keep': return `今回は${solo === total ? total + '問すべて' : total + '問中' + solo + '問'}で、ヒントなしで１回目に正解しました。少し日をあけて、もう一度試してみましょう。`;
    }
}
export function drillButton(step) {
    return b('drill-unit-' + step, svg('play') + '５問復習', 'study-go advice-go', `aria-label="${shortUnit(step)}を５問復習"`);
}
function recommendation(item, interactive, compact = false) {
    const { step } = item.pair;
    return `<div class="advice-choice">
    <div class="advice-reason"><div class="advice-title">
      <span class="advice-tag${item.focus ? ' priority' : ''}">${flags[item.reason]}</span>
      <strong>${shortUnit(step)}</strong></div>
      <p>${evidence(item)}</p>
      ${compact ? '' : `<p class="advice-prompt"><b>${item.reason === 'hints' ? 'まずは見守り、迷ったら' : '声かけの例'}</b>${prompts[step]}</p>`}
    </div>
    ${interactive ? drillButton(step) : ''}
  </div>`;
}
function progress(plan, compact = false) {
    if (!plan.gains.length)
        return '';
    const lines = (items) => `<ul>${items.map(item => `<li><strong>${shortUnit(item.pair.step)}</strong>
      <span>${signalText(item, item.gain)}</span></li>`).join('')}</ul>`;
    const rest = plan.gains.slice(2);
    return `<div class="advice-gains"><b>${svg('trend')}伸びている単元</b>
    <div>${lines(plan.gains.slice(0, compact ? 1 : 2))}
      ${!compact && rest.length ? `<details class="more-gains"><summary>ほかに伸びた${rest.length}単元</summary>${lines(rest)}</details>` : ''}
    </div>
  </div>`;
}
function unavailable(plan) {
    return plan.items.length ? '練習範囲の上限内に、復習できる単元がありません。' :
        '直近２週間に集計できる解答がありません。ほかの期間を選ぶか、新しく問題に答えると、記録に応じて復習する単元を提案します。';
}
export function weeklyAdvice(c, allowed) {
    const plan = reviewPlan(c, -1, allowed), first = plan.choices[0];
    return `<div class="family-advice weekly-advice" aria-labelledby="weekly-title" role="group">
    <div class="advice-heading"><h3 id="weekly-title">${svg('bulb')}復習アドバイス</h3><small>前の１週間 → 直近１週間</small></div>
    ${first ? recommendation(first, true, true) : `<p>${unavailable(plan)}</p>`}
    ${progress(plan, true)}
    ${b('advice', '比較とアドバイスを見る' + svg('next'), 'open-advice')}
  </div>`;
}
export function advicePanel(plan, interactive) {
    if (!plan.items.length)
        return '';
    const [first, ...others] = plan.choices;
    const { minimum, growth, drop, correct, solo, limit } = adviceRules;
    const limited = !plan.items.some(x => x.comparable);
    return `<div class="family-advice" role="group" aria-labelledby="advice-title">
    <div class="advice-heading"><h3 id="advice-title">${svg('bulb')}復習アドバイス</h3>
    ${plan.focus.length > 1 ? `<small>おすすめ順に${plan.choices.length}単元</small>` : ''}</div>
    ${progress(plan)}
    ${first ? recommendation(first, interactive) : `<p>${unavailable(plan)}</p>`}
    ${others.length ? `<details class="other-advice"><summary>ほかのおすすめ　${others.length}単元</summary>
      ${others.map(item => recommendation(item, interactive)).join('')}</details>` : ''}
    ${limited ? `<p class="advice-limit">伸びや低下は、両方の期間に同じ単元で各${minimum}問以上の解答があり、記録がそろったときに判定します。</p>` : ''}
    <details class="advice-rule"><summary>おすすめの選び方</summary>
      <p>選んだ期間の解答だけを使います。両方に各${minimum}問以上あり、正答率かヒントなしの初回正解率が${growth}ポイント以上上がった単元を「伸びている単元」として、伸びの大きい順に紹介します。</p>
      <p>今回${minimum}問以上で、正答率が${correct}％未満かヒントなしが${solo}％未満なら復習の候補です。どちらかが${drop}ポイント以上下がり、今回その指標で初回正解に含まれない問題が２問以上ある場合も候補です。</p>
      <p>初回の間違いをヒントありの初回正解の２倍に数え、全解答に占める割合と低下幅で順番を決めます。練習範囲の上限内で最大${limit}単元です。候補がないときは、記録のある単元から確認用に１つ提案します。定着を確認する単元の成績が同じなら、練習の少なかった方を優先します。</p>
      <p>解答が少ない場合や記録が一部しかない場合は、伸びや低下の判定を控えます。解答数や学習日数が減っただけで復習の優先度を上げることはありません。</p>
    </details>
  </div>`;
}
