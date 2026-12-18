import { forms, goals, roster, zones } from './islands.js';
import { expression, range } from './math.js';
import { companionRank, cores, getCard, isClear, level, localDay, nextSlot } from './session.js';
import { button as b, claw, face, image, logo, meter, pad, reel, sparkles, statusBar, svg } from './ui.js';
const rank = (card) => card ? ['base', 'silver', 'gold'][companionRank(card)] : 'locked';
const count = (n) => `<small>${n} / 18 たい</small>`;
function fan(ids, all = false) {
    const pool = Array.from(new Set([...ids, 0, 1, 2])).slice(0, 3);
    return `<span class="fan ${all ? 'all' : ''}">${pool.map(id => image('ally' + id)).join('')}</span>`;
}
export function home(p, animated) {
    const today = localDay(), active = p.active, done = p.days.includes(today);
    const slot = active?.slot ?? nextSlot(p, today), gear = forms[p.gear];
    const ally = getCard(p), n = p.cards.length, tickets = p.queue.length;
    const status = active ? (isClear(active) ? 'クリア！' : `いま ${Math.min(5, active.results.length + 1 - Number(!!active.current.outcome))}もんめ`) : done ? 'きょうは クリア！' : 'ミッション ' + pad(slot + 1);
    const start = active ? (isClear(active) ? 'クリアを みる' : 'つづきから') : done ? 'もう５もん' : '５もん スタート';
    const progress = p.used >= 6 ? 'フルそうび！' : cores(p) ? 'コアを いれよう' : 'あと ' + (level(p) * 3 + 3 - p.used) + 'こで しんか';
    const team = ally ? b('card-' + ally.id, face(ally.id) + `<span>サポート<b>${roster[ally.id][1]}</b></span>`, 'companion ' + rank(ally)) : '';
    const primary = done && !active ? b('rest', 'おしまい', 'primary launch') + b('start', start + svg('next'), 'quiet extra') :
        b('start', start + svg('next'), 'primary launch');
    const sound = b('sound', svg(p.settings.sound ? 'speaker' : 'mute') + 'おと ' + (p.settings.sound ? 'オン' : 'オフ'), 'sound', `aria-pressed="${p.settings.sound}"`);
    return `<section class="hero">
    <div class="scene">${reel(p.gear, animated)}</div>
    <div class="homecopy">${logo}
      <div class="mission">
        <div class="location">${status}<i></i>${zones[Math.floor(slot / 6)]}</div>
        <h2>${done && !active ? 'きょうも おつかれさま！' : goals[slot][0]}</h2>
      </div>
      <div class="startrow">${primary}</div>
    </div>
    ${b('roar', `<span class="pilot">${claw}${gear[0]} ${svg('burst')}</span>`, 'dino-touch', `aria-label="${gear[0]}が ほえる"`)}
    ${team}${sound}
  </section>
  <nav class="dock" aria-label="きちの メニュー">
    ${b('growth', image(gear[4]) + `<span class="docktext"><b>そだてる</b>${meter(p.used)}<small>${progress}</small></span>`, 'dock-item growing' + (cores(p) ? ' ready' : ''))}
    ${b('hangar', image('pod') + `<span class="docktext"><b>ガチャ</b><small>${tickets ? tickets + 'かい ひける！' : n === 18 ? 'みんな そろった！' : done ? 'きょうは おしまい' : '５もんで １かい'}</small></span>`, 'dock-item gacha' + (tickets ? ' ready' : ''))}
    ${b('book', fan(p.cards.map(c => c.id)) + `<span class="docktext"><b>ずかん</b>${count(n)}</span>`, 'dock-item book')}
  </nav>
  <footer class="strip"><span>${svg('shield')}しゅつどう　${p.days.length}にち</span>
    ${b('parent', svg('settings') + 'おうちの方へ', 'quiet')}</footer>`;
}
export function rest(p, animated) {
    return `<section class="hero rest"><div class="scene">${reel(p.gear, animated)}</div>
    <div class="homecopy"><span class="location">${claw}ミッション かんりょう</span>
    <h1>また あおう！</h1><p>きょうも ５もん がんばったね。</p>
    ${b('home', svg('home') + 'きちへ', 'secondary')}</div></section>`;
}
export function results(p, r, animated) {
    const zone = Math.floor(r.slot / 6);
    const ally = getCard(p, r.ally);
    const gains = [r.ticket ? svg('ticket') + 'チケット ＋１' : '', r.core ? svg('bolt') + 'コア ＋１' : '',
        ally && r.first ? roster[ally.id][1] + 'と ' + ally.trips + 'にちめ' : ''].filter(Boolean);
    const last = r.results[4];
    const praise = last.outcome === 'self' ? '「' + expression(last.problem) + (last.problem.op === 'は' ? ' □' : '') + '」も ひとりで できたね！' :
        'さいごまで いっしょに できたね！';
    return `<section class="success zone${zone}">
    ${animated ? `<video class="backdrop idle" aria-label="${zones[zone]}" poster="./media/zone${zone}.webp" autoplay muted playsinline preload="auto" disablepictureinpicture src="./media/zone${zone}.mp4"></video>` : image('zone' + zone, zones[zone], 'backdrop')}
    <div class="success-title"><div class="location">${claw}ミッション ${pad(r.slot + 1)}</div>
    <h1>クリア！</h1><h2>${goals[r.slot][1]}</h2></div>
    ${b('again', svg('replay') + 'もういちど ほえる', 'replay')}
  </section>
  <div class="rewards">
    <div><h2>${r.first ? '５もん やりきった！' : 'れんしゅう かんりょう！'}</h2>
    <div class="gain">${gains.map(item => `<b>${item}</b>`).join('')}</div><p>${praise}</p></div>
    <div class="actions">
    ${p.queue.length ? b('hangar', 'ガチャへ' + svg('next'), 'primary') : ''}
    ${cores(p) ? b('growth', 'そだてる', 'secondary') : b('book', 'ずかんへ', 'secondary')}
    ${b('rest', 'おしまい', 'quiet')}</div></div>`;
}
export function hangar(p) {
    const n = p.cards.length, z = Math.min(2, Math.floor(n / 6)), ready = p.queue.length > 0, goal = n === 18;
    const done = p.days.includes(localDay());
    const thumbs = range(6).map(i => {
        const id = 6 * z + i, owned = !!getCard(p, id);
        return `<span class="mini ${owned ? '' : 'unknown'}">${image('ally' + id, owned ? roster[id][0] : '？')}</span>`;
    }).join('');
    return statusBar('レスキュー ガチャ', goal ? '18 / 18' : svg('ticket') + ' ' + p.queue.length) +
        `<section class="hangar split">
    ${goal ? fan(p.cards.slice(-3).map(c => c.id), true) : b('draw', image('pod', 'レスキュー カプセル') + '<i class="scan"></i>', 'pod', ready ? 'aria-label="カプセルを あける"' : 'disabled')}
    <div class="sidecopy">
      <div class="location">${goal ? 'ずかん かんせい' : zones[z] + '　' + (n - z * 6) + ' / ６たい'}</div>
      <h2>${goal ? '18たい そろった！' : ready ? 'だれが くるかな？' : done ? 'きょうは おしまい！' : '５もんで １かい！'}</h2>
      <div class="miniatures">${thumbs}</div>
      <p>${goal ? 'すきな なかまと でかけよう！' : ready ? 'まだ いない なかまが くるよ。' : done ? 'つぎの しゅつどうを おたのしみに。' : 'きょうの ミッションで チケットを ゲット！'}</p>
      <div class="actions">${ready ? b('draw', 'ガチャを ひく' + svg('next'), 'primary') : goal ? b('book', 'ずかんへ', 'primary') : done ? b('home', 'きちへ', 'secondary') : b('start', (p.active ? 'つづきから' : '５もん スタート') + svg('next'), 'primary')}
      ${ready ? `<span>チケット ${p.queue.length}まい</span>` : ''}</div>
    </div>
  </section>`;
}
export function growth(p, show, animated, placed = false) {
    const gear = forms[show], can = show <= level(p), pending = cores(p);
    const label = !can ? 'あと ' + (gear[3] - p.used) + 'こで しんか' : show === p.gear ? 'そうびちゅう' : gear[1];
    const choices = forms.map((form, i) => b('form-' + i, image(form[4]) + `<span><b>${form[0]}</b><small>${i > level(p) ? svg('lock') + 'コア ' + form[3] + 'こ' : i === p.gear ? 'そうびちゅう' : 'つかえる'}</small></span>`, 'choice' + (show === i ? ' selected' : ''), `aria-pressed="${show === i}"`)).join('');
    return statusBar('レックスを そだてる', svg('bolt') + ' ' + p.used + ' / 6') + `
   <section class="hero evolution ${can ? '' : 'preview'}">
    <div class="scene">${reel(show, animated && can)}</div>
    <div class="homecopy">
     <div class="location">${can ? claw : svg('lock')}${label}</div>
     <h2>${gear[0]}</h2><p>${gear[2]}</p>
     <div class="cores ${placed ? 'powerup' : ''}">${meter(p.used)}<b>${pending ? 'もっている コア ' + pending + 'こ' : p.used === 6 ? 'ぜんぶ そろった！' : '１にちに １こ もらえるよ'}</b></div>
     <div class="actions">
      ${pending ? b('charge', svg('bolt') + 'コアを いれる', 'primary') : ''}
      ${can && p.gear !== show ? b('wear', 'そうびする', pending ? 'secondary' : 'primary') : ''}
      ${!pending && (!can || p.gear === show) ? b('home', 'きちへ', 'secondary') : ''}
     </div>
    </div>
   </section><div class="options">${choices}</div>
   <footer class="strip">${b('book', 'ずかんへ', 'quiet')}${b('hangar', 'ガチャへ' + svg('next'), 'quiet')}</footer>`;
}
function holo(p, id, large = false) {
    const card = getCard(p, id), here = id === p.ally, name = card ? roster[id][0] : 'まだの なかま ' + (id + 1);
    const badge = card && card.trips >= 3 ? card.trips >= 6 ? 'きん' : 'ぎん' : '';
    const title = card ? roster[id][1] : '？？？';
    const css = 'card ' + rank(card) + (here ? ' chosen' : '') + (large ? ' display-card' : '');
    const content = `<span class="art">${image('ally' + id)}
    ${card ? '<span class="foil"></span>' : '<strong>?</strong>'}
    <span class="number">${pad(id + 1)}</span>
    ${card?.checked ? `<span class="checked">${svg('check')}</span>` : ''}
    ${here ? '<span class="picked">いっしょ</span>' : ''}</span>
    <span class="idline">${title}${badge ? '<small>' + badge + '</small>' : ''}</span>`;
    const attrs = `aria-label="${name} ${badge}${card?.checked ? ' じぶんで できた' : ''}${here ? ' いっしょ' : ''}"`;
    return large ? `<div tabindex="0" role="img" class="${css}" ${attrs}>${content}</div>` :
        b('card-' + id, content, css, attrs);
}
export function gallery(p, z) {
    return statusBar('なかまの ずかん', p.cards.length + ' / 18') +
        `<nav class="regions" aria-label="しま">${zones.map((zone, i) => b('zone-' + i, zone, i === z ? 'chosen' : '', `aria-pressed="${i === z}"`)).join('')}</nav>
    <div class="deck">${range(6).map(i => holo(p, z * 6 + i)).join('')}</div>
    <footer class="strip">${b('home', 'きちへ', 'quiet')}${b('hangar', 'ガチャへ' + svg('next'), 'quiet')}</footer>`;
}
export function detail(p, id, reveal = false) {
    const ally = getCard(p, id), a = roster[id], z = Math.floor(id / 6);
    const days = ally?.trips ?? 0;
    const badge = days >= 6 ? 'きん カード！' : `あと ${(days < 3 ? 3 : 6) - days}にちで ${days < 3 ? 'ぎん' : 'きん'}`;
    const memory = ally ? expression(ally.problem) + (ally.problem.op === 'は' ? ' □' : '') : '';
    const reunion = ally ? `<div class="trips">いっしょに ${days}にち　／　${badge}${meter(Math.min(days, 6))}</div>
    <div class="actions">
      ${b('practice', (ally.checked ? svg('check') : '') + memory + ' を とく', 'secondary')}
      ${b('pair', p.ally === id ? 'いっしょに きちへ' : 'いっしょに いく' + svg('next'), 'primary')}
    </div>` : '';
    return statusBar(reveal ? 'なかま ゲット！' : 'たいん カード', 'No. ' + pad(id + 1), reveal ? 'home' : 'gallery', reveal ? 'きちへ' : 'ずかん') + `
    <section class="profile split ${reveal ? 'reveal' : ''}">
      <div class="exhibit">${reveal ? sparkles() : ''}${holo(p, id, true)}</div>
      <div class="sidecopy"><div class="location">${zones[z]}</div>
       <h2>${ally ? a[0] : 'まだ いない なかま'}</h2>
       ${ally ? `<p>とくいなこと　${a[2]}</p>` +
        (reveal ? `<blockquote>「${a[3]}」</blockquote>
       <div class="actions">${b('pair', 'いっしょに いく' + svg('next'), 'primary')}${b('home', 'あとで えらぶ', 'quiet')}</div>` : reunion) :
        `<p>この しまの ガチャで あえるよ。</p><div class="actions">${b('gallery', 'ずかんへ', 'secondary')}</div>`}
      </div>
    </section>`;
}
