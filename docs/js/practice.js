import { answer, equation, expression, range, reading } from './math.js';
import { shortUnit } from './modes.js';
import { guide } from './hints.js';
import { equipped } from './session.js';
import { button as b, disabled, face, sparkles, svg } from './ui.js';
function shape(kind, tens) {
    if (kind === 'empty')
        return '<i class="empty"></i>';
    return `<i class="${kind} ${tens ? 'bundle' : ''}"></i>`;
}
function diagram(g, isModel) {
    const bundles = g.extraTens ? `<div class="bundles">${range(g.extraTens).map(() => shape('circle', true)).join('')}</div>` : '';
    const controls = isModel || g.end === 0 ? '' :
        `<div class="hint-actions">
     ${b('undo', 'もどす', 'line-button', disabled(!g.step))}
     ${g.step === g.end ? b('restart', svg('replay') + 'もういちど', 'dark-button') : b('step', g.action, 'dark-button')}</div>`;
    return `<div class="guide">
    <div class="blocks" role="img" aria-label="${g.label}">
      ${bundles}
      <div class="block-row">
        <div class="tenbox">${g.box.map(kind => shape(kind, g.tens)).join('')}</div>
        ${g.outside.length ? `<div class="loose">${g.outside.map(kind => shape(kind, g.tens)).join('')}</div>` : ''}
      </div>
    </div>
    <p class="hint-text">${isModel && g.step === g.end ? g.solve : g.text}</p>${controls}
  </div>`;
}
function groups(p) {
    const sets = [p.b, answer(p)].map((count, i) => `<div class="block-row">${range(count).map(() => shape(i ? 'gem' : 'circle', false)).join('')}</div>`);
    return `<div class="groups" role="img" aria-label="${p.a}こ。まるが ${p.b}こ。ひしがたは いくつ？">${sets.join('')}</div>`;
}
function keypad(ex) {
    const choice = ex.choices.length > 0;
    const keys = choice ?
        `<div class="answers">${ex.choices.map(n => b('pick-' + n, n, 'key')).join('')}</div>` :
        `<div class="keypad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => b('number-' + n, n, 'key')).join('')}
      ${b('erase', svg('erase') + 'けす', 'key erase', disabled(!ex.input))}
      ${b('submit', 'こたえる', 'primary check', disabled(!ex.input))}
    </div>`;
    const supports = ex.hint ?
        b('hide', 'とじる', 'line-button') + b('model', 'やりかたを みる', 'line-button') :
        b('hint', svg('bulb') + 'ヒント', 'line-button');
    return `<div class="controls ${choice ? 'choose' : ''}">${choice ? '<p>こたえを おしてね</p>' : ''}${keys}<div class="supports">${supports}</div></div>`;
}
function energy(n, filled) {
    return `<span class="cells" role="img" aria-label="５もんの うち ${n}もん かんりょう">
    ${range(5).map(i => `<i class="${i < n ? 'lit' : ''} ${filled && i + 1 === n ? 'charge' : ''}"></i>`).join('')}</span>`;
}
function formula(ex, done, progressing) {
    const p = ex.problem;
    const parts = p.op === 'は' ? `${p.a}<small>は</small>${p.b}<small>と</small>` : expression(p) + '＝';
    const val = done ? answer(p) : progressing ? '' : ex.input;
    return `<div class="formula ${p.c !== undefined || p.step === 8 ? 'long' : ''} ${p.a === 100 ? 'three-digits' : ''}" aria-label="${done ? equation(p) : reading(p)}">
    ${parts}<output aria-label="こたえ" class="${done ? 'solved' : ''} ${p.step === 8 ? 'wide' : ''}">${val === '' ? '' : val}</output></div>`;
}
export function message(l) {
    const { ex, index, practice, modelStep } = l;
    if (ex.outcome === 'model')
        return modelStep !== null ? 'やりかたを みよう！' : 'こう やって とくよ！';
    if (ex.outcome === 'help')
        return 'いっしょに できたね！';
    if (ex.outcome === 'self')
        return practice ? 'じぶんで できた！' : 'せいかい！';
    if (ex.wrong && ex.hint && !ex.move)
        return 'いっしょに みよう！';
    if (ex.hint)
        return guide(ex.problem).end ? 'いっしょに かんがえよう！' : 'ずを みよう！';
    if (ex.wrong)
        return 'もういちど やってみよう！';
    if (practice)
        return 'であった ひの しき だよ！';
    if (index === 4)
        return 'さいごの １もん！';
    return ex.choices.length ? 'のこりは いくつ？' : index === 0 ? 'まずは この もんだい！' : 'こたえは いくつ？';
}
export function lessonVoice(l) {
    const { ex, modelStep } = l;
    const model = ex.outcome === 'model';
    const text = reading(ex.problem, !!ex.outcome && modelStep === null);
    const g = guide(ex.problem, modelStep ?? (model ? 999 : ex.move));
    if (model && modelStep === null)
        return g.solve + ' ' + text;
    return text + (ex.hint && !ex.outcome ? ' ' + g.text : '');
}
export function practiceView(p, l) {
    const { ex, index, practice, modelStep } = l;
    const model = ex.outcome === 'model', playing = modelStep !== null;
    const done = !!ex.outcome && !playing, showing = (ex.hint && !done) || model;
    const buddy = face(l.id, p.gear, equipped(p, l.id));
    const g = guide(ex.problem, modelStep ?? (model ? 999 : ex.move));
    const topLeft = practice ? b('galleryBack', svg('back') + 'カード', 'quiet') : b('pause', svg('pause') + 'やすむ', 'quiet');
    const meter = practice ? 'カードの １もん' :
        energy(index + Number(done), done) + `<span>${index + 1} もんめ</span>`;
    const header = `<header class="quiz-head">${topLeft}
   <div class="progress">${!practice && p.active?.manual ? `<strong class="quiz-topic">${shortUnit(p.active.step)}</strong>` : ''}${meter}</div>
   ${b('speak', svg('speaker') + (l.spoken ? 'とじる' : 'よみあげ'), 'quiet', `aria-pressed="${l.spoken}"`)}</header>`;
    const support = `<div class="coach">${buddy}<p>${l.spoken ? lessonVoice(l) : message(l)}</p></div>`;
    const left = `<section class="problem">
     ${formula(ex, done, playing)}
     ${showing && ex.wrong && !ex.move && !model ? '<span class="retry-cue">いっしょに みよう！</span>' : ''}
     ${showing ? diagram(g, model) : l.intro && !done ? groups(ex.problem) : ''}
     ${!showing ? support : l.spoken ? `<p class="spoken">${lessonVoice(l)}</p>` : ''}
   </section>`;
    let right = '';
    if (done || playing) {
        const next = practice ? 'カードへ' : index === 4 ? 'クリアを みる' : 'つぎへ';
        const cue = model ? `<div class="example">${buddy}<span>${message(l)}</span></div>` :
            `<div class="surge">${sparkles(16)}<span>${svg('bolt')}</span></div><p>エネルギー ＋１</p>`;
        right = `<div class="feedback">${model || !practice ? cue : `<div class="review-mark">${svg('check')}</div>`}
      ${playing ? b('skipModel', 'こたえを みる', 'secondary') : b('next', next + svg('next'), 'primary')}
    </div>`;
    }
    else {
        const smallBuddy = showing ? `<div class="coach small">${buddy}<p>${message(l)}</p></div>` : '';
        right = smallBuddy + keypad(ex);
    }
    return header + `<div class="learning ${showing ? 'with-guide' : ''} ${l.spoken ? 'speaking' : ''} ${ex.choices.length ? 'split-numbers' : ''} ${done || playing ? 'answered' : ''}">${left}<section class="inputarea">${right}</section></div>`;
}
