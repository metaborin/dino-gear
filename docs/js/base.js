import { actor, goals, grades, members, rarities, rarity, regionOf, regions, regionSize, roster, zones } from './islands.js';
import { equation, expression } from './math.js';
import { byDate, clears, companionRank, continuation, cores, duplicateCores, equipped, focus, getCard, guarantee, isClear, nextRegion, remaining, stars, trainee } from './session.js';
import { button as b, claw, core, face, glow, image, logo, meter, pad, pass, portrait, reel, sparkles, starBadge, statusBar, svg } from './ui.js';
import { path, startWords } from './path.js';
import { canRepeatDrill, solvedCount } from './study.js';
import { crew, progress } from './training.js';
import { mixButton, reviewButton, shortUnit, todayScope, unitButton } from './modes.js';
import { weeklyReview } from './week.js';
import { todayButton } from './weekView.js';
export { growth, team } from './training.js';
const chooseStar = () => b('heroes', svg('crown') + '<b>しゅやく<span>を えらぶ</span></b>', 'swap-hero', 'aria-label="しゅやくを えらぶ"');
const rank = (card) => card ? ['base', 'silver', 'gold'][companionRank(card)] : 'locked';
const count = (n) => `<small>${n} / ${roster.length} たい</small>`;
function fan(p, ids) {
    const pool = Array.from(new Set([...ids, 0, 1, 2])).slice(0, 3);
    return `<span class="fan">${pool.map(id => equipped(p, id) ? image(actor(0, id, equipped(p, id)).file, '', 'fitted') : image('ally' + id)).join('')}</span>`;
}
export function soundSwitch(p) {
    const on = p.settings.sound && p.settings.volume > 0;
    return b('sound', svg(on ? 'speaker' : 'mute') + 'おと ' + (on ? 'オン' : 'オフ'), 'sound', `aria-pressed="${on}"`);
}
export function home(p, animated, slot) {
    const active = continuation(p);
    const unit = trainee(p, p.hero), starCount = stars(unit);
    const star = actor(p.gear, p.hero, equipped(p, p.hero));
    const ally = getCard(p), n = p.cards.length, tickets = p.queue.length;
    const done = active?.results.length ?? 0, complete = !!active && isClear(active);
    const normal = byDate(p);
    const topic = active?.drill ? 'ふくしゅう' : active ? shortUnit(active.mixDay ? active.current.problem.step : active.step) : normal ? todayScope(p) : shortUnit(focus(p));
    const offerMix = !!active || !normal;
    const line = complete ? '５もん できた！' : done ? 'あと ' + (5 - done) + 'もん！' : topic;
    const goal = complete ? 'ごほうび ゲット！' : done ? topic : `５もんで ${pass} ガチャけん！`;
    const team = ally ? b('card-' + ally.id, portrait(ally.id, animated, false, 'portrait', ally.gear) + `<span>おとも<b>${roster[ally.id][1]}</b></span>`, 'companion ' + rank(ally)) : '';
    const primary = b('start', svg(!offerMix ? 'dice' : 'play') + startWords(p), 'primary launch');
    return `<nav class="profile-bar" aria-label="ぼうけんデータ">${b('title', svg('back') + 'タイトルへ', 'quiet')}<span>ぼうけんデータ <strong>${slot}</strong></span></nav><section class="hero">
    <div class="scene">${reel(p.gear, animated, p.hero, equipped(p, p.hero))}${glow(starCount)}</div>
    <div class="homecopy">${logo}
      <div class="mission">
        <div class="location">${done ? path(done, false) : svg('book')}<span>${line}</span></div>
        <h2>${goal}</h2>
      </div>
      <div class="startrow${offerMix ? ' has-mix' : ''}">${primary}${todayButton(weeklyReview(p))}${offerMix ? mixButton() : ''}${unitButton()}${reviewButton()}</div>
    </div>
    ${b('roar', `<span class="pilot ${star.short.length > 7 ? 'long-name' : ''}">${starCount ? starBadge(starCount) : claw}<b>${star.short}</b><small>${svg('burst')}ほえる</small></span>`, 'dino-touch', `aria-label="${star.name}が ほえる"`)}
    ${team}${soundSwitch(p)}
  </section>
  <nav class="dock" aria-label="ホームの メニュー">
    ${b('growth', image(star.file, '', p.hero >= 0 ? 'fitted' : '') + `<span class="docktext"><b>そだてる</b><small>${core}${progress(p, p.hero)}</small></span>`, 'dock-item growing' + (cores(unit) ? ' ready' : ''))}
    ${b('hangar', image('pod') + `<span class="docktext"><b>ガチャ</b><small>${tickets ? pass + tickets + 'かい ひける' : '５もんで １かい'}</small></span>`, 'dock-item gacha' + (tickets ? ' ready' : ''))}
    ${b('book', fan(p, p.cards.map(c => c.id)) + `<span class="docktext"><b>ずかん</b>${count(n)}</span>`, 'dock-item book')}
  </nav>
  <footer class="strip base-nav">
    ${b('help', svg('question') + 'あそびかた', 'quiet')}
    ${n ? chooseStar() : ''}
    ${b('parent', svg('settings') + 'おうちの方へ', 'quiet')}</footer>`;
}
export function rest(p, animated) {
    return `<section class="hero rest"><div class="scene">${reel(p.gear, animated, p.hero, equipped(p, p.hero))}</div>
    <div class="homecopy"><span class="location">${claw}５もん できたね！</span>
    <h1>また あおう！</h1><p>これまでに ${clears(p) * 5}もん がんばったね！</p>
    ${b('home', svg('home') + 'ホーム', 'secondary')}</div></section>`;
}
export function results(p, r, animated) {
    const zone = Math.floor(r.slot / 6);
    const trainees = (r.trained ?? []).filter(id => getCard(p, id));
    const gains = [r.ticket ? pass + 'ガチャけん ＋１' : '', r.core ? core + (trainees.length ? 'レックス コア' : 'コア') + ' ＋１' : '',
        ...trainees.map(id => core + roster[id][1] + ' ＋１')].filter(Boolean);
    const repeat = r.manual && r.step <= p.settings.limit;
    const backToReview = r.drill && !canRepeatDrill(p, r.drill, r.step);
    const last = r.results[4];
    const solved = r.drill ? solvedCount(p, r.results) : 0;
    const daily = r.drill === 'unit' && p.reviewWeek?.done && p.reviewWeek.day === r.day && p.reviewWeek.steps[0] === r.step;
    const praise = solved ? 'まえの もんだいを ' + solved + 'もん ひとりで とけたね！' : last.outcome === 'self' ? '「' + equation(last.problem) + '」も ひとりで できたね！' :
        'さいごまで いっしょに できたね！';
    return `<section class="success zone${zone}">
    ${animated ? `<video class="backdrop idle" aria-label="${zones[zone]}" poster="./media/zone${zone}.webp" autoplay muted playsinline preload="auto" disablepictureinpicture src="./media/zone${zone}.mp4"></video>` : image('zone' + zone, zones[zone], 'backdrop')}
    <div class="success-title"><div class="location">${claw}ミッション ${pad(r.slot + 1)}</div>
    <h1>５もん できた！</h1><h2>${goals[r.slot][1]}</h2></div>
    ${b('again', svg('replay') + 'もういちど ほえる', 'replay', `aria-label="${actor(p.gear, p.hero, equipped(p, p.hero)).name}が もういちど ほえる"`)}
  </section>
  <div class="rewards">
    <div class="prize-copy"><h2>${daily ? '<span>きょうのふくしゅう</span>　' : r.drill ? '<span>ふくしゅう</span>　' : r.mixDay ? '<span>おまかせ</span>　' : r.manual ? `<span>${shortUnit(r.step)}</span>　` : ''}<span>ごほうび ゲット！</span></h2>
    <div class="gain">${gains.map(item => `<b>${item}</b>`).join('')}</div><p>${praise}</p></div>
    <nav class="actions play-more" aria-label="つぎは どうする？">
      ${b('home', svg('home') + 'ホームへ', 'result-home', 'aria-label="ホームへ もどる"')}
      ${backToReview ? b('review', 'ふくしゅうへ' + svg('next'), 'primary') :
        b('repeat', 'もう５もん' + svg('next'), 'primary', r.drill ? 'aria-label="ふくしゅうを もう５もん"' : repeat ? `aria-label="${shortUnit(r.step)}を もう５もん"` : r.mixDay ? 'aria-label="おまかせを もう５もん"' : '')}
      ${p.queue.length ? b('hangar', pass + 'ガチャへ', 'secondary') : b('book', 'ずかんへ', 'secondary')}
      ${b(trainees.length ? 'growth-' + trainees[0] : 'growth-rex', core + 'そだてる', 'secondary')}
      ${unitButton()}
      ${b('rest', 'おしまい', 'quiet')}
    </nav>
  </div>`;
}
function habitats(p, z, drawing = false) {
    const next = drawing && guarantee(p);
    return `<nav class="regions habitats" aria-label="${drawing ? 'ガチャの ばしょ' : 'ずかんの ばしょ'}">${regions.map((zone, i) => {
        const found = regionSize - remaining(p, i).length, complete = found === regionSize;
        const label = zone.split(' ').map(word => `<span>${word}</span>`).join('');
        return b((drawing ? 'area-' : 'zone-') + i, image('buddy' + [0, 10, 17, 19, 24, 35][i], '', 'habitat-image') +
            `<b>${label}</b><small>${complete ? svg('check') : ''}${found} / ${regionSize}</small>`, (i === z ? 'chosen' : '') + (complete ? ' all-found' : ''), `aria-label="${zone}　${found} / ${regionSize}たい" aria-pressed="${i === z}" ${next && complete ? 'disabled' : ''}`);
    }).join('')}</nav>`;
}
function rarityTag(id, small = false) {
    const tier = rarity[id], label = rarities[tier].name;
    return `<span class="rarity-tag rank${tier}" aria-label="${label}"><span class="diamonds" aria-hidden="true">${'<i></i>'.repeat(tier + 1)}</span>${small ? '' : label}</span>`;
}
export function hangar(p, preferred = p.habitat ?? -1) {
    const z = nextRegion(p, preferred), ready = p.queue.length > 0, next = guarantee(p);
    const left = remaining(p, z), full = p.cards.length === roster.length;
    const thumbs = members(z).map(id => {
        const owned = !!getCard(p, id), eligible = !owned || !next;
        const hint = owned ? roster[id][1] : rarity[id] === 2 ? 'スーパー<wbr>レア' : rarities[rarity[id]].name;
        return `<span class="mini rank${rarity[id]}${eligible ? '' : ' excluded'}" aria-label="${owned ? roster[id][0] : 'まだの なかま'}　${rarities[rarity[id]].name}${eligible ? '' : '　こんかいは おやすみ'}">
      <span class="mini-art${owned ? '' : ' unknown'}">${owned ? face(id, p.gear, equipped(p, id)) : image('ally' + id)}
      ${owned ? '<i>' + svg('check') + '</i>' : ''}</span>${rarityTag(id, true)}
      <small>${hint}</small></span>`;
    }).join('');
    const again = startWords(p);
    return statusBar('きょうりゅう ガチャ', pass + ' ' + p.queue.length + 'まい') + `
  <div class="area-heading"><h2>${next ? 'まだ あえる ばしょを えらぼう' : 'ばしょを えらぼう'}</h2>${b('gallery', 'ずかん' + svg('next'), 'see-book')}</div>
  ${habitats(p, z, true)}
  <section class="hangar split">
    ${b('draw', image('pod', 'レスキュー カプセル') + '<i class="scan"></i>', 'pod', ready ? 'aria-label="カプセルを あける"' : 'disabled')}
    <div class="sidecopy">
      <div class="location">${regions[z]}　${regionSize - left.length} / ${regionSize} たい${full ? '　ずかん かんせい！' : ''}</div>
      <h2>${!ready ? '５もんで １かい！' : next ? 'あたらしい なかまだ！' : !left.length ? 'だれの コアかな？' : 'だれが くるかな？'}</h2>
      <div class="miniatures">${thumbs}</div>
      ${next ? `<p class="guaranteed">${svg('star')}つぎは かならず あたらしい なかま！</p>` :
        `<p class="bonus-info">${!left.length ? 'この６たいの だれかに' : 'おなじ なかまが でたら'} <b>${core}コア ＋${duplicateCores}</b></p>`}
      <div class="actions">${ready ? b('draw', 'ガチャを ひく' + svg('next'), 'primary') +
        `<span>${pass} １まい つかう</span>` : b('start', again + svg('next'), 'primary') + unitButton()}</div>
    </div>
  </section>`;
}
export function heroes(p, fromBook, filter = -1) {
    const { ids, filters } = crew(p, filter);
    const choices = ids.map(id => {
        const name = actor(p.gear, id, equipped(p, id)).name;
        const chosen = id === p.hero;
        const label = id < 0 ? 'レックス' : roster[id][1];
        return b(id < 0 ? 'hero-rex' : 'hero-' + id, face(id, p.gear, equipped(p, id)) +
            `<span class="hero-text"><b>${label}</b>${chosen ? '<small>' + svg('star') + 'しゅやく</small>' : ''}</span>${chosen ? svg('check') : svg('next')}`, 'hero-choice', `aria-pressed="${chosen}" aria-label="${name}${chosen ? '　いまの しゅやく' : 'を しゅやくにする'}"`);
    });
    return statusBar('ホームの しゅやく', ids.length + ' たい', fromBook ? 'gallery' : 'home', fromBook ? 'ずかん' : 'ホーム') + `
    <section class="roster">
      <h2>${p.cards.length ? 'だれを しゅやくに する？' : 'いまの しゅやくは レックス！'}</h2>
      ${filters}<div class="crew-list">${choices.join('')}</div>
      ${p.cards.length < roster.length ? `<div class="get-more">${image('pod')}<p>ガチャで あえた なかまも<br>しゅやくに できるよ。</p>${b('hangar', 'ガチャへ' + svg('next'), 'secondary')}</div>` : ''}
    </section>`;
}
function holo(p, id, large, moving) {
    const card = getCard(p, id), here = id === p.ally, name = card ? roster[id][0] : 'まだの なかま ' + (id + 1);
    const main = id === p.hero;
    const badge = card && card.trips >= 3 ? card.trips >= 6 ? 'きん' : 'ぎん' : '';
    const title = card ? roster[id][1] : '？？？';
    const form = card?.gear ? actor(0, id, card.gear) : undefined;
    const css = 'card rank' + rarity[id] + ' ' + rank(card) + (here ? ' chosen' : '') + (large ? ' display-card' : '');
    const content = `<span class="art">${portrait(id, !!card && moving, large, id === 14 ? 'tall' : '', card?.gear)}
    ${card ? '<span class="foil"></span>' + glow(stars(card)) : '<strong>?</strong>'}
    <span class="number">${pad(id + 1)}${card && id !== 14 ? starBadge(stars(card)) : ''}</span>
    ${card && id === 14 ? starBadge(stars(card)) : ''}
    ${card?.checked ? `<span class="checked">${svg('check')}</span>` : ''}
    ${!large && main ? '<span class="main-badge">' + svg('star') + 'しゅやく</span>' : ''}
    ${!large && here ? '<span class="picked">' + (main ? svg('pair') : 'おとも') + '</span>' : ''}
    ${large && card ? '<span class="hear-badge">' + svg('burst') + 'なきごえ</span>' : ''}</span>
    ${rarityTag(id)}
    <span class="idline">${title}${card?.gear ? `<small class="suit-rank grade${card.gear}">${grades[card.gear]}</small>` : badge ? '<small>' + badge + ' カード</small>' : ''}</span>`;
    const attrs = `aria-label="${name} ${rarities[rarity[id]].name} ${badge ? badge + ' カード' : ''}${form ? ' ' + grades[card.gear] + ' ' + form.name : ''}${card && stars(card) ? ' スター ' + stars(card) : ''}${card?.checked ? ' じぶんで できた' : ''}${here ? ' おとも' : ''}${main ? ' ホームの しゅやく' : ''}${card && large ? ' なきごえ' : ''}"`;
    if (large && card)
        return b('hear', content, css, attrs);
    return large ? `<div tabindex="0" role="img" class="${css}" ${attrs}>${content}</div>` :
        b('card-' + id, content, css, attrs);
}
export function gallery(p, z, moving) {
    return statusBar('なかまの ずかん', p.cards.length + ' / ' + roster.length) + habitats(p, z) +
        `<div class="deck">${members(z).map(id => holo(p, id, false, moving)).join('')}</div>
    <footer class="strip with-heroes">${b('home', 'ホーム', 'quiet')}${chooseStar()}${b('hangar', 'ガチャへ' + svg('next'), 'quiet')}</footer>`;
}
export function detail(p, id, reveal, moving, duplicate = false) {
    const ally = getCard(p, id), a = roster[id], z = regionOf(id);
    const trips = ally?.trips ?? 0;
    const badge = trips >= 6 ? 'きん カード！' : `あと ${(trips < 3 ? 3 : 6) - trips}かいで ${trips < 3 ? 'ぎん' : 'きん'}`;
    const memory = ally ? expression(ally.problem) + (ally.problem.op === 'は' ? ' □' : '') : '';
    const homeChoice = id === p.hero ? '' : b('hero-' + id, svg('crown') + 'ホームの しゅやくに する', 'main-action');
    const support = p.ally === id ? '' : b('pair', svg('pair') + 'おともに する', 'primary');
    const train = ally ? b('growth-' + id, core + 'そだてる', (!support ? 'primary' : 'train-card') + (cores(ally) ? ' available' : '')) : '';
    const actions = `<div class="actions recruitment">${homeChoice}${support}${train}</div>`;
    const reunion = ally ? `<div class="trips">${trips}かい いっしょ　${badge}${meter(Math.min(trips, 6))}</div>
    ${actions}
    ${b('practice', (ally.checked ? svg('check') : '') + memory + ' を とく' + svg('next'), 'practice-again')}` : '';
    const change = nextRegion(p, z) !== z;
    const another = guarantee(p) ? svg('star') + 'あたらしい なかまを ひく' : pass + 'もう１かい ひく';
    const also = p.queue.length ? `<div class="draw-again">${change ? '' : b('draw', another, guarantee(p) ? 'practice-again promise' : 'practice-again', `aria-label="もう１かい ひく　のこり ${p.queue.length}まい${guarantee(p) ? '　つぎは あたらしい なかま！' : ''}"`)}${b('hangar', change ? 'あたらしい ばしょへ' : 'ばしょを かえる', 'practice-again')}</div>` :
        b('repeat', (p.active ? (isClear(p.active) ? 'ごほうびを みる' : 'つづきから') : 'もう５もん') + svg('next'), 'practice-again');
    const bonus = duplicate && ally ? `<div class="bonus-grant"><b>${core}コア ＋${duplicateCores}</b>
    <span>もっている コア ${cores(ally)}こ</span></div>` : '';
    return statusBar(reveal ? duplicate ? 'また あえた！' : 'なかま ゲット！' : 'なかま カード', ally ? soundSwitch(p) : 'No. ' + pad(id + 1), reveal ? 'home' : 'gallery', reveal ? 'ホーム' : 'ずかん') + `
    <section class="profile split rank${rarity[id]} ${reveal ? 'reveal' : ''}">
      <div class="exhibit">${reveal && moving ? sparkles(24 + rarity[id] * 10) : ''}${holo(p, id, true, moving)}</div>
      <div class="sidecopy"><div class="location">${regions[z]}${id === p.hero ? '　' + svg('crown') + ' しゅやく' : ''}${id === p.ally ? '　' + svg('pair') + ' おとも' : ''}</div>
       <h2>${ally ? actor(0, id, ally.gear).name : 'まだ いない なかま'}</h2>
       ${ally ? `<p class="talent">${ally.gear ? actor(0, id, ally.gear).ability : 'とくい　' + a[2]}</p>` +
        (reveal ? `${duplicate ? bonus : `<blockquote>「${a[3]}」</blockquote>`}
       ${actions}${also}` : reunion) :
        `<p>この ばしょの ガチャで あえるよ。</p><div class="actions">${b('hangar', 'この ガチャへ' + svg('next'), 'primary')}${b('gallery', 'ずかんへ', 'secondary')}</div>`}
      </div>
    </section>`;
}
