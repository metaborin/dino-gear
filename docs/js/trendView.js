import { dateLabel } from './calendar.js';
import { levels } from './math.js';
import { shortUnit } from './modes.js';
import { canPractice, rate } from './study.js';
import { change, changeLabel, comparisons, historyOf, pageLength, pendingAnswers, trendLimit } from './trends.js';
import { button as b, disabled, svg } from './ui.js';
const metricTitle = (metric) => metric === 'solo' ? 'ヒントなしの初回正解率' : '正答率';
const shortDate = (day) => Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10));
const count = (s, m) => s[m] + ' / ' + s.total + '問';
const label = (s, m) => s.total ? rate(s, m, true) + '（' + count(s, m) + '）' : '記録なし';
// Keep same-day reviews distinct and usable with touch or a keyboard.
function orderOnDay(rows, index) {
    const day = rows[index].day;
    const onDay = rows.filter(r => r.day === day);
    return onDay.length > 1 ? (onDay.length - onDay.indexOf(rows[index])) + '回目' : '';
}
function dayTitle(rows, index) {
    const day = rows[index].day, order = orderOnDay(rows, index);
    return day.slice(0, 4) + '年' + dateLabel(day) + (order ? '　この日の' + order : '');
}
function shortChange(points) {
    if (points === undefined)
        return '—';
    if (!points)
        return '±0';
    const abs = Math.round(Math.abs(points) * 10) / 10;
    if (!abs)
        return points > 0 ? '微増' : '微減';
    return (points > 0 ? '+' : '−') + abs;
}
function bar(s, m, kind) {
    if (!s.total)
        return '<span class="chart-missing">—</span>';
    const level = s[m] * 100 / s.total;
    return `<span class="column ${kind}${level === 0 ? ' zero' : ''}" style="height:${level}%"></span>`;
}
// A range input can select any point in a long history without trying to
// hit individual dots. The left edge is oldest, storage is newest first.
function pointAt(rows, i, m) {
    const s = rows[i].after;
    return {
        x: 100 * (rows.length - 1 - i) / (rows.length - 1),
        y: 100 * s[m] / s.total,
        title: dayTitle(rows, i) + '　' + label(s, m)
    };
}
function timeline(rows, m, selected) {
    if (rows.length < 2)
        return '';
    const last = rows.length - 1;
    const dots = rows.map((r, i) => ({ x: 100 * (last - i) / last, y: 100 * r.after[m] / r.after.total })).reverse();
    const line = dots.map(d => d.x + ',' + (100 - d.y)).join(' ');
    const point = pointAt(rows, selected, m);
    const all = rows.length + '回';
    return `<div class="timeline ${m}">
    <div class="timeline-heading"><h3>${svg('trend')}復習後の推移 <small>${all}</small></h3>
      <span>${m === 'solo' ? 'ヒントなしの累計正答率' : '累計の正答率'}</span></div>
    <output for="review-cursor" class="timeline-value">${point.title}</output>
    <div class="timeline-plot" aria-hidden="true">
      ${[100, 50, 0].map(n => `<span class="gridline" style="bottom:${n}%"><i>${n}%</i></span>`).join('')}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon points="0,100 ${line} 100,100" fill="currentColor" opacity=".085"/>
        <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      </svg>
      ${dots.length <= 24 ? dots.map(d => `<i class="line-dot" style="left:${d.x}%;bottom:${d.y}%"></i>`).join('') : ''}
      <span class="line-marker" style="left:${point.x}%;height:${point.y}%"></span>
    </div>
    <input id="review-cursor" type="range" min="0" max="${last}" step="1" value="${last - selected}"
      aria-label="復習の回を選ぶ" aria-valuetext="${point.title}">
    <div class="line-dates"><span>${shortDate(rows[last].day)}</span><span>${shortDate(rows[0].day)}</span></div>
    <p class="chart-hint">つまみを動かすと、選んだ回の棒グラフも切り替わります。</p>
  </div>`;
}
// Update the marker while dragging. Replace the full chart on change only,
// so native range dragging and arrow keys keep working.
export function previewPoint(p, f, control) {
    const rows = comparisons(historyOf(p), f.step);
    const i = rows.length - 1 - control.valueAsNumber;
    if (rows.length < 2 || !rows[i])
        return;
    const { x, y, title } = pointAt(rows, i, f.metric);
    const root = control.closest('.timeline');
    const marker = root.querySelector('.line-marker');
    marker.style.left = x + '%';
    marker.style.height = y + '%';
    root.querySelector('output').textContent = title;
    control.setAttribute('aria-valuetext', title);
}
function chart(rows, f) {
    const m = f.metric;
    const start = Math.min(f.page, Math.floor((rows.length - 1) / pageLength)) * pageLength;
    const end = Math.min(rows.length, start + pageLength);
    const selected = f.selected >= start && f.selected < end ? f.selected : start;
    const current = rows[selected];
    const points = change(current, m);
    const detail = (s, title) => `<div><span>${title}</span>
    <strong>${rate(s, m, true)}</strong><small>${s.total ? count(s, m) : '記録なし'}</small></div>`;
    const page = rows.slice(start, end);
    const numbered = page.some((_, i) => orderOnDay(rows, start + i));
    const groups = page.map((row, i) => {
        const index = start + i, active = index === selected, diff = change(row, m);
        const name = dayTitle(rows, index) + '　' + metricTitle(m) + '　復習前 ' + label(row.before, m) + '、復習後 ' + label(row.after, m);
        return b('trendpoint-' + index, `<span class="chart-change ${!diff ? 'steady' : diff > 0 ? 'up' : 'down'}" aria-hidden="true">${shortChange(diff)}</span>
       <span class="bar-pair" aria-hidden="true">${bar(row.before, m, 'before')}${bar(row.after, m, 'after')}</span>
       <span class="chart-day">${shortDate(row.day)}${numbered ? '<small>' + orderOnDay(rows, index) + '</small>' : ''}</span>`, 'bar-group', `aria-label="${name}、${changeLabel(diff)}" aria-pressed="${active}"`);
    }).reverse().join('');
    const names = current.steps.map(shortUnit).join('、');
    return `<div class="trend-card ${m}">
    <div class="trend-detail">
      <div class="trend-date"><strong>${dayTitle(rows, selected)}</strong>
        <span class="delta ${points === undefined || !points ? 'steady' : points > 0 ? 'up' : 'down'}">${changeLabel(points)}</span>
      </div>
      <div class="comparison">${detail(current.before, '復習前')}${svg('next')}${detail(current.after, '復習後')}</div>
      <p class="round-score">この回の復習　<b>${count(current.added, m)}（${rate(current.added, m, true)}）</b>
        <span>${names}</span></p>
      <span class="sr" id="change-readout">${dayTitle(rows, selected)} ${metricTitle(m)}　復習前 ${label(current.before, m)}、復習後 ${label(current.after, m)}、${changeLabel(points)}</span>
    </div>
    <div class="graph">
      <div class="chart-title">
        <strong>${m === 'solo' ? 'ヒントなしの累計正答率' : '累計の正答率'}</strong>
        <div class="chart-key"><span>復習前</span><span>復習後</span></div>
      </div>
      <div class="chart-plot${numbered ? ' numbered' : ''}" role="group" aria-label="${metricTitle(m)}の変化。日付ごとに選んで詳細を表示">
        ${[100, 75, 50, 25, 0].map(n => `<span class="gridline" aria-hidden="true" style="bottom:${n}%"><i>${n}%</i></span>`).join('')}
        <div class="chart-groups">${groups}</div>
      </div>
      <p class="chart-hint">棒の上の数字は前後の差（ポイント）です。${rows.length > 1 ? '棒を選ぶと、その回の内訳を確認できます。' : ''}</p>
      ${rows.length > pageLength ? `<nav class="chart-pages" aria-label="復習の期間">
        ${b('trendpage-' + (start / pageLength + 1), svg('back') + '古い回へ', '', disabled(end === rows.length))}
        <span>${rows.length - end + 1}〜${rows.length - start} / ${rows.length}回</span>
        ${b('trendpage-' + (start / pageLength - 1), '新しい回へ' + svg('next'), '', disabled(!start))}
      </nav>` : ''}
    </div>
  </div>${timeline(rows, m, selected)}`;
}
export function trendView(p, study, history, f) {
    const rows = comparisons(history, f.step), pending = pendingAnswers(p, f.step);
    const options = levels.map((_, i) => `<option value="${i}" ${f.step === i ? 'selected' : ''}>${shortUnit(i)}</option>`).join('');
    const metric = (key, title) => b('metric-' + key, title, '', `aria-pressed="${f.metric === key}"`);
    const start = canPractice(p, f.step, study) ?
        b('drill-unit-' + f.step, svg('play') + '５問復習', 'study-go', `aria-label="${shortUnit(f.step)}を５問復習"`) :
        b('review', svg('replay') + 'ふくしゅうへ', 'study-go');
    const empty = f.step >= 0 ? 'この単元の復習記録はまだありません。' : '復習の記録はまだありません。';
    return `<div class="records-heading"><h2>復習前後の変化</h2>${start}</div>
    <div class="record-filters trend-filters">
      <label>単元<select id="trend-topic"><option value="-1">全単元</option>${options}</select></label>
      <div class="error-tabs metric-switch" role="group" aria-label="グラフの指標">
        ${metric('correct', '正答率')}${metric('solo', 'ヒントなし')}
      </div>
    </div>
    ${rows.length ? chart(rows, f) : `<div class="record-empty"><strong>${empty}</strong>
      <p>「ふくしゅう」で５問を終えると、ここに正答率の変化が表示されます。</p></div>`}
    ${pending ? `<p class="pending-note">途中の練習で答えた${pending}問は「単元ごとの正答率」に含まれています。グラフには５問を終えたときに反映されます。</p>` : ''}
    <p class="record-foot">５問を終えた回の累計を使い、復習を１回加える前と後で比べます。${f.metric === 'solo' ? '「ヒントなし」は、答えた問題のうちヒントを使わずに１回目で正解した割合です。' : '正答率には、ヒントを使って１回目に正解した問題も含みます。'}</p>
    <details class="record-help"><summary>グラフの見方</summary>
      <p>棒グラフは１回の復習による変化を表します。２回目からは、復習を終えた時点の累計を結んだ折れ線グラフでも見られます。横軸は復習した順番です。</p>
      <p>「ふくしゅう」や「５問復習」などで完了した回を、終えた順に並べます。復習の間に行った「おまかせ」や単元別の練習は、次の復習前の累計に入ります。中断した回は５問目を終えたときにまとめて加えます。</p>
      <p>全単元では解答数を合計し、単元を選ぶとその単元で答えた問題だけを集計します。見本だけを見た問題と図鑑の１問は除きます。復習前の解答がないときは「—」と表示します。</p>
      <p>たとえば60%から80%になると、差は＋20ポイントです。差は丸める前の数値で計算します。グラフには解答がある復習を直近${trendLimit}回まで保存します。</p>
    </details>`;
}
