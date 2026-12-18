import { reviewPlan } from './advice.js';
import { advicePanel, drillButton } from './adviceView.js';
import { comparePeriods, deltaLabel, difference, measureKeys, measureLabel, measures, measureValue, scaleFor } from './compare.js';
import { shortUnit } from './modes.js';
import { button as b, svg } from './ui.js';
const spans = { week: '１週間', month: '１か月', quarter: '３か月', custom: '' };
const mainMeasures = ['correct', 'solo', 'total', 'active'];
const topic = (step) => step === -1 ? '全単元' : shortUnit(step);
const compactDate = (s, year = true) => (year ? s.slice(0, 4) + '/' : '') + Number(s.slice(5, 7)) + '/' + Number(s.slice(8));
function dateBand(c, span) {
    function dates(s, before) {
        const { from, to } = s.period;
        const title = span === 'custom' ? (before ? '前の期間' : '指定期間') : (before ? '前の' : '直近') + spans[span];
        const end = from === to ? '' : '〜<wbr>' + compactDate(to, from.slice(0, 4) !== to.slice(0, 4));
        return `<div class="${before ? 'prior' : 'current'}"><b>${title}</b>
      <span>${compactDate(from)}${end}</span><small>${s.size}日間</small>
      ${s.partial ? '<span class="incomplete">一部の記録のみ</span>' : ''}</div>`;
    }
    return `<div class="compare-dates" role="group" aria-label="比較する２つの期間">
    ${dates(c.before, true)}${svg('next')}${dates(c.after, false)}</div>`;
}
function badge(pair, key) {
    const amount = difference(pair, key);
    const style = amount === undefined ? 'none' : amount > 0 ? 'gain' : amount < 0 ? 'loss' : 'same';
    return `<span class="compare-delta ${style}">${deltaLabel(amount, key)}</span>`;
}
function detail(s, key) {
    if (!s.score.total && s.partial)
        return '内訳なし';
    if (key === 'correct' || key === 'solo')
        return s.score.total ? s.score[key] + ' / ' + s.score.total + '問' : '解答なし';
    if (key === 'active')
        return '/ ' + s.size + '日間';
    return '';
}
function bars(pair, key, scale) {
    const row = (s, prior) => {
        const value = measureValue(s, key);
        const width = value === undefined ? 0 : 100 * (value / scale);
        const extra = detail(s, key);
        return `<div class="compare-bar ${prior ? 'prior' : 'current'}">
      <span>${prior ? '前' : '今回'}</span>
      <span class="compare-track${value === undefined ? ' missing' : ''}" aria-hidden="true"><i style="width:${width}%"></i></span>
      <span class="compare-value"><strong>${measureLabel(s, key)}</strong>${extra ? `<small>${extra}</small>` : ''}</span>
    </div>`;
    };
    return `<div class="paired-bars">${row(pair.before, true)}${row(pair.after, false)}</div>`;
}
function changes(pair, manual = false) {
    const { before, after, step } = pair;
    const title = topic(step);
    if (!before.score.total && !after.score.total) {
        const reason = before.partial || after.partial ? '比較できる解答の内訳がありません。' : 'どちらの期間にも解答の記録がありません。';
        return `<div id="compare-overview" class="record-empty"><b>${step < 0 ? '' : '「' + title + '」は'}${reason}</b>
      <p>両方の期間に１問以上の解答があると、正答率の変化を比較できます。復習アドバイスは単元ごとに５問を目安にしています。</p>
      ${manual ? drillButton(step) : ''}</div>`;
    }
    const missing = !before.score.total ? '前の期間' : !after.score.total ? '今回の期間' : '';
    const incomplete = (before.partial && !before.score.total) || (after.partial && !after.score.total);
    const reason = incomplete ? '解答の内訳' : '解答の記録';
    const avg = (s) => measureLabel(s, 'average');
    return `<div class="compare-focus" id="compare-overview">
    <h3>${title}の変化</h3>
    ${missing ? `<p class="compare-missing">${missing}は${reason}がないため、正答率の差は表示できません。</p>` : ''}
    <div class="compare-cards">
      ${mainMeasures.map(key => `<div class="compare-card ${key}">
        <div class="compare-heading"><h4>${measures[key]}</h4>${badge(pair, key)}</div>
        ${bars(pair, key, scaleFor([pair], key))}
      </div>`).join('')}
    </div>
    <div class="compare-average"><b>１日平均の解答数</b>
      <span>前 <strong>${avg(before)}</strong> ${svg('next')} 今回 <strong>${avg(after)}</strong></span>
      ${badge(pair, 'average')}</div>
  </div>`;
}
function byUnit(c, key, step) {
    if (!c.studied.length)
        return '';
    const max = scaleFor(c.studied, key);
    const tabs = measureKeys.map(k => b('measure-' + k, measures[k], k, `aria-pressed="${key === k}"`)).join('');
    const rows = c.studied.map(pair => {
        const name = topic(pair.step);
        const link = b('dayunit-' + pair.step, name + svg('next'), '', `aria-label="${name}の２期間を比較" aria-pressed="${pair.step === step}"`);
        return `<li class="compare-unit ${key}${pair.step === step ? ' selected' : ''}">
      <div class="compare-heading">${link}${badge(pair, key)}</div>
      ${bars(pair, key, max)}
    </li>`;
    }).join('');
    return `<div class="compare-units">
    <div class="compare-heading"><h3>単元ごとの比較</h3>
      ${step < 0 ? '' : b('dayunit-all', '全単元に戻す', 'compare-all')}</div>
    <p>どちらかの期間に解答した単元を表示します。単元名を押すと、その単元の詳しい比較が開きます。</p>
    <div class="measure-tabs" role="group" aria-label="単元ごとに比べる項目">${tabs}</div>
    <ul aria-label="単元ごとの${measures[key]}の比較">${rows}</ul></div>`;
}
export function comparisonView(log, f, step, today, archive, allowed) {
    const c = comparePeriods(log, f, today);
    if (!c)
        return '<p id="compare-overview" class="record-empty">直前の期間を表示できません。開始日を後にしてください。</p>';
    const pair = step < 0 ? c.all : c.units[step];
    const plan = reviewPlan(c, step, allowed);
    const notes = [
        c.before.legacy || c.after.legacy ? '更新前の記録は５問を終えた日で集計しています。' : '',
        c.before.partial || c.after.partial ? '一部の履歴が残っていないため、確認できた記録だけの参考値です。内訳がない場合は「—」と表示します。' : '',
        archive
    ].join('');
    return `<div class="period-comparison">
    ${dateBand(c, f.span)}
    ${notes ? `<p class="archive-note">${notes}</p>` : ''}
    ${advicePanel(plan, !!allowed)}
    ${changes(pair, step >= 0 && !!allowed?.(step))}
    ${c.studied.length ? `<p class="compare-guide">「正答率」はヒントを使った初回正解も含みます。「ヒントなし」は全解答のうちヒントを見ずに１回目で正解した割合です。１日平均は学習しなかった日も含みます。差は端数を丸める前に計算します。</p>` : ''}
    ${byUnit(c, f.measure, step)}
  </div>`;
}
