import { dateLabel, localDay } from './calendar.js';
import { comparisonView } from './compareView.js';
import { dailyOf } from './days.js';
import { levels } from './math.js';
import { shortUnit } from './modes.js';
import { bounds, dayScore, periodStats, rateGroups, weekday } from './period.js';
import { canPractice, rate, studyOf, sumScores } from './study.js';
import { button as b, disabled, svg } from './ui.js';
const spans = [['week', '１週間'], ['month', '１か月'], ['quarter', '３か月'], ['custom', '日付指定']];
const label = (m) => m === 'correct' ? '正答率' : 'ヒントなし';
const date = (day) => day.slice(0, 4) + '年' + dateLabel(day);
const short = (day) => Number(day.slice(5, 7)) + '/' + Number(day.slice(8));
const md = (day) => short(day) + '（' + weekday(day) + '）';
const topic = (step) => step < 0 ? '全単元' : shortUnit(step);
const fraction = (s, m) => s.total ? s[m] + ' / ' + s.total + '問' : '解答なし';
const dates = (a, z) => a === z ? date(a) : date(a) + '〜' + (a.slice(0, 4) === z.slice(0, 4) ? dateLabel(z) : date(z));
const volume = (row) => row.partial && !row.score.total ? '—' : row.score.total + '問';
const pct = (i, n) => (i + .5) * 100 / n;
export function periods(choice) {
    return `<div role="group" aria-label="集計期間" class="period-tabs">
    ${b('records-scores', '累計', '', `aria-pressed="${!choice}"`)}
    ${spans.map(([key, name]) => b('period-' + key, name, '', `aria-pressed="${choice === key}"`)).join('')}
  </div>`;
}
function customDates(period, today) {
    return `<div class="custom-dates">
    <label>開始日<input type="date" id="period-from" value="${period.from}" max="${today}"></label>
    <label>終了日<input type="date" id="period-to" value="${period.to}" max="${today}"></label>
    ${b('applydates', '表示する', 'study-go')}
    <small id="period-error" role="alert"></small>
  </div>`;
}
function summary(data, step) {
    const { score, active } = data;
    const missing = !score.total && data.partial;
    const metric = (m) => `<div class="${m}"><span>${label(m)}</span>
    <strong>${rate(score, m, true)}</strong><small>${missing ? '内訳なし' : fraction(score, m)}</small></div>`;
    return `<div class="period-summary" role="group" aria-label="${topic(step)}の期間合計">
      <div><span>解答数</span><strong>${missing ? '—' : score.total + '<small> 問</small>'}</strong><small>${missing ? '内訳なし' : `学習 ${active}日`}</small></div>
      ${metric('correct')}${metric('solo')}
    </div>`;
}
const center = (point, n) => pct((point.start + point.end) / 2, n);
const band = (point, n) => 100 * (point.end - point.start + 1) / n;
function line(groups, m, n) {
    const dots = groups.flatMap((g, i) => g.score.total ? [{ i, x: center(g, n), y: 100 * g.score[m] / g.score.total }] : []);
    if (!dots.length)
        return '';
    // Connect successive learning days lightly across a break. Empty dates
    // get no marker, and zero on the axis means a real 0% on answered work.
    const coord = (d) => d.x + ',' + (100 - d.y);
    const adjacent = dots.map((d, k) => ((k && dots[k - 1].i === d.i - 1) ? 'L' : 'M') + coord(d)).join(' ');
    const gaps = dots.map((d, k) => k && dots[k - 1].i !== d.i - 1 ? 'M' + coord(dots[k - 1]) + 'L' + coord(d) : '').join(' ');
    return `<div class="period-series ${m}">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="${gaps}" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".45" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>
      <path d="${adjacent}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"
        vector-effect="non-scaling-stroke" ${m === 'solo' ? 'stroke-dasharray="6 4"' : ''}/>
    </svg>
    ${dots.map(d => `<i style="left:${d.x}%;bottom:${d.y}%"></i>`).join('')}
  </div>`;
}
function axis(ticks, max, unit) {
    return ticks.map(n => `<span class="gridline" style="bottom:${100 * n / max}%"><i>${n}${unit}</i></span>`).join('');
}
function xLabels(rows) {
    const n = rows.length;
    if (n <= 7)
        return rows.map(({ day }, i) => `<span style="left:${pct(i, n)}%">${Number(day.slice(8))}日<small>${weekday(day)}</small></span>`).join('');
    return [0, .25, .5, .75, 1].map(x => Math.round(x * (n - 1)))
        .map(i => `<span style="left:${pct(i, n)}%">${short(rows[i].day)}</span>`).join('');
}
function dayReadout(row, title = md(row.day)) {
    const { score } = row;
    const result = (key) => `<span class="${key}">${label(key)} <b>${rate(score, key, true)}</b>
    ${score.total ? `<small>${fraction(score, key)}</small>` : ''}</span>`;
    return `<span><strong>${title}</strong><b>${volume(row)}</b></span>${result('correct')}${result('solo')}
    ${row.partial ? '<small>旧版の記録が一部残っていません。</small>' : ''}`;
}
function weekReadout(g) {
    return dayReadout(g, g.day === g.last ? md(g.day) : short(g.day) + '〜' + short(g.last));
}
function dayDescription(row) {
    const { day, score } = row;
    if (!score.total)
        return date(day) + (row.partial ? '　内訳なし' : '　解答なし');
    return date(day) + '　' + score.total + '問　正答率 ' + rate(score, 'correct', true) + '　ヒントなし ' + rate(score, 'solo', true);
}
function chart(data, f) {
    const { rows, index, page, pages, score } = data, n = rows.length, selected = rows[index];
    const weekly = f.weekly && n > 7;
    const groups = rateGroups(rows, weekly), chosen = groups.find(g => g.end >= index);
    const shading = weekly ? `style="--chosen:${center(chosen, n)}%;--band:${band(chosen, n)}%"` : '';
    const volumes = rows.map(r => r.score.total), max = Math.max(...volumes), top = Math.max(5, Math.ceil(max / 5) * 5);
    const mode = (key, title) => b('series-' + key, title, key, `aria-pressed="${f.series === key}"`);
    const graph = `<div class="period-plot${n > 31 ? ' dense' : ''}${weekly ? ' weekly' : ''}" style="--chosen:${pct(index, n)}%;--days:${n}">
    <div class="day-axis" aria-hidden="true">${xLabels(rows)}</div>
    <div class="day-plot ratios" aria-hidden="true" ${shading}>
      ${axis([100, 75, 50, 25, 0], 100, '%')}
      ${f.series !== 'solo' ? line(groups, 'correct', n) : ''}
      ${f.series !== 'correct' ? line(groups, 'solo', n) : ''}
      ${max ? '' : `<span class="plot-empty">${rows.some(r => r.partial) ? '解答の内訳がありません' : '解答の記録はありません'}</span>`}
    </div>
    ${weekly ? `<output class="day-value week-value" for="day-cursor">${weekReadout(chosen)}</output>` : ''}
    <h3>日ごとの学習量 <small>解答数</small></h3>
    <div class="day-plot amounts" aria-hidden="true">
      ${axis(top % 2 ? [top, 0] : [top, top / 2, 0], top, '問')}
      ${rows.map((r, i) => `<div class="day-bar${i === index ? ' chosen' : ''}" style="height:${volumes[i] * 100 / top}%">
        ${n <= 7 ? `<b>${!r.score.total && r.partial ? '—' : volumes[i]}</b>` : ''}</div>`).join('')}
    </div>
    <div class="day-axis bottom" aria-hidden="true">${xLabels(rows)}</div>
    ${n > 1 ? `<input id="day-cursor" type="range" min="0" max="${n - 1}" value="${index}" step="1"
      aria-label="学習日を選ぶ" aria-valuetext="${dayDescription(selected)}">` : ''}
  </div>`;
    return `<div class="daily-charts">
    <div class="daily-title">
      <div class="period-heading"><h3>正答率の推移</h3>
        ${n > 7 ? `<div class="grouping" role="group" aria-label="正答率の集計単位">
          ${b('grouping-day', '日ごと', '', `aria-pressed="${!weekly}"`)}
          ${b('grouping-week', '７日ごと', '', `aria-pressed="${weekly}"`)}
        </div>` : ''}
      </div>
      <div class="series-choices" role="group" aria-label="表示する割合">${mode('both', '両方')}${mode('correct', '正答率')}${mode('solo', 'ヒントなし')}</div>
    </div>
    <p class="chart-hint">どちらも１回目の解答で集計します。「正答率」にはヒントを使った正解も含みます。</p>
    ${pages > 1 ? `<nav class="chart-pages" aria-label="日別グラフの表示期間">
        ${b('daypage-' + (page + 1), svg('back') + '前へ', '', disabled(page + 1 === pages))}
        <span>${dates(rows[0].day, rows[n - 1].day)}</span>
        ${b('daypage-' + (page - 1), '次へ' + svg('next'), '', disabled(!page))}
      </nav>` : ''}
    ${weekly ? '<p class="chart-hint">正答率はグラフの最終日から７日ずつ集計します。最初の区間は７日未満の場合があります。</p>' : ''}
    ${graph}
    <output class="day-value selected-day" ${n > 1 ? 'for="day-cursor"' : ''}>${dayReadout(selected)}</output>
    <p class="chart-hint">${n > 1 ? 'グラフを押すか、つまみを動かして日付を選べます。' : ''}${score.total ? '解答のない日は正答率を「—」で表示します。' : ''}</p>
  </div>`;
}
function tableHeader(first) {
    return `<thead><tr><th scope="col">${first}</th><th scope="col">解答数</th><th scope="col">正答率</th><th scope="col">ヒントなし</th></tr></thead>`;
}
function tableValues(s, quantity) {
    const cell = (m) => `<td class="${m}">${rate(s, m, true)}${s.total ? `<small>${s[m]}問正解</small>` : ''}</td>`;
    return `<td>${quantity}</td>${cell('correct')}${cell('solo')}`;
}
function tables(d, step) {
    const daily = [...d.rows].reverse().map(r => `<tr><th scope="row">${short(r.day)}（${weekday(r.day)}）${r.partial ? '<small>記録分</small>' : ''}</th>
      ${tableValues(r.score, volume(r))}</tr>`).join('');
    const byUnit = (s, i) => {
        const action = b('dayunit-' + (i < 0 ? 'all' : i), topic(i) + svg('next'), '', `aria-label="${topic(i)}の日別グラフ" aria-pressed="${i === step}"`);
        return `<tr class="${i === step ? 'selected' : ''}"><th scope="row">${action}</th>${tableValues(s, s.total + '問')}</tr>`;
    };
    return `<details class="day-table"><summary>日ごとの内訳　${topic(step)}${d.pages > 1 ? '（グラフの表示期間）' : ''}</summary>
    <table class="period-table" aria-label="日ごとの学習記録">${tableHeader('日付')}<tbody>${daily}</tbody></table></details>
    ${d.scores.some(s => s.total) ? `<div class="period-units"><h3>期間内の単元別成績</h3>
      <p>単元名を押すと、その単元の日別グラフが開きます。</p>
      <table class="period-table" aria-label="期間内の単元別成績">${tableHeader('単元')}<tbody>
        ${byUnit(sumScores(d.scores), -1)}${d.scores.map((s, i) => s.total ? byUnit(s, i) : '').join('')}
      </tbody></table></div>` : ''}`;
}
function dailyContent(stats, step, f, archive) {
    const note = [
        stats.legacy ? '更新前の記録は５問を終えた日で集計しています。' : '',
        stats.partial ? '一部の履歴が残っていないため、確認できる分だけの集計です。' : '',
        archive
    ].join('');
    return `<p class="period-range">${svg('calendar')}${dates(stats.period.from, stats.period.to)} <b>${stats.size}日間</b></p>
    ${summary(stats, step)}
    ${note ? `<p class="archive-note">${note}</p>` : ''}
    ${chart(stats, f)}
    ${tables(stats, step)}`;
}
export function dailyView(p, study, f, step, today = localDay()) {
    const log = dailyOf(p, study);
    // Compare against every dated answer for this topic, including dates
    // outside the chosen range. Only the undated remainder is cumulative-only.
    const total = step < 0 ? sumScores(study.scores).total : study.scores[step].total;
    const undated = total - log.reduce((n, d) => n + dayScore(d, step).total, 0);
    const archive = undated > 0 ? `${topic(step)}の累計${total}問のうち、日付が分からない${undated}問は累計だけに含めています。` : '';
    const choices = levels.map((_, i) => `<option value="${i}" ${step === i ? 'selected' : ''}>${topic(i)}</option>`).join('');
    const practice = !f.compare && canPractice(p, step, study) ? b('drill-unit-' + step, svg('play') + '５問復習', 'study-go', `aria-label="${topic(step)}を５問復習"`) : '';
    return `<div class="records-heading period-head"><h2>期間別の記録</h2>${practice}</div>
    ${periods(f.span)}
    ${f.span === 'custom' ? customDates(bounds(f, today), today) : ''}
    <div class="record-filters day-filter">
     <label>単元<select id="day-topic"><option value="-1">全単元</option>${choices}</select></label>
     <div role="group" aria-label="記録の見方" class="period-view">
       ${b('periodview-graph', svg('trend') + '日ごとの推移', '', `aria-pressed="${!f.compare}"`)}
       ${b('periodview-compare', svg('compare') + '前の期間と比較', '', `aria-pressed="${f.compare}"`)}
     </div>
    </div>
    ${f.compare ? comparisonView(log, f, step, today, archive, i => canPractice(p, i, study)) : dailyContent(periodStats(log, f, step, today), step, f, archive)}
    <details class="record-help"><summary>期間とグラフの見方</summary>
      <p>１週間は今日を含めた７日間です。１か月と３か月は、それぞれ前の月と３か月前の同じ日の翌日から今日までです。同じ日がない月は月末で区切ります。日付指定は両端の日を含みます。</p>
      ${f.compare ? `<p>１週間はその前の７日間、１か月と３か月はそれぞれ直前の１か月、３か月と比べます。日付指定は直前の同じ日数と比べます。月によっては日数が異なります。</p>
      <p>差は今回の値から前の期間の値を引き、最後に丸めています。正答率が60％から80％になると、差は＋20ポイントです。片方に解答がない場合は正答率の差を出しません。学習量はこの端末に記録された解答数です。</p>` : ''}
      <p>最初に答えた日に、１問につき１回だけ数えます。正答率はヒントを使った初回正解も含みます。「ヒントなし」は、解答数のうちヒントなしで１回目に正解した割合です。期間の割合はその期間の解答数から計算します。</p>
      <p>見本だけの問題、図鑑の１問、その場での答え直しは数えません。日付の分からない過去の解答は累計だけに含みます。${f.compare ? '' : '折れ線の点は解答のあった日や区間です。間が空くと薄い点線で結びます。'}学習日数は、選んだ単元で解答した日数です。</p>
    </details>`;
}
// During dragging, keep the native range control in the DOM so it retains
// focus and pointer capture. The two charts share the same date cursor.
export function moveDay(p, f, step, control) {
    const stats = periodStats(dailyOf(p, studyOf(p)), f, step);
    const i = control.valueAsNumber, row = stats.rows[i];
    if (!row)
        return;
    f.day = row.day;
    const root = control.closest('.daily-charts');
    root.querySelector('.period-plot').style.setProperty('--chosen', pct(i, stats.rows.length) + '%');
    root.querySelectorAll('.day-bar').forEach((el, k) => el.classList.toggle('chosen', k === i));
    root.querySelector('.selected-day').innerHTML = dayReadout(row);
    const groupValue = root.querySelector('.week-value');
    if (groupValue) {
        const chosen = rateGroups(stats.rows, true).find(g => g.end >= i);
        const plot = root.querySelector('.ratios');
        plot.style.setProperty('--chosen', center(chosen, stats.rows.length) + '%');
        plot.style.setProperty('--band', band(chosen, stats.rows.length) + '%');
        groupValue.innerHTML = weekReadout(chosen);
    }
    control.setAttribute('aria-valuetext', dayDescription(row));
}
