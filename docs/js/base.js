import { actor, goals, grades, roster, zones } from './islands.js';
import { expression, range } from './math.js';
import { clears, companionRank, cores, duplicateCores, equipped, getCard, guarantee, isClear, nextSlot, stars, trainee, unfinished } from './session.js';
import { button as b, claw, face, glow, image, logo, meter, pad, portrait, reel, sparkles, starBadge, statusBar, svg } from './ui.js';
import { progress } from './training.js';
import { shortUnit, unitButton } from './modes.js';
export { growth, team } from './training.js';
const chooseStar = () => b('heroes', svg('swap') + 'しゅやくを えらぶ', 'swap-hero');
const rank = (card) => card ? ['base', 'silver', 'gold'][companionRank(card)] : 'locked';
const count = (n) => `<small>${n} / 18 たい</small>`;
function fan(p, ids) {
    const pool = Array.from(new Set([...ids, 0, 1, 2])).slice(0, 3);
    return `<span class="fan">${pool.map(id => equipped(p, id) ? image(actor(0, id, equipped(p, id)).file, '', 'fitted') : image('ally' + id)).join('')}</span>`;
}
export function soundSwitch(p) {
    const on = p.settings.sound && p.settings.volume > 0;
    return b('sound', svg(on ? 'speaker' : 'mute') + 'おと ' + (on ? 'オン' : 'オフ'), 'sound', `aria-pressed="${on}"`);
}
export function home(p, animated) {
    const active = p.active ?? unfinished(p, -1);
    const slot = p.active?.slot ?? nextSlot(p), unit = trainee(p, p.hero), starCount = stars(unit);
    const star = actor(p.gear, p.hero, equipped(p, p.hero));
    const ally = getCard(p), n = p.cards.length, tickets = p.queue.length;
    const status = active ? (isClear(active) ? 'クリア！' : `いま ${Math.min(5, active.results.length + 1 - Number(!!active.current.outcome))}もんめ`) : 'ミッション ' + pad(slot + 1);
    const start = active ? (isClear(active) ? 'クリアを みる' : 'つづきから') : '５もん スタート';
    const team = ally ? b('card-' + ally.id, portrait(ally.id, animated, false, 'portrait', ally.gear) + `<span>サポート<b>${roster[ally.id][1]}</b></span>`, 'companion ' + rank(ally)) : '';
    const primary = b('start', start + svg('next'), 'primary launch');
    return `<section class="hero">
    <div class="scene">${reel(p.gear, animated, p.hero, equipped(p, p.hero))}${glow(starCount)}</div>
    <div class="homecopy">${logo}
      <div class="mission">
        <div class="location">${status}<i></i>${active?.manual ? shortUnit(active.step) : zones[Math.floor(slot / 6)]}</div>
        <h2>${goals[slot][0]}</h2>
      </div>
      <div class="startrow">${primary}${unitButton()}</div>
    </div>
    ${b('roar', `<span class="pilot ${star.short.length > 7 ? 'long-name' : ''}">${starCount ? starBadge(starCount) : claw}${star.short} ${svg('burst')}</span>`, 'dino-touch', `aria-label="${star.name}が ほえる"`)}
    ${team}${soundSwitch(p)}
  </section>
  <nav class="dock" aria-label="きちの メニュー">
    ${b('growth', image(star.file, '', p.hero >= 0 ? 'fitted' : '') + `<span class="docktext"><b>そだてる</b>${meter(unit.used, 6, cores(unit))}<small>${progress(p, p.hero)}</small></span>`, 'dock-item growing' + (cores(unit) ? ' ready' : ''))}
    ${b('hangar', image('pod') + `<span class="docktext"><b>ガチャ</b><small>${tickets ? tickets + 'かい ひける！' : '５もんで １かい'}</small></span>`, 'dock-item gacha' + (tickets ? ' ready' : ''))}
    ${b('book', fan(p, p.cards.map(c => c.id)) + `<span class="docktext"><b>ずかん</b>${count(n)}</span>`, 'dock-item book')}
  </nav>
  <footer class="strip with-heroes"><span>${svg('shield')}しゅつどう　${clears(p)}かい</span>
    ${chooseStar()}
    ${b('parent', svg('settings') + 'おうちの方へ', 'quiet')}</footer>`;
}
export function rest(p, animated) {
    return `<section class="hero rest"><div class="scene">${reel(p.gear, animated, p.hero, equipped(p, p.hero))}</div>
    <div class="homecopy"><span class="location">${claw}ミッション かんりょう</span>
    <h1>また あおう！</h1><p>これまでに ${clears(p) * 5}もん がんばったね！</p>
    ${b('home', svg('home') + 'きちへ', 'secondary')}</div></section>`;
}
export function results(p, r, animated) {
    const zone = Math.floor(r.slot / 6);
    const trainees = (r.trained ?? []).filter(id => getCard(p, id));
    const gains = [r.ticket ? svg('ticket') + 'ガチャけん ＋１' : '', r.core ? svg('bolt') + (trainees.length ? 'レックス コア' : 'コア') + ' ＋１' : '',
        ...trainees.map(id => svg('bolt') + roster[id][1] + ' ＋１')].filter(Boolean);
    const repeat = r.manual && r.step <= p.settings.limit;
    const last = r.results[4];
    const praise = last.outcome === 'self' ? '「' + expression(last.problem) + (last.problem.op === 'は' ? ' □' : '') + '」も ひとりで できたね！' :
        'さいごまで いっしょに できたね！';
    return `<section class="success zone${zone}">
    ${animated ? `<video class="backdrop idle" aria-label="${zones[zone]}" poster="./media/zone${zone}.webp" autoplay muted playsinline preload="auto" disablepictureinpicture src="./media/zone${zone}.mp4"></video>` : image('zone' + zone, zones[zone], 'backdrop')}
    <div class="success-title"><div class="location">${claw}ミッション ${pad(r.slot + 1)}</div>
    <h1>クリア！</h1><h2>${goals[r.slot][1]}</h2></div>
    ${b('again', svg('replay') + 'もういちど ほえる', 'replay', `aria-label="${actor(p.gear, p.hero, equipped(p, p.hero)).name}が もういちど ほえる"`)}
  </section>
  <div class="rewards">
    <div class="prize-copy"><h2>${r.manual ? `<span>${shortUnit(r.step)}</span>　` : ''}<span>５もん やりきった！</span></h2>
    <div class="gain">${gains.map(item => `<b>${item}</b>`).join('')}</div><p>${praise}</p></div>
    <div class="actions play-more">
      ${p.queue.length ? b('hangar', svg('ticket') + 'ガチャへ', 'primary') : b('book', 'ずかんへ', 'primary')}
      ${b('repeat', 'もう５もん' + svg('next'), 'secondary', repeat ? `aria-label="${shortUnit(r.step)}を もう５もん"` : '')}
      ${b(trainees.length ? 'growth-' + trainees[0] : 'growth-rex', svg('bolt') + 'そだてる', 'quiet')}
      ${b('rest', 'おしまい', 'quiet')}
      ${unitButton()}
    </div>
  </div>`;
}
export function hangar(p) {
    const n = p.cards.length, full = n === 18, z = Math.min(2, Math.floor(n / 6)), ready = p.queue.length > 0;
    const thumbs = range(full ? 18 : 6).map(i => {
        const id = full ? i : 6 * z + i, owned = !!getCard(p, id);
        return `<span class="mini ${owned ? '' : 'unknown'}">${owned ? face(id, p.gear, equipped(p, id)) : image('ally' + id, '？')}</span>`;
    }).join('');
    const active = p.active ?? unfinished(p, -1);
    const next = guarantee(p), again = active ? (isClear(active) ? 'クリアを みる' : 'つづきから') : '５もん スタート';
    return statusBar('レスキュー ガチャ', svg('ticket') + ' ' + p.queue.length + 'まい') + `
  <section class="hangar split">
    ${b('draw', image('pod', 'レスキュー カプセル') + '<i class="scan"></i>', 'pod', ready ? 'aria-label="カプセルを あける"' : 'disabled')}
    <div class="sidecopy">
      <div class="location">${full ? 'ずかん かんせい　18 / 18' : zones[z] + '　' + (n - z * 6) + ' / ６たい'}</div>
      <h2>${!ready ? '５もんで １かい！' : next ? 'あと ' + (6 - n % 6) + 'たい！' : full ? 'だれの コアかな？' : 'だれが くるかな？'}</h2>
      <div class="miniatures ${full ? 'complete' : ''}">${thumbs}</div>
      ${next ? `<p class="guaranteed">${svg('star')}つぎは かならず あたらしい なかま！</p>` :
        `<p class="bonus-info">${full ? '18たいの だれかに' : 'おなじ なかまが でたら'} <b>${svg('bolt')}コア ＋${duplicateCores}</b></p>`}
      <div class="actions">${ready ? b('draw', 'ガチャを ひく' + svg('next'), 'primary') +
        `<span>ガチャけん ${p.queue.length}まい</span>` : b('start', again + svg('next'), 'primary') + unitButton()}</div>
    </div>
  </section>`;
}
export function heroes(p, fromBook) {
    const ids = [-1, ...p.cards.map(c => c.id).sort((a, b) => a - b)];
    const choices = ids.map(id => {
        const name = actor(p.gear, id, equipped(p, id)).name;
        const chosen = id === p.hero;
        const label = id < 0 ? 'レックス' : roster[id][1];
        return b(id < 0 ? 'hero-rex' : 'hero-' + id, face(id, p.gear, equipped(p, id)) +
            `<span class="hero-text"><b>${label}</b>${chosen ? '<small>' + svg('star') + 'しゅやく</small>' : ''}</span>${chosen ? svg('check') : svg('next')}`, 'hero-choice', `aria-pressed="${chosen}" aria-label="${name}${chosen ? '　いまの しゅやく' : 'を しゅやくにする'}"`);
    });
    return statusBar('ホームの しゅやく', ids.length + ' たい', fromBook ? 'gallery' : 'home', fromBook ? 'ずかん' : 'きちへ') + `
    <section class="roster">
      <h2>${p.cards.length ? 'だれを しゅやくに する？' : 'いまの しゅやくは レックス！'}</h2>
      <div class="crew-list">${choices.join('')}</div>
      ${p.cards.length < roster.length ? `<div class="get-more">${image('pod')}<p>ガチャで あえた なかまも<br>しゅやくに できるよ。</p>${b('hangar', 'ガチャへ' + svg('next'), 'secondary')}</div>` : ''}
    </section>`;
}
function holo(p, id, large, moving) {
    const card = getCard(p, id), here = id === p.ally, name = card ? roster[id][0] : 'まだの なかま ' + (id + 1);
    const main = id === p.hero;
    const badge = card && card.trips >= 3 ? card.trips >= 6 ? 'きん' : 'ぎん' : '';
    const title = card ? roster[id][1] : '？？？';
    const form = card?.gear ? actor(0, id, card.gear) : undefined;
    const css = 'card ' + rank(card) + (here ? ' chosen' : '') + (large ? ' display-card' : '');
    const content = `<span class="art">${portrait(id, !!card && moving, large, id === 14 ? 'tall' : '', card?.gear)}
    ${card ? '<span class="foil"></span>' + glow(stars(card)) : '<strong>?</strong>'}
    <span class="number">${pad(id + 1)}${card && id !== 14 ? starBadge(stars(card)) : ''}</span>
    ${card && id === 14 ? starBadge(stars(card)) : ''}
    ${card?.checked ? `<span class="checked">${svg('check')}</span>` : ''}
    ${!large && main ? '<span class="main-badge">' + svg('star') + 'しゅやく</span>' : ''}
    ${!large && here ? '<span class="picked">' + (main ? svg('shield') : 'いっしょ') + '</span>' : ''}
    ${large && card ? '<span class="hear-badge">' + svg('burst') + 'なきごえ</span>' : ''}</span>
    <span class="idline">${title}${card?.gear ? `<small class="suit-rank grade${card.gear}">${grades[card.gear]}</small>` : badge ? '<small>' + badge + ' カード</small>' : ''}</span>`;
    const attrs = `aria-label="${name} ${badge ? badge + ' カード' : ''}${form ? ' ' + grades[card.gear] + ' ' + form.name : ''}${card && stars(card) ? ' スター ' + stars(card) : ''}${card?.checked ? ' じぶんで できた' : ''}${here ? ' いっしょ' : ''}${main ? ' ホームの しゅやく' : ''}${card && large ? ' なきごえ' : ''}"`;
    if (large && card)
        return b('hear', content, css, attrs);
    return large ? `<div tabindex="0" role="img" class="${css}" ${attrs}>${content}</div>` :
        b('card-' + id, content, css, attrs);
}
export function gallery(p, z, moving) {
    return statusBar('なかまの ずかん', p.cards.length + ' / 18') +
        `<nav class="regions" aria-label="しま">${zones.map((zone, i) => b('zone-' + i, zone, i === z ? 'chosen' : '', `aria-pressed="${i === z}"`)).join('')}</nav>
    <div class="deck">${range(6).map(i => holo(p, z * 6 + i, false, moving)).join('')}</div>
    <footer class="strip with-heroes">${b('home', 'きちへ', 'quiet')}${chooseStar()}${b('hangar', 'ガチャへ' + svg('next'), 'quiet')}</footer>`;
}
export function detail(p, id, reveal, moving, duplicate = false) {
    const ally = getCard(p, id), a = roster[id], z = Math.floor(id / 6);
    const trips = ally?.trips ?? 0;
    const badge = trips >= 6 ? 'きん カード！' : `あと ${(trips < 3 ? 3 : 6) - trips}かいで ${trips < 3 ? 'ぎん' : 'きん'}`;
    const memory = ally ? expression(ally.problem) + (ally.problem.op === 'は' ? ' □' : '') : '';
    const homeChoice = id === p.hero ?
        b('home', svg('star') + 'しゅやく・きちへ', 'main-action selected-star') :
        b('hero-' + id, svg('home') + 'ホームの しゅやくにする', 'main-action');
    const support = b('pair', p.ally === id ? 'いっしょに きちへ' : 'いっしょに いく' + svg('next'), 'primary');
    const train = ally ? b('growth-' + id, svg('bolt') + 'そだてる', 'train-card' + (cores(ally) ? ' available' : '')) : '';
    const actions = `<div class="actions recruitment">${homeChoice}${support}${train}</div>`;
    const reunion = ally ? `<div class="trips">${trips}かい いっしょ　${badge}${meter(Math.min(trips, 6))}</div>
    ${actions}
    ${b('practice', (ally.checked ? svg('check') : '') + memory + ' を とく' + svg('next'), 'practice-again')}` : '';
    const also = p.queue.length ? b('draw', svg('ticket') + 'もう１かい ひく（' + p.queue.length + 'まい）', 'practice-again') :
        b('repeat', (p.active ? (isClear(p.active) ? 'クリアを みる' : 'つづきから') : 'もう５もん') + svg('next'), 'practice-again');
    const bonus = duplicate && ally ? `<div class="bonus-grant"><b>${svg('bolt')}コア ＋${duplicateCores}</b>
    <span>もっている コア ${cores(ally)}こ</span></div>` : '';
    return statusBar(reveal ? duplicate ? 'また あえた！' : 'なかま ゲット！' : 'たいん カード', ally ? soundSwitch(p) : 'No. ' + pad(id + 1), reveal ? 'home' : 'gallery', reveal ? 'きちへ' : 'ずかん') + `
    <section class="profile split ${reveal ? 'reveal' : ''}">
      <div class="exhibit">${reveal ? sparkles() : ''}${holo(p, id, true, moving)}</div>
      <div class="sidecopy"><div class="location">${zones[z]}${id === p.ally ? '　' + svg('shield') + ' サポート' : ''}</div>
       <h2>${ally ? actor(0, id, ally.gear).name : 'まだ いない なかま'}</h2>
       ${ally ? `<p class="talent">${ally.gear ? actor(0, id, ally.gear).ability : 'とくい　' + a[2]}</p>` +
        (reveal ? `${duplicate ? bonus : `<blockquote>「${a[3]}」</blockquote>`}
       ${actions}${also}` : reunion) :
        `<p>この しまの ガチャで あえるよ。</p><div class="actions">${b('gallery', 'ずかんへ', 'secondary')}</div>`}
      </div>
    </section>`;
}
