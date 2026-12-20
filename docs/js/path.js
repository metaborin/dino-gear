import { range } from './math.js';
import { byDate, continuation, equipped, isClear } from './session.js';
import { button as b, core, face, image, pass, statusBar, svg } from './ui.js';
export function path(completed, current = true, animate = false) {
    const marked = range(5).map(n => {
        const done = n < completed, now = current && n === completed;
        const style = done ? 'finished' + (animate && n === completed - 1 ? ' earned' : '') : now ? 'now' : '';
        return `<i class="${style}">${done ? svg('check') : n + 1}</i>`;
    }).join('');
    return `<span class="journey" role="img" aria-label="５もんの うち ${completed}もん できた。５もんで ガチャけんと コア">
     ${marked}${pass}</span>`;
}
export function startWords(p) {
    const active = continuation(p);
    return !active ? (byDate(p) ? 'おまかせ ５もん' : '５もん はじめる') : isClear(active) ? 'ごほうびを みる' : 'つづきから';
}
export const helpVoice = (p) => 'いち。おまかせは、いままでに ならった ところから、ごもん でるよ。きょうのふくしゅうなら、おすすめの ごもんだよ。わからないときは、ヒントを おしてね。' +
    'に。ごもん おわると、ガチャけんと コアが もらえるよ。ガチャで なかまを あつめよう。' +
    'さん。そだてるで コアを いれよう。さんこで しんか。ろっこで また しんかするよ。やすむを おしても、つづきから できるよ。' +
    (p.cards.length ? 'しゅやくは ホームに、おともは けいさんに でてくるよ。' : '');
export function howto(p) {
    const card = (n, art, title, copy) => `<li>
    <div class="instructions-art">${art}</div><div class="instructions-copy"><h2><b>${n}</b>${title}</h2><p>${copy}</p></div></li>`;
    return statusBar('あそびかた', b('listen', svg('speaker') + 'きく', 'quiet')) + `
    <section class="instructions">
      <ol>${card(1, `<span class="sample-sum" role="img" aria-label="２ たす １ は ３"><i>●</i><i>●</i><i>◆</i><b>２＋１＝３</b></span>`, 'けいさん しよう！', 'おまかせで ５もん。<br>こまったら ' + svg('bulb') + ' ヒント！')}
      ${card(2, pass + svg('next') + image('pod'), 'ガチャを ひこう！', 'ガチャけん １まいで<br>なかまに あえるよ。')}
      ${card(3, core + svg('next') + face(p.hero, p.gear, equipped(p, p.hero)), 'そだてよう！', '５もんで コア １こ。<br>３こで しんか。<br>６こで また しんか！')}</ol>
      <p class="extra-tip">${svg('calendar')}きょうのふくしゅうで おすすめの ５もん！</p>
      <p class="extra-tip">${svg('pause')}「やすむ」の あとは「つづきから」</p>
      ${p.cards.length ? `<p class="extra-tip">${svg('crown')} しゅやくは ホーム　${svg('pair')} おともは けいさん</p>` : ''}
      ${b('start', svg('play') + startWords(p), 'primary')}
    </section>`;
}
