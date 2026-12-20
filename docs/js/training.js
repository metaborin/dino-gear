import { actor, forms, grades, rarities, rarity, regionSize, roster } from './islands.js';
import { canShowForm, cores, level, stars, trainee } from './session.js';
import { button as b, claw, core, face, glow, image, meter, reel, sparkles, starBadge, statusBar, svg } from './ui.js';
import { startWords } from './path.js';
const target = (id) => 'growth-' + (id < 0 ? 'rex' : id);
const short = (id) => id < 0 ? 'レックス' : roster[id][1];
const canEvolve = (unit) => level(unit) < 2 && unit.power >= (level(unit) + 1) * 3;
export function progress(p, id) {
    const unit = trainee(p, id);
    if (unit.used >= 6)
        return cores(unit) ? 'スター ＋' + cores(unit) : stars(unit) ? 'スター ' + stars(unit) + 'こ' : 'フルそうび！';
    if (cores(unit))
        return canEvolve(unit) ? 'しんか できる！' : 'コアを いれよう';
    return 'あと ' + ((level(unit) + 1) * 3 - unit.used) + 'こで しんか';
}
// Keep the small starter roster simple. Once the list grows, both pickers
// can narrow it using the same rarity labels as the field guide.
export function crew(p, filter) {
    const owned = p.cards.map(c => c.id).sort((a, b) => a - b);
    const all = [-1, ...owned];
    if (owned.length <= regionSize)
        return { ids: all, filters: '' };
    const groups = rarities.map((_, i) => owned.filter(id => rarity[id] === i));
    const active = groups[filter]?.length ? filter : -1;
    const tab = (i, label, n) => b('filter-' + (i < 0 ? 'all' : i), `<span>${label}</span><small>${n}</small>`, i < 0 ? 'rank0' : 'rank' + i, `aria-pressed="${i === active}" ${n ? '' : 'disabled'}`);
    const filters = `<nav class="tier-tabs" aria-label="レアどで えらぶ">
    ${tab(-1, 'ぜんぶ', all.length)}${rarities.map((r, i) => tab(i, r.name, groups[i].length)).join('')}
  </nav>`;
    return { ids: active < 0 ? all : groups[active], filters };
}
export function team(p, selected, filter = -1) {
    const { ids, filters } = crew(p, filter);
    // Keep catalogue order within each group. Sort only this temporary list,
    // never the saved card order or the home and field guide pickers.
    const priority = (id) => {
        const unit = trainee(p, id);
        return canEvolve(unit) ? 3 : cores(unit) ? unit.used < 6 ? 2 : 1 : 0;
    };
    ids.sort((a, b) => priority(b) - priority(a));
    const grid = ids.map(id => {
        const unit = trainee(p, id);
        const pending = cores(unit), rank = level(unit);
        const label = progress(p, id);
        return b(target(id), face(id, p.gear, unit.gear) + `<span class="hero-text">
      <b>${short(id)}${starBadge(stars(unit))}</b>${meter(unit.used, 6, pending)}<small>${pending ? core : ''}${label}</small>
      </span>${svg('next')}`, 'hero-choice trainee rank' + rank + (pending ? ' available' : ''), `aria-label="${id < 0 ? 'レックス' : roster[id][0]}を そだてる　${Math.min(unit.used, 6)} / 6　${label}" aria-pressed="${id === selected}"`);
    }).join('');
    return statusBar('そだてる なかま', ids.length + ' たい', 'growthBack', 'もどる') + `
   <section class="roster training-list">
    <h2>だれを そだてる？</h2>
    <p>しゅやくと おともと レックスは、５もんで コアを １こずつ もらえるよ。</p>
    ${filters}<div class="crew-list">${grid}</div>
   </section>`;
}
// No dinosaur artwork (even a silhouette) in a locked slot.
function secretForm(tier, power) {
    const left = tier * 3 - power;
    const state = left > 0 ? 'あと ' + left + 'こ' : 'しんか できる';
    return `<button type="button" disabled class="choice secret-form${left <= 0 ? ' ready' : ''}"
    aria-label="ひみつの すがた　コア ${tier * 3}こで しんか　${left > 0 ? state : 'コアが そろったよ'}">
    <span class="suit-thumb secret-art" aria-hidden="true">
      <svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-linejoin="round">
        <path d="M40 3 72 21V59L40 77 8 59V21Z" stroke-opacity=".4" stroke-width="1.8"/>
        <path d="M40 9 66 24V56L40 71 14 56V24Z" fill="#0a213a" stroke-width="2.6"/>
        <path d="M20 29V24L34 16M60 51V56L46 64" stroke-width="3"/>
        <path d="M30 32C30 19 51 19 51 31C51 40 40 38 40 46" stroke-width="7" stroke-linecap="round"/>
        <circle cx="40" cy="56" r="4" fill="currentColor" stroke="none"/>
      </svg>
    </span>
    <span><b>ひみつ</b><small>${left > 0 ? svg('lock') : svg('bolt')}${state}</small></span>
  </button>`;
}
export function growth(p, requested, animated, placed = false, id = -1) {
    const unit = trainee(p, id);
    if (!unit)
        return team(p, -1);
    // A stale selection must not load a locked poster, name, or movie.
    const show = canShowForm(p, id, requested) ? requested : unit.gear;
    const suit = actor(show, id, show), unlocked = level(unit);
    const pending = cores(unit), used = unit.used, wearing = unit.gear === show;
    const buddy = id >= 0, active = !buddy || p.hero === id || p.ally === id;
    const ready = canEvolve(unit);
    const count = stars(unit), extra = Math.max(0, unit.power - 6) - count;
    const label = wearing ? 'いまの すがた' : buddy ? grades[show] + ' そうび' : forms[show][1];
    const next = count < 1 ? 'コア １こで スター！' : count < 3 ? 'あと ' + (3 - count) + 'こで きんの ひかり' :
        count < 6 ? 'あと ' + (6 - count) + 'こで にじの ひかり' : 'にじの ひかり！';
    const changing = !wearing;
    const canUse = pending > 0 && !changing;
    const change = !active && !canUse && !changing;
    const missing = (unlocked + 1) * 3 - unit.power;
    const explanation = changing ? 'すきな ときに かえられるよ。' :
        canUse ? ready ? 'コアが そろったよ！' :
            extra ? 'コア ' + pending + 'こで スター ＋' + extra : 'いれると あと ' + missing + 'こで しんか！' :
            change ? 'しゅやくか おともに して、５もん とこう！' :
                used >= 6 ? next : placed ? 'コアを いれたよ！　あと ' + missing + 'こで しんか！' :
                    'あと ' + missing + 'こで しんか！　５もんで １こ';
    const choices = [0, 1, 2].map(i => {
        if (i > unlocked)
            return secretForm(i, unit.power);
        const pose = actor(i, id, i);
        const state = i === unit.gear ? 'いまの すがた' : 'つかえる';
        return b('form-' + i, (buddy ? '<span class="suit-thumb">' + image(pose.file, '', 'fitted') + '</span>' : image(pose.file)) +
            `<span><b>${buddy ? grades[i] : pose.name}</b><small>${state}</small></span>`, 'choice grade' + i + (show === i ? ' selected' : ''), `aria-label="${buddy ? grades[i] + '　' : ''}${pose.name}　${state}" aria-pressed="${show === i}"`);
    }).join('');
    const play = show > 0 && animated ? b('replayEquip', svg('replay') + 'しんかを みる', 'replay') : '';
    const controls = changing ? b('wear', 'この すがたに する', 'primary') :
        canUse ? b('charge', core + (ready ? 'しんか する！' : used >= 6 ? 'スターに する' : 'コアを いれる'), 'primary') :
            change ? b('hero-' + id, svg('crown') + 'しゅやくに する', 'primary') :
                b('start', svg('play') + startWords(p), 'primary');
    const stock = count && !pending ? starBadge(count) :
        `<span class="stock" role="img" aria-label="もっている コア ${pending}こ">${core} ${pending}こ</span>`;
    return statusBar(short(id) + 'を そだてる', stock) + `
   <section class="hero evolution ${buddy ? 'suit grade' + show : ''}">
    <div class="scene">${reel(show, animated, id, show)}${glow(count)}</div>
    <div class="homecopy">
     <div class="location">${claw}${label}</div>
     <h2>${suit.name}</h2><p>${suit.ability}</p>
     <div class="cores ${placed ? 'powerup' : ''}">
       ${used >= 6 ? `<div class="star-total">${count ? starBadge(count) + 'スター' : 'フルそうび！'}${placed && count ? sparkles(16) : ''}</div>` : meter(used, 6, pending)}
       <b>${explanation}</b>
     </div>
     <div class="actions">${controls}</div>
    </div>${play}
   </section>
   <div class="options">${choices}</div>
   <footer class="strip train-nav">
     ${buddy ? b('card-' + id, 'カードへ', 'quiet') : b('book', 'ずかんへ', 'quiet')}
     ${p.cards.length ? b('team', svg('swap') + 'そだてる なかま', 'swap-hero') : ''}
     ${buddy && id !== p.hero && wearing && !change ? b('hero-' + id, svg('home') + 'しゅやくに', 'quiet') : b('hangar', 'ガチャへ' + svg('next'), 'quiet')}
   </footer>`;
}
