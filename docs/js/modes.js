import { levels } from './math.js';
import { focus, unfinished } from './session.js';
import { button as b, disabled, image, statusBar, svg } from './ui.js';
const photos = [0, 3, 2, 4, 5, 6, 1, 12, 14, 17];
export const shortUnit = (step) => step < 2 ? (step ? '10' : '５') + 'までの かず' : levels[step][1];
const continueAt = (m) => 'つづき　' + (m.results.length + 1 - Number(!!m.current.outcome)) + 'もんめ';
export const unitButton = () => b('units', svg('grid') + 'たんげんを えらぶ', 'unit-open');
export function units(p) {
    const saved = unfinished(p, -1);
    const norm = saved?.step ?? focus(p);
    const normal = saved ? continueAt(saved) : p.settings.fixed < 0 ? 'おまかせ' : 'いつもの ５もん';
    const grid = levels.map(([, name, sample], i) => {
        const run = unfinished(p, i), locked = !run && i > p.settings.limit;
        const tag = run ? continueAt(run) : locked ? 'まだだよ' : p.visits[i] ? p.visits[i] + 'かい クリア' : '';
        const icon = run ? 'play' : locked ? 'lock' : 'check';
        const caption = i < 2 ? name.replace('いくつと いくつ（', 'いくつと いくつ <i>').replace('）', '</i>') : name;
        return b('unit-' + i, `<span class="unit-art">${image('ally' + photos[i])}</span>
      <span class="unit-title">${caption}</span>
      <span class="unit-example">${sample}</span>
      ${tag ? `<span class="unit-note">${svg(icon)}${tag}</span>` : ''}
      ${locked ? '' : svg('next')}`, 'unit-tile topic' + i + (run ? ' continuing' : '') + (locked ? ' closed' : ''), `aria-label="${name}　${sample}　${run || locked ? tag : '５もん スタート' + (tag ? '　' + tag : '')}" ${disabled(locked)}`);
    }).join('');
    return statusBar('たんげんを えらぶ', '５もん') + `
    <section class="topics">
      <div class="route-bar">
        ${b('unit-normal', svg('play') + normal + '<span>' + shortUnit(norm) + '</span>' + svg('next'), 'standard')}
        ${p.settings.limit < levels.length - 1 ?
        `<p class="unit-help">${svg('lock')}おうちのひとと はんいを きめよう</p>` :
        `<p>５もんごとに <b>${svg('ticket')}ガチャけん</b> と <b>${svg('bolt')}コア</b>！</p>`}
      </div>
      <div class="topic-grid">${grid}</div>
    </section>`;
}
