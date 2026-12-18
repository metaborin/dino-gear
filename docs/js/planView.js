import { adviceRules } from './advice.js';
import { dateLabel } from './calendar.js';
import { carryFrom } from './carry.js';
import { shortUnit } from './modes.js';
import { shift, weekday } from './period.js';
import { block, planBlocks, weekStart, withForecast } from './planLog.js';
import { rate } from './study.js';
import { change, changeLabel } from './trends.js';
import { button as b, disabled, svg } from './ui.js';
export const initialPlanFilter = () => ({ open: false, index: 0, metric: 'correct' });
const short = (date) => Number(date.slice(5, 7)) + '/' + Number(date.slice(8));
const interval = (w) => w.from.slice(0, 4) + '/' + short(w.from) + '〜' +
    (w.from.slice(0, 4) === w.to.slice(0, 4) ? '' : w.to.slice(0, 4) + '/') + short(w.to);
const ratio = (w) => w.done + ' / ' + w.rows.length + '日';
const pct = (w) => w.percent === undefined ? '—' : w.percent + '%';
export function planLink(w) {
    const day = w.snapshot.day, log = withForecast(w.log, w.snapshot);
    const current = block(log, weekStart(log.start, day), day);
    return b('planstats-open', svg('chart') + `<span class="plan-link-text">
    <b>達成率と正答率のグラフ</b><small>集計　${short(current.from)}〜${short(current.to)}　${ratio(current)}</small>
    </span><span class="plan-link-total"><strong>${pct(current)}</strong>
      <span aria-hidden="true"><i style="width:${current.percent ?? 0}%"></i></span></span>${svg('next')}`, 'plan-link');
}
function navigator(weeks, index) {
    if (weeks.length === 1)
        return `<p class="plan-period">${interval(weeks[0])}</p>`;
    return `<div class="plan-navigate">
    ${b('planstats-older', svg('back') + '前の週', '', disabled(index === weeks.length - 1))}
    <select id="plan-range" aria-label="表示する復習計画の週">${weeks.map((w, i) => `<option value="${i}"${index === i ? ' selected' : ''}>${interval(w)}</option>`).join('')}</select>
    ${b('planstats-newer', '次の週' + svg('next'), '', disabled(!index))}
  </div>`;
}
// Dates ahead, the current unfinished day and unknown assignments never
// use the same visual or spoken status as a missed day.
function completion(w, today) {
    const days = Array.from({ length: 7 }, (_, i) => {
        const d = shift(w.from, i), item = w.rows.find(r => r.date === d);
        const state = !item ? 'unknown' : d > today ? 'future' : item.done ? 'done' : d === today ? 'today' : 'missed';
        const title = { unknown: '記録なし', future: '予定', today: '今日', done: '達成', missed: '未達成' }[state];
        const symbol = { unknown: '—', future: '・', today: '今', done: svg('check'), missed: '△' }[state];
        const text = short(d) + '（' + weekday(d) + '）';
        return { state, title, symbol, text, day: d, step: item?.step };
    });
    const current = w.to >= today;
    const progress = current ? `今日までの予定 ${w.due}日中${w.done}日達成` : `計画のある${w.rows.length}日のうち${w.done}日達成`;
    return `<div class="plan-completion">
    <div class="plan-score"><h4>計画の達成率</h4><div><strong>${pct(w)}</strong><b>${ratio(w)}</b></div>
     <span class="plan-meter" aria-hidden="true"><i style="width:${w.percent ?? 0}%"></i></span>
     <p>${progress}</p></div>
    <div class="plan-dates" role="group" aria-label="日ごとの達成状況">${days.map(d => `<span class="day-${d.state}" role="img" aria-label="${d.text} ${d.step === undefined ? '' : shortUnit(d.step)} ${d.title}"${d.day === today ? ' aria-current="date"' : ''}>
      <small>${Number(d.day.slice(8))}${weekday(d.day)}</small><i>${d.symbol}</i><b>${d.state === 'unknown' ? 'なし' : d.title}</b></span>`).join('')}</div>
    </div>
    <details class="plan-day-list"><summary>日付ごとの単元と達成状況</summary>
    ${days.map(d => `<div><span>${d.text}</span><b>${d.step === undefined ? '—' : shortUnit(d.step)}</b><span>${d.title}</span></div>`).join('')}
    </details>`;
}
function trend(weeks, index) {
    if (weeks.length === 1)
        return '<p class="plan-note-small">次の週から、週ごとの達成率を棒グラフで比較できます。</p>';
    const end = Math.min(weeks.length, Math.max(6, index + 3));
    const start = Math.max(0, end - 6);
    const shown = weeks.slice(start, end).reverse();
    return `<div class="plan-trend"><h4>週ごとの達成率</h4>
    <div role="group" aria-label="棒を選ぶとその週を表示">${shown.map((w, i) => {
        const j = end - 1 - i;
        return b('planstats-week-' + j, `<strong>${pct(w)}</strong><span class="plan-column"><i style="height:${w.percent ?? 0}%"></i></span>
        <small>${short(w.from)}〜</small>`, '', `aria-pressed="${j === index}" aria-label="${interval(w)}　達成率 ${pct(w)}　${ratio(w)}"`);
    }).join('')}</div></div>`;
}
function accuracyRow(u, metric) {
    const { before, after, score } = u;
    const delta = before && after ? change({ before, after }, metric) : undefined;
    const badge = delta === undefined ? '' : `<span class="plan-diff ${delta > 0 ? 'up' : delta < 0 ? 'down' : 'same'}">${changeLabel(delta)}</span>`;
    const line = (s, label, kind) => `<div class="plan-rate ${kind}">
    <span>${label}</span><span class="plan-track" aria-hidden="true">${s.total ? `<i style="width:${100 * s[metric] / s.total}%"></i>` : ''}</span>
    <b>${rate(s, metric, true)}</b><span>${s.total ? s[metric] + ' / ' + s.total + '問' : '記録なし'}</span></div>`;
    const pair = before && after ? line(before, '復習前', 'before') + line(after, '復習後', 'after') : '';
    const message = u.partial ? pair ? '更新前の内訳がないため、更新後に記録できた復習分だけを比べています。' :
        '更新前の内訳がそろわないため、前後の比較はできません。' :
        !score.total ? u.done ? '見本だけの問題には正答率がありません。' : u.missed ? 'この週は、この単元の５問復習の完了記録がありません。' : '５問の復習を終えると表示します。' :
            !before?.total ? '復習前の解答がないため、復習後の値だけを表示します。' : '';
    const result = score.total ? `<span>復習分 ${score[metric]} / ${score.total}問（${rate(score, metric, true)}）</span>` : '';
    return `<div class="plan-unit-result">
     <div class="plan-unit-head"><h5>${shortUnit(u.step)}</h5>${badge}</div>
     <div class="plan-unit-caption"><span>${u.planned}日中${u.done}日達成</span>${result}</div>
     ${pair}${message ? `<p>${message}</p>` : ''}
    </div>`;
}
function following(log, w, limit, today) {
    const next = shift(w.to, 1), last = shift(next, 6);
    const candidates = carryFrom(w.units);
    const rows = log.days.filter(d => d.date >= next).slice(0, 7);
    const resumed = rows.some(d => d.date > last);
    const range = resumed ? '再開後の計画　' + dateLabel(rows[0].date) + '〜' + dateLabel(rows.at(-1).date) :
        dateLabel(next) + '〜' + dateLabel(last);
    const notes = candidates.map(c => {
        const u = w.units.find(x => x.step === c.step);
        const why = [c.missed ? c.missed + '日未達成' : '',
            c.weak ? '復習分の正答率 ' + rate(u.score, 'correct', true) : '',
            c.weak ? 'ヒントなし ' + rate(u.score, 'solo', true) : '']
            .filter(Boolean).map(text => `<span>${text}</span>`).join('');
        const dates = rows.filter(d => d.step === c.step);
        const when = dates.length ? '計画日　' + dates.map(d => `<span>${short(d.date)}</span>`).join('、') :
            last < today && !resumed ? '予定の記録なし' : c.step > limit ? '練習範囲の上限外' : '翌週に追加予定';
        return `<div><b>${shortUnit(c.step)}</b><span class="plan-reasons">${why}</span><strong>${when}</strong></div>`;
    }).join('');
    return `<div class="plan-next"><h4>${svg('calendar')}翌週への引き継ぎ</h4>
   <p>${range}${today <= w.to ? 'の予定は、この週の結果に応じて変わります。' : ''}</p>
   ${notes || '<p>引き継ぐ単元はありません。今日とこれからの日は未達成に数えません。</p>'}</div>`;
}
export function planReport(week, filter) {
    const today = week.snapshot.day, log = withForecast(week.log, week.snapshot);
    const weeks = planBlocks(log, today);
    const index = Math.min(Math.max(0, filter.index), weeks.length - 1);
    const w = weeks[index], metric = filter.metric;
    const switcher = (key, title) => b('planstats-' + key, title, '', `aria-pressed="${key === metric}"`);
    return `<div id="weekplan" class="plan-report" role="group" aria-labelledby="week-title">
    <div class="plan-report-head"><h3 id="week-title" tabindex="-1">${svg('chart')}達成率と正答率のグラフ</h3>
     ${b('planstats-close', svg('back') + '予定に戻る', 'plan-back')}</div>
    ${navigator(weeks, index)}
    ${!week.log.days.length ? '<p class="plan-note-small">今は仮の予定です。「きょうのふくしゅう」を始めると、今日からの記録が残ります。</p>' : ''}
    <div id="plan-overview">${completion(w, today)}</div>
    ${trend(weeks, index)}
    <p class="plan-note-small">達成率は予定した日数のうち、その日の単元の５問復習を終えた日数の割合です。１日に何度復習しても達成は１日分です。${w.rows.length < 7 ? '予定の記録がない日は計算に含めません。' : ''}</p>
    ${following(log, w, week.limit, today)}
    <div class="plan-changes">
      <h4>単元ごとの正答率の変化</h4>
      <div class="plan-measures" role="group" aria-label="復習前後を比べる指標">${switcher('correct', '正答率')}${switcher('solo', 'ヒントなし')}</div>
      <p class="plan-note-small">${metric === 'correct' ? 'ヒントを使った場合も含め、１回目に正解した割合です。' : '全解答のうちヒントを使わずに１回目に正解した割合です。'}「復習後」は復習前の累計に、この週の計画に沿った復習分だけを加えた値です。</p>
      ${w.units.map(u => accuracyRow(u, metric)).join('')}
    </div>
    <details class="plan-help"><summary>記録と翌週の計画について</summary>
      <p>最初に計画を保存した日を起点に７日ずつ区切ります。ホームと予定表は、今日から先の７日間を表示します。</p>
      <p>各単元の「復習前」は、この週で初めてその単元の計画に沿った復習を終える直前の累計です。追加で終えた同じ日の同じ単元の復習は含め、ほかの練習、その場での解き直し、解答せずに見本だけを見た問題は除きます。差は丸める前に計算します。</p>
      <p>予定の日に５問を終えられなかった単元は、練習範囲の上限内で翌週に入れます。この週の復習で${adviceRules.minimum}問以上に答え、正答率が${adviceRules.correct}％未満か、ヒントなしの初回正解率が${adviceRules.solo}％未満だった単元も対象です。予定は１日５問のままです。次の計画がないまま日が過ぎたときは、再開後の予定に入れます。</p>
      <p>更新前の分は、残っている予定と達成印だけを引き継ぎます。記録のない以前の週は表示しません。</p>
    </details>
    ${b('planstats-close', svg('back') + '今日からの予定に戻る', 'plan-return')}
  </div>`;
}
