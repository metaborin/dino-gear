import { dateLabel } from './calendar.js';
import { shortUnit } from './modes.js';
import { weekday } from './period.js';
import { planLink, planReport } from './planView.js';
import { button as b, svg } from './ui.js';
// Concrete, short goals for the family. Repeated visits to the same
// topic change the prompt, while the lesson stays within that topic.
const goals = [
    '５までの数を２つに分ける', '10までの数を２つに分ける',
    '２つの数を合わせる', 'いくつ残るかを考える',
    '０を足すとき、引くときを比べる', '最初の２つの数から計算する',
    '先に10をつくってから足す', '先に10から引いて、残りを足す',
    '10のたばがいくつか考える', '10のたばとばらに分ける'
];
const nextGoals = [
    '指を折って残りを数える', '２つを合わせて元の数に戻す',
    '大きい数から続けて数える', '引いた数を足して答えを確かめる',
    '同じ数を引くとどうなるか考える', '途中の答えを声に出す',
    '足す数をどう分けたかを言う', '10から引いた答えを声に出す',
    'たばの数を元の数に戻す', '十の位が変わるか確かめる'
];
const followUps = ['ヒントを開く前に考える', '答えをもう一度確かめる',
    '図を思い浮かべて解く', '解き方を家族に説明する', '５問で仕上げの確認をする'];
function aim(row) {
    if (row.visit === 1)
        return nextGoals[row.step];
    if (row.visit >= 2)
        return followUps[row.visit - 2];
    return goals[row.step];
}
function remaining(w) {
    return 5 - (w.pending?.results.length ?? 0);
}
export function todayButton(w) {
    const { today, pending, done } = w;
    const name = shortUnit(today);
    const action = pending ? (done ? 'つづき' : 'あと ' + remaining(w) + 'もん') : done ? 'もう５もん' : '５もん';
    const label = 'きょうのふくしゅう';
    const state = done ? 'できた！' : pending ? 'つづき' : '';
    const desc = [label, name, state, action].filter(Boolean).join('　');
    return b('today', `<span class="today-symbol">${svg(done ? 'check' : 'calendar')}</span>
    <span class="today-caption"><b>${label}</b><small>${name}</small></span>
    <span class="today-action">${state ? `<small>${state}</small>` : ''}${action}</span>${svg('next')}`, 'today-start' + (done ? ' cleared' : ''), `aria-label="${desc}"`);
}
const compactDate = (date) => Number(date.slice(5, 7)) + '/' + Number(date.slice(8));
function overview(w) {
    if (w.first)
        return 'まずは５までの数を確かめます。「おまかせ」などでほかの単元にも取り組むと、計画に加わります。';
    const units = new Set(w.days.map(d => d.step));
    if (units.size === 1)
        return '今は１単元です。練習した単元が増えると、予定に加わります。';
    const focus = w.advice.choices[0];
    if (focus?.focus) {
        const step = focus.pair.step, n = w.days.filter(d => d.step === step).length;
        if (n >= 2)
            return `「${shortUnit(step)}」を週${n}日、間をあけて復習します。${focus.reason === 'hints' ? '最初はヒントを出さずに見守りましょう。' : 'ほかの日は別の単元を練習します。'}`;
    }
    return `練習した${units.size}単元を順に取り上げて、解き方を覚えているか確かめます。`;
}
export function weekPanel(w, filter) {
    if (filter?.open)
        return planReport(w, filter);
    const { today, days, done, pending } = w;
    const from = days[0].date, to = days.at(-1).date;
    const earned = w.log.days.find(d => d.date === from && d.done && d.step !== today);
    const action = pending ? (done ? '追加の続き' : '続きから') : done ? 'もう５問' : '今日の５問';
    const status = done ? '５問達成' : pending ? `あと${remaining(w)}問` : '';
    const rows = days.map((row, i) => {
        const { date, step, assessment } = row;
        const mark = row.carry ? `<span class="week-carry">${row.carry.weak ? '再練習' : row.carry.earlier ? '前回分' : '前週分'}</span>` :
            assessment?.focus && step === w.advice.choices[0]?.pair.step ? '<span class="week-priority">重点</span>' : '';
        const focus = i === 0 ? `<div class="week-start">${status ? `<span>${done ? svg('check') : ''}${status}</span>` : ''}
      ${b('today', svg('play') + action, 'study-go', `aria-label="今日の復習　${shortUnit(today)}　${action}"`)}</div>` : '';
        return `<li${i === 0 ? ' aria-current="date"' : ''}>
      <time datetime="${date}"><span>${compactDate(date)}（${weekday(date)}）</span>${i === 0 ? '<b>今日</b>' : ''}</time>
      <div class="week-unit"><strong>${shortUnit(step)}</strong>${mark}</div>
      <span class="week-aim">${aim(row)}</span>${focus}
    </li>`;
    }).join('');
    return `<div class="week-plan" id="weekplan" role="group" aria-labelledby="week-title">
    <div class="week-head"><h3 id="week-title" tabindex="-1">${svg('calendar')}１週間の復習計画</h3>
      <span>${dateLabel(from)}〜${dateLabel(to)}<b>１日５問</b></span></div>
    ${planLink(w)}
    ${earned ? `<p>今日は変更前の「${shortUnit(earned.step)}」で達成済みです。変更後の単元は追加で練習できます。</p>` : ''}
    <p>${overview(w)}</p>
    ${days.some(d => d.carry) ? `<p class="carry-hint">${[
        days.some(d => d.carry && !d.carry.weak && !d.carry.earlier) ? '「前週分」は前の週に取り組めなかった単元です。' : '',
        days.some(d => d.carry?.earlier && !d.carry.weak) ? '「前回分」はお休みの前に取り組めなかった単元です。' : '',
        days.some(d => d.carry?.weak) ? '「再練習」は復習しても難しかった単元です。' : ''
    ].join('')}</p>` : ''}
    <ol>${rows}</ol>
    <details class="week-explain"><summary>計画の立て方と使い方</summary>
      <p>ホームの「きょうのふくしゅう」で、今日の単元を５問練習できます。同じ単元の復習が途中なら、続きから始めます。今日の単元の復習を５問終えると、今日の分が達成になります。達成後も、もう５問練習できます。</p>
      <p>直近１週間とその前の１週間のアドバイスから、優先度の高い単元に多くの日を配分します。空いた日は、練習範囲の上限内で、これまでに取り組んだ単元を確認します。</p>
      <p>端末の日付に合わせて今日から７日間を表示します。グラフは最初の計画から７日ずつ区切ります。取り組みや上限の変更に応じて予定を見直します。休んだ日の分が翌日に増えることはありません。</p>
    </details>
  </div>`;
}
