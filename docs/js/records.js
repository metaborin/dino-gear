import { dateLabel, localDay } from './calendar.js';
import { dailyOf } from './days.js';
import { dailyView, periods } from './dailyView.js';
import { dayScore, initialPeriod } from './period.js';
import { equation, levels } from './math.js';
import { shortUnit } from './modes.js';
import { canPractice, focusTopics, inScope, rate, studyOf, totals } from './study.js';
import { historyOf } from './trends.js';
import { trendView } from './trendView.js';
import { button as b, disabled, statusBar, svg } from './ui.js';
export const defaultFilter = () => ({ tab: 'scores', step: -1, show: 'all', page: 0, selected: 0, metric: 'correct', period: initialPeriod() });
export const pageSize = 8;
export function recordLinks(p, tab, study = studyOf(p), history = historyOf(p, study)) {
    const sum = totals(study), today = localDay();
    const entry = dailyOf(p, study).find(d => d.day === today);
    const count = dayScore(entry, -1).total;
    const open = study.mistakes.filter(m => !m.solved).length;
    const link = (key, icon, label, number, note) => b('records-' + key, `<span>${svg(icon)}${label}</span><strong>${number}</strong><small>${note}</small>${svg('next')}`, 'record-link ' + key, `aria-label="${label}　${number}　${note}" ${tab ? 'aria-pressed="' + (tab === key) + '"' : ''}`);
    return `<nav class="record-links" aria-label="成績と復習">
    ${link('scores', 'chart', '単元ごとの正答率', rate(sum, 'correct', true), sum.total ? `ヒントなし ${rate(sum, 'solo', true)}` : 'まだ解答なし')}
    ${link('daily', 'calendar', '期間別の記録', count || !entry?.partial ? `今日 ${count}問` : '今日 —', '推移と期間比較')}
    ${link('errors', 'replay', '間違えた問題', study.mistakes.length + '式', '復習待ち ' + open + '式')}
    ${link('trend', 'trend', '復習のグラフ', history.length + '回', '正答率の変化')}
  </nav>`;
}
function scoreLine(s, key, label) {
    return `<span class="score-line ${key}">
    <span>${label}</span>
    <span class="accuracy-bar" aria-hidden="true"><i style="width:${s[key] * 100 / s.total}%"></i></span>
    <strong>${rate(s, key, true)}</strong><small>${s[key]} / ${s.total} 問</small>
  </span>`;
}
function scoreList(p, study, history) {
    const tracked = new Set(history.flatMap(h => h.units.map(u => u.step)));
    const recommended = focusTopics(p, study).slice(0, 3);
    const counts = levels.map(() => 0);
    for (const m of study.mistakes)
        counts[m.problem.step]++;
    const rows = study.scores.map((s, i) => {
        const available = canPractice(p, i, study), name = shortUnit(i);
        const stat = s.total ? scoreLine(s, 'correct', '正答率') + scoreLine(s, 'solo', 'ヒントなし') : '<span class="unscored">未解答</span>';
        const graph = tracked.has(i) ? b('records-trend-' + i, svg('trend') + '復習前後', 'trend-link', `aria-label="${name}の復習グラフ"`) : '';
        const activity = s.total ? b('records-daily-' + i, svg('calendar') + '日別', 'trend-link daily-link', `aria-label="${name}の日別グラフ"`) : '';
        const incorrect = counts[i] ? b('records-errors-' + i, '間違い ' + counts[i] + '式' + svg('next'), 'error-link', `aria-label="${name}の間違えた問題 ${counts[i]}式"`) : '';
        const focus = recommended.includes(i);
        const start = available ? b('drill-unit-' + i, svg('play') + '５問復習', 'study-go', `aria-label="${name}を５問復習"`) :
            `<span class="muted">${i > p.settings.limit ? '上限外' : '—'}</span>`;
        return `<li class="score-row${focus ? ' suggested' : ''}${s.total ? '' : ' empty'}">
      <div class="record-name"><b>${name}</b>${focus ? '<small>おすすめ</small>' : ''}${activity || graph ? `<span class="score-links">${activity}${graph}</span>` : ''}</div>
      <div class="record-score">${stat}</div>
      <div class="record-errors">${incorrect}</div>
      <div class="record-go">${start}</div></li>`;
    }).join('');
    const sum = totals(study);
    return `<div class="records-heading"><h2>単元ごとの正答率</h2>${b('review', svg('replay') + 'ふくしゅうへ', 'study-go')}</div>
    ${periods()}
    <p class="description">答えた問題のうち、１回目に正解した割合です。「正答率」はヒントを使った正解を含みます。「ヒントなし」はヒントを見ずに正解した分です。</p>
    ${sum.total ? `<div class="score-summary"><b>全単元</b><div class="record-score">${scoreLine(sum, 'correct', '正答率')}${scoreLine(sum, 'solo', 'ヒントなし')}</div></div>` : ''}
    <ul class="score-list">${rows}</ul>
    <details class="record-help"><summary>正答率とおすすめの見方</summary>
      <p>最初に答えて正解した数を、答えた問題数で割った割合です。ヒントを使ったあとの初回正解も含めます。その場で答え直しても１問として数え、新しい復習で答えたら別の１問になります。</p>
      <p>答えずに見本だけを見た問題、初回の結果が分からない旧版の記録、図鑑の１問は集計に含めません。中断中でも確定した解答は反映します。</p>
      <p>「おすすめ」は、最近の解答、間違いの割合、まだ自力で解けていない式をもとに、上限内で最大３単元を選びます。上限は「練習範囲」で変更できます。</p>
    </details>`;
}
function errorList(p, study, f) {
    const { mistakes } = study;
    const candidates = mistakes.map((m, index) => ({ m, index })).filter(({ m }) => f.step === -1 || m.problem.step === f.step);
    const items = candidates.filter(({ m }) => inScope(m, f));
    const open = candidates.filter(({ m }) => !m.solved).length;
    const pages = Math.max(1, Math.ceil(items.length / pageSize)), page = Math.min(f.page, pages - 1);
    const filters = [['all', 'すべて', candidates.length], ['open', '復習待ち', open], ['solved', '正解済み', candidates.length - open]];
    const options = levels.map((_, i) => `<option value="${i}" ${f.step === i ? 'selected' : ''}>${shortUnit(i)}</option>`).join('');
    const canDrill = items.some(({ m }) => m.problem.step <= p.settings.limit);
    const batch = f.step === -1 && f.show === 'all' ? 'drill-mistakes' : 'drill-list';
    const rows = items.slice(page * pageSize, (page + 1) * pageSize).map(({ m, index }) => {
        const q = m.problem, name = shortUnit(q.step);
        const date = m.day ? m.day.slice(0, 4) + '年' + dateLabel(m.day) : '日付の記録なし';
        const action = q.step <= p.settings.limit ? b('drill-item-' + index, svg('play') + 'この式から５問', 'study-go', `aria-label="${name}　${equation(q, false)}から５問復習"`) : '<span class="muted">上限外</span>';
        return `<li class="error-row${m.solved ? ' done' : ''}">
      <div class="error-meta"><b>${name}</b><time>${date}</time>
        <span>${m.solved ? svg('check') + '自力で正解済み' : '復習待ち'}</span></div>
      <div class="error-body"><div><strong>${equation(q)}</strong>
        <span>${m.guess === undefined ? '' : '最初の答え <b>' + m.guess + '</b>　'}間違い ${m.count}回</span></div>${action}</div>
    </li>`;
    }).join('');
    return `<div class="records-heading"><h2>間違えた問題</h2>
      ${canDrill ? b(batch, svg('play') + 'まとめて５問', 'study-go') : ''}</div>
    <p class="description">同じ単元の同じ式は１つにまとめ、最後に間違えた日とそのときの最初の答え、正しい答えを表示します。あとでヒントなしで１回目に解けた式は「正解済み」になります。</p>
    ${mistakes.length ? `<div class="record-filters">
      <label>単元<select id="error-topic"><option value="-1">全単元</option>${options}</select></label>
      <div class="error-tabs" role="group" aria-label="復習の状況">${filters.map(([key, label, n]) => b('showmiss-' + key, label + ' ' + n, '', `aria-pressed="${f.show === key}"`)).join('')}</div>
    </div>` : ''}
    <div id="error-list" tabindex="-1">${items.length ? `<ol class="error-list">${rows}</ol>` :
        `<p class="record-empty">${!mistakes.length ? 'まだ間違えた問題の記録はありません。' : f.show === 'open' ? 'この範囲に復習待ちの式はありません。' : 'この条件に合う式はありません。'}</p>`}
    ${pages > 1 ? `<nav class="error-pages" aria-label="問題のページ">
      ${b('misspage-' + (page - 1), svg('back') + '前へ', '', disabled(!page))}
      <span>${page + 1} / ${pages}</span>
      ${b('misspage-' + (page + 1), '次へ' + svg('next'), '', disabled(page + 1 === pages))}
    </nav>` : ''}</div>
    ${canDrill ? '<p class="record-foot">「まとめて５問」では、表示条件に合う式から復習待ちを優先し、足りない分は同じ単元の類題を出します。「この式から５問」では、選んだ式を最初に出します。</p>' : ''}
    <p class="record-foot">更新前の記録には、練習を終えた日を表示します。入力した答えや日付が残っていない場合もあります。</p>`;
}
export function records(p, f) {
    const study = studyOf(p), history = historyOf(p, study);
    return statusBar('学習記録', b('home', svg('home') + 'ホーム', 'quiet'), 'parent', '戻る') + `
    <div class="family records">${recordLinks(p, f.tab, study, history)}
      ${f.tab === 'scores' ? scoreList(p, study, history) :
        f.tab === 'daily' ? dailyView(p, study, f.period, f.step) :
            f.tab === 'trend' ? trendView(p, study, history, f) : errorList(p, study, f)}
      <p class="record-foot">この端末に保存された記録を表示しています。更新前の履歴は、残っている範囲で集計しています。</p>
      ${b('parent', svg('back') + 'おうちの方へ戻る', 'return-parent')}
    </div>`;
}
