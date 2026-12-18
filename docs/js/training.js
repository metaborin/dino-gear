import { actor, forms, grades, rarities, rarity, regionSize, roster } from './islands.js';
import { cores, level, stars, trainee } from './session.js';
import { button as b, claw, face, glow, image, meter, reel, sparkles, starBadge, statusBar, svg } from './ui.js';
const target = (id) => 'growth-' + (id < 0 ? 'rex' : id);
const short = (id) => id < 0 ? 'レックス' : roster[id][1];
export function progress(p, id) {
    const unit = trainee(p, id);
    if (unit.used >= 6)
        return cores(unit) ? 'スター ＋' + cores(unit) : stars(unit) ? 'スター ' + stars(unit) + 'こ' : 'フルそうび！';
    if (cores(unit))
        return unit.used + cores(unit) >= (level(unit) + 1) * 3 ? 'しんか できる！' : 'コアを いれよう';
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
    const grid = ids.map(id => {
        const unit = trainee(p, id);
        const pending = cores(unit), rank = level(unit);
        const label = progress(p, id);
        return b(target(id), face(id, p.gear, unit.gear) + `<span class="hero-text">
      <b>${short(id)}${starBadge(stars(unit))}</b>${meter(unit.used, 6, pending)}<small>${pending ? svg('bolt') : ''}${label}</small>
      </span>${svg('next')}`, 'hero-choice trainee rank' + rank + (pending ? ' available' : ''), `aria-label="${id < 0 ? 'レックス' : roster[id][0]}を そだてる　${Math.min(unit.used, 6)} / 6　${label}" aria-pressed="${id === selected}"`);
    }).join('');
    return statusBar('そだてる なかま', ids.length + ' たい', 'growthBack', 'もどる') + `
   <section class="roster training-list">
    <h2>だれを そだてる？</h2>
    <p>５もんごとに コア １こずつ！　６この あとは スターに なるよ。</p>
    ${filters}<div class="crew-list">${grid}</div>
   </section>`;
}
// All three poses can be inspected. Spending cores and wearing a suit are
// separate actions. Previewing a locked form never updates the notebook.
export function growth(p, show, animated, placed = false, id = -1) {
    const unit = trainee(p, id);
    if (!unit)
        return team(p, -1);
    const suit = actor(show, id, show), unlocked = level(unit), open = show <= unlocked;
    const pending = cores(unit), used = unit.used, wearing = unit.gear === show;
    const buddy = id >= 0, active = p.hero === id || p.ally === id;
    const ready = unlocked < 2 && used + pending >= (unlocked + 1) * 3;
    const count = stars(unit), extra = Math.max(0, unit.power - 6) - count;
    const label = !open ? 'みほん　コア ' + show * 3 + 'こで しんか' : wearing ? 'そうびちゅう' : buddy ? grades[show] + ' そうび' : forms[show][1];
    const next = count < 1 ? 'コア １こで スター！' : count < 3 ? 'あと ' + (3 - count) + 'こで きんの ひかり' :
        count < 6 ? 'あと ' + (6 - count) + 'こで にじの ひかり' : 'にじの ひかり！';
    const explanation = pending ? 'もっている コア ' + pending + 'こ' + (extra ? '　スター ＋' + extra : ready ? '　しんか できる！' : '') :
        used >= 6 ? next : buddy && !active ? 'しゅやくか サポートで コアを ゲット！' : '５もん クリアで コア １こ！';
    const choices = [0, 1, 2].map(i => {
        const pose = actor(i, id, i), locked = i > unlocked;
        const state = locked ? svg('lock') + 'コア ' + i * 3 + 'こ' : i === unit.gear ? 'そうびちゅう' : 'つかえる';
        return b('form-' + i, (buddy ? '<span class="suit-thumb">' + image(pose.file, '', 'fitted') + '</span>' : image(pose.file)) +
            `<span><b>${buddy ? grades[i] : pose.name}</b><small>${state}</small></span>`, 'choice grade' + i + (show === i ? ' selected' : ''), `aria-label="${buddy ? grades[i] + '　' : ''}${pose.name}　${locked ? 'コア ' + i * 3 + 'こ' : state}" aria-pressed="${show === i}"`);
    }).join('');
    const change = buddy && !active && wearing && used < 6 && !pending;
    const play = open && show > 0 && animated ? b('replayEquip', svg('replay') + 'しんかを みる', 'replay') : '';
    const controls = [
        pending ? b('charge', svg('bolt') + 'コアを いれる', 'primary') : '',
        open && !wearing ? b('wear', 'そうびする', pending ? 'secondary' : 'primary') : '',
        change ? b('hero-' + id, svg('home') + 'しゅやくにする', open && !wearing ? 'secondary' : 'primary') : '',
        !pending && !change && (!open || wearing) ? b('home', 'きちへ', 'secondary') : ''
    ].join('');
    return statusBar(short(id) + 'を そだてる', (count ? starBadge(count) : svg('bolt') + ' ' + Math.min(used, 6) + ' / 6')) + `
   <section class="hero evolution ${open ? '' : 'preview'} ${buddy ? 'suit grade' + show : ''}">
    <div class="scene">${reel(show, animated && open, id, show)}${glow(count)}</div>
    <div class="homecopy">
     <div class="location">${open ? claw : svg('lock')}${label}</div>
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
