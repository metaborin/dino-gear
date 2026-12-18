import { actor, forms, roster } from './islands.js';
import { range } from './math.js';
export const pad = (n) => String(n).padStart(2, '0');
// A reward keeps the same silhouette across the lesson, home, bag and workshop.
export const pass = `<svg class="prize ticket-art" aria-hidden="true" viewBox="0 0 62 46">
 <g transform="rotate(-11 31 23)" stroke-linejoin="round">
  <path fill="#e48a0e" stroke="#643814" stroke-width="2" d="M5 6H57V18Q48 23 57 28V40H5V28Q14 23 5 18Z"/>
  <path fill="#ffce39" stroke="#fff2ae" stroke-width="2.5" d="M5 5H57V16Q48 21 57 26V37H5V26Q14 21 5 16Z"/>
  <path fill="#fff192" d="M8 7H54V12L11 22Q12 17 8 15Z"/>
  <path d="M43 7V35" stroke="#b65c06" stroke-dasharray="4 3" stroke-width="2.4"/>
  <path d="m26 9 3.6 7.3 8 1.2-5.7 5.7 1.3 8-7.2-3.8-7.3 3.8 1.4-8-5.8-5.7 8-1.2Z" fill="#ff8020" stroke="#9c4a05" stroke-width="1.6"/>
 </g></svg>`;
export const core = `<svg class="prize core-art" aria-hidden="true" viewBox="0 0 48 50" stroke-linejoin="round">
 <path fill="#136ba6" stroke="#032b52" stroke-width="2" d="M24 2 44 13V37L24 48 4 37V13Z"/>
 <path fill="#28baff" stroke="#81faff" stroke-width="2" d="M24 3 43 14V35L24 46 5 35V14Z"/>
 <path fill="#9bfbff" d="M24 3 43 14 34 18 24 12 14 18 5 14Z"/>
 <path fill="#1682d9" d="M5 35 14 30 24 36 34 30 43 35 24 46Z"/>
 <path fill="#07538c" stroke="#035b87" stroke-width="1" d="M24 10 36 17V31L24 38 12 31V17Z"/>
 <path fill="#fff9a3" stroke="#fffadc" stroke-width="1.6" d="M27 14 17 26H23L21 34 31 22H25Z"/>
 </svg>`;
export const flower = `<svg class="flower" viewBox="0 0 108 108" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor">
 <path class="petals" stroke-width="5.4" d="M53 13C59-2 76 3 77 18 92 12 101 27 92 40 110 43 106 64 94 66 104 78 92 95 79 90 78 105 61 107 54 95 45 110 28 101 29 89 13 95 5 80 14 68-3 64 0 46 14 41 3 28 17 12 30 19 31 3 47 2 53 13Z"/>
 <path class="round" pathLength="1" stroke-width="6.4" d="M74 26C47 13 19 35 21 58 23 94 75 96 85 63 91 42 71 21 47 24"/>
 <path stroke-width="4" d="M40 48h.1M65 48h.1M41 60Q53 76 66 60"/>
 </svg>`;
const icons = {
    question: '<circle cx="12" cy="12" r="9.5"/><path d="M8.7 8.8a3.36 3.36 0 1 1 5.7 2.5c-1.44 1.25-2.4 1.37-2.4 3.05M12 17.7h.02"/>',
    pair: '<circle cx="9" cy="7" r="3.3"/><path d="M2 20v-2a6.5 5.5 0 0 1 13 0v2M16 4a3.3 3.3 0 0 1 0 6.5m2 3a5 5 0 0 1 4 5V20"/>',
    book: '<path d="M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2Zm0 0v15"/>',
    hand: '<path d="M8 13V5a2 2 0 0 1 4 0v6m0-2a2 2 0 0 1 4 0v3m0-1a2 2 0 0 1 4 0v4c0 3-2 6-5 6h-3c-3 0-5-2-6-4l-3-4a2 2 0 0 1 3-2l2 2Z"/>',
    crown: '<path d="M4 16 2 6l6 4 4-7 4 7 6-4-2 10ZM5 20h14"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01" stroke-width="3.1"/>',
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
    home: '<path d="m3 11 9-8 9 8m-16-1v10h5v-6h4v6h5V10"/>',
    compare: '<path d="M3 3v18h18M7 5h8v4H7zM7 13h14v4H7z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3 10h18M7.5 14h.2M12 14h.2M16.5 14h.2M7.5 17.5h.2M12 17.5h.2"/>',
    trend: '<path d="M3 3v18h18M6.5 15l4.5-5 3.5 3L21 5M15.5 5H21v5.5"/>',
    chart: '<path d="M3 3v18h18M7 16v-4m5 4V5m5 11V9" />',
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
export const statusBar = (title, data = '', back = 'home', backLabel = 'ホーム') => `<header class="statusbar">${button(back, svg('back') + backLabel, 'quiet')}<h1>${title}</h1><strong>${data}</strong></header>`;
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
