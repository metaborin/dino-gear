import { equation, levels } from './math.js';
import { localDay, schoolLimit } from './calendar.js';
import { byDate, focus, isClear, unfinished } from './session.js';
import { button as b, disabled, image, pass, statusBar, svg } from './ui.js';
import { canPractice, eligibleMisses, focusTopics, studyOf } from './study.js';
const photos = [0, 3, 2, 4, 5, 6, 1, 12, 14, 17];
export const shortUnit = (step) => step < 2 ? (step ? '10' : '５') + 'までの かず' : levels[step][1];
export const todayScope = (p, date = localDay()) => {
    const cap = schoolLimit(date, p.settings.limit);
    return Number(date.slice(5, 7)) + 'がつ　' + shortUnit(cap) + (cap > 1 ? ' まで' : '');
};
const continueAt = (m) => 'つづき　' + (m.results.length + 1 - Number(!!m.current.outcome)) + 'もんめ';
export const unitButton = () => b('units', svg('grid') + '<span><span class="topic-word">もんだいを </span>えらぶ</span>', 'unit-open', 'aria-label="もんだいを えらぶ"');
export const reviewButton = () => b('review', svg('replay') + 'ふくしゅう', 'unit-open review-open');
export const mixButton = () => b('mix', svg('dice') + 'おまかせ', 'unit-open mix-open', 'aria-label="おまかせ　あたらしい ５もん"');
function unfinishedMixes(p) {
    const mixes = [p.active, ...[...p.paused].reverse()].filter((m) => !!m && !!m.mixDay && !isClear(m));
    if (!mixes.length)
        return '';
    const rows = mixes.map(m => b('resume-' + m.id, svg('play') + `<span>おまかせ　${continueAt(m)}</span><b>${equation(m.current.problem, false)}</b>` + svg('next'), 'resume-mix')).join('');
    if (mixes.length === 1)
        return rows;
    return `<details class="saved-mixes"><summary>とちゅうの おまかせ　${mixes.length}こ</summary>${rows}</details>`;
}
export function units(p) {
    const saved = unfinished(p, -1);
    const norm = saved?.step ?? focus(p);
    const normal = saved ? continueAt(saved) : p.settings.fixed < 0 ? 'じゅんばん' : 'いつもの もんだい';
    const grid = levels.map(([, name, sample], i) => {
        const run = unfinished(p, i), locked = !run && i > p.settings.limit;
        const tag = run ? continueAt(run) : locked ? 'まだ だよ' : p.visits[i] ? p.visits[i] + 'かい クリア' : '';
        const icon = run ? 'play' : locked ? 'lock' : 'check';
        const caption = i < 2 ? name.replace('いくつと いくつ（', 'いくつと いくつ <i>').replace('）', '</i>') : name;
        return b('unit-' + i, `<span class="unit-art">${image('ally' + photos[i])}</span>
      <span class="unit-title">${caption}</span>
      <span class="unit-example">${sample}</span>
      ${tag ? `<span class="unit-note">${svg(icon)}${tag}</span>` : ''}
      ${locked ? '' : svg('next')}`, 'unit-tile topic' + i + (run ? ' continuing' : '') + (locked ? ' closed' : ''), `aria-label="${name}　${sample}　${run || locked ? tag : '５もん はじめる' + (tag ? '　' + tag : '')}" ${disabled(locked)}`);
    }).join('');
    return statusBar('もんだいを えらぶ', '５もん') + `
    <section class="topics">
      <div class="route-bar">
        ${b('mix', svg('dice') + 'おまかせ<span>' + todayScope(p) + '</span>' + svg('next'), 'standard fresh-mix', 'aria-label="おまかせ　あたらしい ５もん　' + todayScope(p) + '"')}
        ${reviewButton()}
      </div>
      ${p.settings.limit < levels.length - 1 ? `<p class="unit-help">${svg('lock')}おうちの ひとと えらぼう</p>` : ''}
      ${saved || !byDate(p) ? b('unit-normal', svg('play') + normal + '<span>' + shortUnit(norm) + '</span>' + svg('next'), 'standard usual') : ''}
      ${unfinishedMixes(p)}
      <div class="topic-grid">${grid}</div>
    </section>`;
}
export function reviewHub(p) {
    const study = studyOf(p);
    const mistakes = eligibleMisses(p, study), left = mistakes.filter(m => !m.solved).length;
    const saved = [p.active, ...[...p.paused].reverse()].filter((m) => !!m && !!m.drill && !isClear(m));
    const waiting = saved.map(m => b('resume-' + m.id, svg('play') +
        `<span>${continueAt(m)}</span><b>${equation(m.current.problem, false)}</b>` + svg('next'), 'resume-mix', `aria-label="ふくしゅう ${continueAt(m)} ${equation(m.current.problem, false)}"`)).join('');
    const priority = focusTopics(p, study);
    const studied = levels.map((_, i) => i).filter(i => canPractice(p, i, study));
    const suggested = priority.length ? priority.slice(0, 3) : studied.slice(-3).reverse();
    const rest = studied.filter(i => !suggested.includes(i));
    const topic = (i) => b('drill-unit-' + i, image('ally' + photos[i]) +
        `<span><b>${shortUnit(i)}</b><small>${levels[i][2]}</small></span>` + svg('next'), 'study-topic', `aria-label="${shortUnit(i)}を ５もん ふくしゅう"`);
    const hasPractice = mistakes.length || studied.length || saved.length;
    const lead = mistakes.length ? b('drill-mistakes', image('ally' + (left ? 1 : 0)) +
        `<span><strong>${left ? 'ときなおし' : 'もういちど'}</strong>
      <span>${left ? 'まちがえた もんだい' : 'できた もんだい'}</span>
      <small>${left ? (left < 5 ? 'にた もんだいも でるよ' : '５もんに ちょうせん！') : 'もういちど やってみよう！'}</small></span>
      <b>${svg('play')}５もん</b>`, 'drill-lead', `aria-label="${left ? 'まちがえた もんだいを ときなおす' : 'できた もんだいを もういちど'} ５もん"`) : '';
    return statusBar('ふくしゅう', '５もん') + `
    <section class="review-hub">
      ${saved.length > 1 ? `<details class="saved-mixes"><summary>とちゅうの ふくしゅう　${saved.length}こ</summary>${waiting}</details>` : waiting}
      ${lead}
      ${suggested.length ? `<h2>${svg('star')}${priority.length ? 'おすすめの れんしゅう' : 'もういちど とこう！'}</h2>
        <div class="study-topics">${suggested.map(topic).join('')}</div>` : ''}
      ${rest.length ? `<details class="review-more"><summary>ほかの もんだい</summary>
        <div class="study-topics">${rest.map(topic).join('')}</div></details>` : ''}
      ${!hasPractice ? `<div class="review-start">${image('rex')}<h2>まずは ５もん とこう！</h2>
        <p>といた もんだいを ここで<br>もういちど れんしゅう できるよ。</p>
        ${b('mix', svg('dice') + 'おまかせ ５もん', 'primary')}</div>` : ''}
      <div class="review-foot"><p>５もんで ${pass} ガチャけん！</p>${unitButton()}</div>
    </section>`;
}
