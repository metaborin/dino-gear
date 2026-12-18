import { answer, equation, expression, range, reading } from './math.js';
import { shortUnit } from './modes.js';
import { guide } from './hints.js';
import { equipped } from './session.js';
import { button as b, disabled, face, flower, pass, sparkles, svg } from './ui.js';
import { path } from './path.js';
function shape(kind, tens, hot = false) {
    if (kind === 'empty')
        return '<i class="empty"></i>';
    return `<i class="${kind}${tens ? ' bundle' : ''}${hot ? ' touch-next' : ''}"></i>`;
}
// Show where each tap will act. The entire diagram and its label share one
// large button so a child does not need to hit a small counter precisely.
function diagram(g, model, walking, retry) {
    const last = g.step === g.end;
    const canStep = (!model || walking) && !last;
    const next = canStep ? g.next : null;
    const bundles = g.extraTens ? `<span class="bundles">${range(g.extraTens).map(() => shape('circle', true)).join('')}</span>` : '';
    const board = `<span class="blocks" role="img" aria-label="${g.label}">
      ${bundles}
      <span class="block-row">
        <span class="tenbox">${g.box.map((kind, i) => shape(kind, g.tens, next?.area === 'box' && i === next.index)).join('')}</span>
        ${g.outside.length ? `<span class="loose">${g.outside.map((kind, i) => shape(kind, g.tens, next?.area === 'outside' && i === next.index)).join('')}</span>` : ''}
      </span>
    </span>`;
    const line = model && last ? g.solve : g.text;
    const interactive = canStep ? b(walking ? 'walk' : 'step', board +
        `<span class="step-prompt">${svg('hand')}${g.action}</span>`, 'move-board', `aria-label="${g.action}。${g.label}"`) : board;
    const back = !model && g.step ? b('undo', svg('back') + 'もどす', 'undo-move') : '';
    const again = !model && g.step && last ? b('restart', svg('replay') + 'もう１かい', 'reset-move') : '';
    return `<div class="guide${last ? ' at-end' : ''}">
     <p class="hint-text">${retry ? '<span class="retry-cue">もういちど！</span> ' : ''}${line}</p>
     <div class="board-actions">${interactive}${back}${again}</div>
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
      ${b('submit', 'こたえる' + svg('check'), 'primary check', disabled(!ex.input))}
    </div>`;
    const supports = ex.hint ?
        b('hide', 'ヒントを とじる', 'line-button') + b('model', svg('play') + 'おてほん', 'line-button', 'aria-label="おてほんで こたえを みる"') :
        b('hint', svg('bulb') + 'ヒント', 'line-button hint-open');
    return `<div class="controls ${choice ? 'choose' : ''}">${keys}<div class="supports">${supports}</div></div>`;
}
function formula(ex, done, progressing) {
    const p = ex.problem;
    const parts = p.op === 'は' ? `${p.a}<small>は</small>${p.b}<small>と</small>` : expression(p) + '＝';
    const val = done ? answer(p) : progressing ? '' : ex.input;
    const empty = val === '';
    return `<div class="formula ${p.c !== undefined || p.step === 8 ? 'long' : ''} ${p.a === 100 ? 'three-digits' : ''}" aria-label="${done ? equation(p) : reading(p)}">
    ${parts}<output aria-label="こたえ" class="${done ? 'solved' : empty ? 'blank' : 'entered'} ${p.step === 8 ? 'wide' : ''}">${empty ? '<span aria-hidden="true">?</span>' : val}</output></div>`;
}
export function message(l) {
    const { ex, index, practice, modelStep } = l;
    if (ex.outcome === 'model')
        return modelStep !== null ? 'いっしょに みよう！' : 'こう やって とくよ！';
    if (ex.outcome === 'help')
        return 'いっしょに できたね！';
    if (ex.outcome === 'self')
        return practice ? 'じぶんで できた！' : 'せいかい！';
    if (ex.wrong)
        return 'もういちど やってみよう！';
    if (ex.hint)
        return 'いっしょに かんがえよう！';
    if (ex.choices.length)
        return l.intro ? 'のこりは いくつ？' : 'こたえを えらぼう！';
    if (ex.input)
        return 'できたら「こたえる」！';
    if (practice)
        return 'であった ときの もんだいだよ！';
    if (index === 4)
        return 'さいごの １もん！';
    return 'すうじを おしてね。';
}
export function lessonVoice(l) {
    const { ex, modelStep } = l;
    const model = ex.outcome === 'model';
    const text = reading(ex.problem, !!ex.outcome && modelStep === null);
    const g = guide(ex.problem, modelStep ?? (model ? 999 : ex.move));
    if (model && modelStep === null)
        return g.solve + ' ' + text;
    if (ex.outcome && !model)
        return message(l) + ' ' + text + ' ' + g.solve;
    return text + ((ex.hint || model) && g.text ? ' ' + g.text : '');
}
function feedback(l, g) {
    const { ex, index, modelStep, practice } = l;
    const model = ex.outcome === 'model', playing = modelStep !== null;
    const next = practice ? 'カードへ' : index === 4 ? 'ごほうびを みる' : 'つぎへ';
    const left = 4 - index;
    const award = practice ? '' : `<p class="to-go">${left ? 'あと <b>' + left + '</b> もん！' : '５もん できた！'}${pass}</p>`;
    const stamp = model ? '' : `<div class="mark">${flower}${sparkles(12)}</div>`;
    const replay = model && g.end && !playing ? b('walkStart', svg('replay') + (g.tens ? '１たばずつ みる' : '１こずつ みる'), 'line-button walk-again') : '';
    return `<div class="feedback ${model ? 'watching' : 'correct'}">
    ${stamp}<h2>${message(l)}</h2>
    ${playing ? `<p class="demo-step">${modelStep + 1} / ${g.end}</p>` : award}
    ${playing ? b('skipModel', 'こたえを みる', 'secondary') : b('next', next + svg('next'), 'primary')}
    ${replay}
  </div>`;
}
export function practiceView(p, l) {
    const { ex, index, practice, modelStep } = l;
    const model = ex.outcome === 'model', playing = modelStep !== null;
    const done = !!ex.outcome && !playing, showing = (ex.hint && !done) || model;
    const buddy = face(l.id, p.gear, equipped(p, l.id));
    const g = guide(ex.problem, modelStep ?? (model ? 999 : ex.move));
    const topLeft = practice ? b('galleryBack', svg('back') + 'カード', 'quiet') : b('pause', done && index === 4 ? svg('home') + 'ホーム' : svg('pause') + 'やすむ', 'quiet');
    const meter = practice ? 'カードの １もん' :
        path(index + Number(done || !!l.walking), !done && !l.walking, done) + `<span class="step-number">${index + 1}もんめ</span>`;
    const header = `<header class="quiz-head">${topLeft}
   <div class="progress">${!practice && (p.active?.manual || p.active?.mixDay || p.active?.drill) ? `<strong class="quiz-topic">${p.active?.drill ? '<span class="quiz-review">ふくしゅう　</span>' : ''}${shortUnit(ex.problem.step)}</strong>` : ''}${meter}</div>
   ${b('speak', svg('speaker') + (l.spoken ? 'とじる' : 'きく'), 'quiet', `aria-pressed="${l.spoken}"`)}</header>`;
    const line = done ? g.solve.split('。').filter(Boolean).map(s => `<span>${s.trim()}。</span>`).join('') : message(l);
    const support = `<div class="coach">${buddy}<p>${l.spoken ? reading(ex.problem, done) : line}</p></div>`;
    const left = `<section class="problem">
     ${formula(ex, done, playing)}
     ${showing && l.spoken ? `<p class="spoken">${reading(ex.problem, done)}</p>` : ''}
     ${showing ? diagram(g, model, !!l.walking, !model && ex.wrong > 0 && !ex.input) : l.intro && !done ? groups(ex.problem) : ''}
     ${!showing ? support : ''}
   </section>`;
    const right = done || playing ? feedback(l, g) : keypad(ex);
    return header + `<div class="learning ${showing ? 'with-guide' : ''} ${l.spoken ? 'speaking' : ''} ${ex.choices.length ? 'split-numbers' : ''} ${done || playing ? 'answered' : ''}">${left}<section class="inputarea">${right}</section></div>`;
}
