import { actor, forms, roster } from './islands.js';
import { range } from './math.js';
export const pad = (n) => String(n).padStart(2, '0');
const icons = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    swap: '<path d="M3 7h18l-4-4m4 14H3l4 4"/>',
    star: '<path d="m12 2 3 6.6 7 .8-5.1 5 1.3 7L12 18l-6.2 3.4 1.3-7-5.1-5 7-.8Z" fill="currentColor" stroke-width="1.2"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    erase: '<path d="M9 5h12v14H9l-7-7Z M12 9l6 6m0-6-6 6"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4Z M16 9q3 3 0 6 M19 6q5 6 0 12"/>',
    mute: '<path d="M3 9h4l5-4v14l-5-4H3Z M16 9l6 6m0-6-6 6"/>',
    burst: '<path d="M3 11v2m4-6v10m5-14v18m5-15v12m4-9v6"/>',
    bulb: '<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Zm1 4h4"/>',
    check: '<path d="m4 12 5 5 11-11"/>',
    pause: '<path d="M7 5v14M17 5v14" stroke-width="4"/>',
    settings: '<path d="M4 6h3m4 0h9M4 12h9m4 0h3M4 18h4m4 0h8"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
    bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7Z" fill="currentColor"/>',
    ticket: '<path d="M2 6h20v4a2 2 0 1 0 0 4v4H2v-4a2 2 0 0 0 0-4Zm13 2v1m0 3v1m0 3v1"/>',
    shield: '<path d="m12 2 8 3v6q0 6-8 11-8-5-8-11V5Zm-4 9 3 3 5-5"/>',
    home: '<path d="m3 11 9-8 9 8m-16-1v10h5v-6h4v6h5V10"/>',
    replay: '<path d="M4 10a8 8 0 1 1 0 5M3 4v6h6"/>',
    play: '<path d="M7 4v16l13-8Z" fill="currentColor"/>'
};
export const svg = (name) => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3">${icons[name]}</svg>`;
export const button = (go, label, cls = '', attrs = '') => `<button type="button" data-go="${go}" class="${cls}" ${attrs}>${label}</button>`;
export const disabled = (value) => value ? 'disabled' : '';
export const image = (name, alt = '', cls = '') => `<img src="./media/${name}.webp" alt="${alt}" draggable="false" class="${cls}">`;
export function face(id, gear = 0, tier = 0) {
    if (id < 0)
        return image(forms[gear][4], forms[gear][0], 'portrait rex');
    const look = actor(gear, id, tier);
    return tier ? image(look.file, look.name, 'portrait fitted') : image('ally' + id, roster[id][0], 'portrait');
}
export const claw = '<span class="claw" aria-hidden="true"><i></i><i></i><i></i></span>';
export function starBadge(count) {
    if (!count)
        return '';
    return `<span class="star-badge aura${aura(count)}" role="img" aria-label="スター ${count}こ">${svg('star')}${count}</span>`;
}
export const aura = (count) => count >= 6 ? 3 : count >= 3 ? 2 : count ? 1 : 0;
export function glow(count) {
    if (!count)
        return '';
    return `<span class="star-light aura${aura(count)}" aria-hidden="true">${range(12).map(i => `<i style="--sx:${(i * 57 + 26) % 97}%;--sy:${(i * 37 + 11) % 98}%;--lag:-${.3 + i * .41}s"></i>`).join('')}</span>`;
}
export const meter = (n, length = 6, pending = 0) => `<span class="meter" role="img" aria-label="${length}このうち ${Math.min(n, length)}こ${pending ? '　もっている コア ' + pending + 'こ' : ''}">${range(length).map(i => `<i class="${n > i ? 'on' : n + pending > i ? 'banked' : ''}"></i>`).join('')}</span>`;
export const statusBar = (title, data = '', back = 'home', backLabel = 'きちへ') => `<header class="statusbar">${button(back, svg('back') + backLabel, 'quiet')}<h1>${title}</h1><strong>${data}</strong></header>`;
export const logo = `<h1 class="brand">
  <span class="sr">ダイノギア</span>
  <svg viewBox="0 0 504 109" aria-hidden="true" class="logo">
    <defs>
      <linearGradient id="chrome" x2="0" y2="1">
        <stop stop-color="#fff"/><stop offset=".52" stop-color="#fbfdff"/>
        <stop offset=".54" stop-color="#acdafa"/><stop offset="1" stop-color="#f8feff"/>
      </linearGradient>
      <linearGradient id="sun" x2=".3" y2="1">
        <stop stop-color="#fff7a0"/><stop offset=".28" stop-color="#ffda45"/>
        <stop offset="1" stop-color="#ff7623"/>
      </linearGradient>
      <g id="letters" transform="translate(17 7) skewX(-12)">
        <path d="M105 9h20l-3 10h48q-2 57-77 72l-6-17q25-4 40-16l-20-11 11-12 21 10q5-7 6-12h-31Q104 48 89 55l-9-15q20-11 25-31Z M135 2h12l5 13h-13Z M152 0h12l6 15h-13Z"/>
        <path d="M172 48Q209 37 233 8l20 7q-12 16-31 29v45h-22V57l-27 10Z"/>
        <path d="M241 72Q287 56 295 10l24 3q-15 60-69 77Z"/>
        <path d="M346 9l20-3 3 16 35-3 2 17-33 3 3 12 32-3 2 17-30 3 4 20-21 3-4-21-38 3-2-17 36-3-3-12-29 3-2-17 27-3Z M377 4l12-1 5 13-12 1Z M394 1l12-1 6 14-12 1Z"/>
        <path d="M417 15h72q-1 32-26 47l-10-12q-4 26-32 40l-11-17q24-10 24-38h21l-1 10q9-7 11-13h-48Z"/>
      </g>
      <path id="scratches" d="M21 33 47 16 9 87l5-34Z M48 24 76 7 26 98l8-42Z M70 30 94 15 45 96l11-39Z"/>
    </defs>
    <g stroke="#031326" stroke-width="8" stroke-linejoin="round">
      <use href="#scratches"/><use href="#letters" transform="translate(0 5)"/>
    </g>
    <use href="#letters" fill="#1280b8" transform="translate(0 5)"/>
    <use href="#letters" fill="url(#chrome)"/>
    <use href="#scratches" fill="url(#sun)"/>
  </svg>
  <span class="subtitle">けいさんレスキュー</span>
</h1>`;
function loop(file, still, alt, css) {
    return `<video class="${css} idle" ${alt ? 'aria-label="' + alt + '"' : 'aria-hidden="true"'} poster="./media/${still}.webp" autoplay loop muted playsinline preload="auto" disablepictureinpicture src="./media/${file}.mp4"></video>`;
}
export function reel(gear, animated, id = -1, tier = 0) {
    const { name, file } = actor(gear, id, tier);
    const css = 'backdrop' + (id >= 0 ? ' buddy-view' : '');
    return animated ? loop(file + '-idle', file, name, css) : image(file, name, css);
}
// Only the large profile needs the full-resolution loop. The grid and support badge
// use small, square videos to keep simultaneous decoders light on tablets.
export function portrait(id, animated, large = false, css = '', tier = 0) {
    const file = actor(0, id, tier).file;
    const still = tier ? file : 'ally' + id;
    const style = css + (tier ? ' fitted' : '');
    if (!animated)
        return image(still, '', style);
    return loop(file + (large ? '-idle' : '-card'), large ? file : still, '', style + (large ? ' full-view' : ''));
}
export function sparkles(n = 24) {
    return `<div class="sparks" aria-hidden="true">${range(n).map(i => `<i style="--angle:${i * 360 / n}deg;--delay:${i % 4 * .04}s;--travel:${80 + (i * 29) % 114}px"></i>`).join('')}</div>`;
}
