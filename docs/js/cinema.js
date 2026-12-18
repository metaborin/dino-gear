import { forms, zones } from './islands.js';
import { fx, silence } from './sound.js';
import { svg } from './ui.js';
const dialog = document.querySelector('#cinema');
const panel = document.querySelector('#picture');
const caption = document.querySelector('#caption');
const skip = document.querySelector('#skip');
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const motion = (s) => s.motion === 'full' || (s.motion === 'system' && !reduced.matches);
export const playing = () => dialog.open;
let finish = () => { };
skip.onclick = () => finish();
dialog.oncancel = (e) => { e.preventDefault(); finish(); };
export function interrupt() { if (dialog.open)
    finish(true); }
export function showFilm(kind, gear, s, then, preview = false) {
    if (playing())
        return;
    const pod = kind === 'pod', rescue = kind === 'rescue';
    const [name, , , , file] = forms[gear];
    if (!(motion(s) || preview) || !dialog.showModal) {
        if (kind === 'roar')
            fx('roar', s, gear);
        then();
        return;
    }
    silence();
    const idle = document.querySelector('.idle');
    idle?.pause();
    let active = true;
    let started = false;
    const video = document.createElement('video');
    video.muted = video.defaultMuted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    const stillName = pod ? 'pod' : rescue ? 'zone' + gear : file;
    video.poster = './media/' + stillName + '.webp';
    const src = pod || rescue ? stillName : file + '-' + kind;
    video.src = './media/' + src + '.mp4';
    dialog.className = kind;
    panel.replaceChildren(video);
    caption.innerHTML = rescue ? zones[gear] : pod ? 'カプセル オープン！' : kind === 'roar' ? name + ' <span>ガオーッ！</span>' : name + '<span>に しんか！</span>';
    skip.innerHTML = 'とばす' + svg('next');
    dialog.showModal();
    const playSound = () => {
        if (started || !active)
            return;
        started = true;
        fx(rescue ? 'arrive' : kind, s, gear);
    };
    const timeout = window.setTimeout(() => finish(), 7000);
    let fallback = 0;
    finish = (cancel = false) => {
        if (!active)
            return;
        active = false;
        clearTimeout(timeout);
        clearTimeout(fallback);
        video.onended = video.onerror = video.onplaying = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        panel.replaceChildren();
        silence();
        dialog.close();
        if (idle?.isConnected)
            void idle.play().catch(() => { });
        if (!cancel)
            then();
    };
    const fail = () => {
        if (!active || fallback)
            return;
        playSound();
        panel.innerHTML = `<img src="${video.poster}" alt="">`;
        fallback = window.setTimeout(() => finish(), pod ? 1900 : 2430);
    };
    video.onended = () => finish();
    video.onplaying = playSound;
    video.onerror = fail;
    void video.play().catch(fail);
}
// Tilt only the card under the pointer. Touch scrolling remains native.
let liveCard;
export function release() {
    if (!liveCard)
        return;
    liveCard.classList.remove('tilt');
    liveCard.style.cssText = '';
    liveCard = undefined;
}
function tilt(el, x, y) {
    if (liveCard !== el)
        release();
    liveCard = el;
    el.classList.add('tilt');
    el.style.setProperty('--tx', ((.5 - y) * 23).toFixed(1) + 'deg');
    el.style.setProperty('--ty', ((x - .5) * 29).toFixed(1) + 'deg');
    el.style.setProperty('--u', (x * 100).toFixed(1) + '%');
    el.style.setProperty('--v', (y * 100).toFixed(1) + '%');
    el.style.setProperty('--pos', (x * 65 + y * 35).toFixed(1) + '%');
}
function trackCard(e) {
    if (document.documentElement.classList.contains('reduced'))
        return release();
    const el = e.target.closest('.card:not(.locked)');
    if (!el)
        return release();
    const rect = el.getBoundingClientRect();
    tilt(el, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
}
document.addEventListener('pointermove', trackCard, { passive: true });
document.addEventListener('pointerdown', trackCard, { passive: true });
document.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse')
    release(); });
document.addEventListener('pointercancel', release);
document.documentElement.addEventListener('pointerleave', release);
document.addEventListener('focusout', release);
document.addEventListener('keydown', e => {
    const el = e.target.closest('.card:not(.locked)');
    if (el && !document.documentElement.classList.contains('reduced') && e.key.startsWith('Arrow')) {
        e.preventDefault();
        tilt(el, e.key === 'ArrowLeft' ? .15 : e.key === 'ArrowRight' ? .85 : .5, e.key === 'ArrowUp' ? .15 : e.key === 'ArrowDown' ? .85 : .5);
    }
});
