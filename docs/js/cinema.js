import { actor, zones } from './islands.js';
import { podDuration, podFile, podOpensAt, podRankAt, podTitle } from './capsule.js';
import { fx, prepareCall, silence } from './sound.js';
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
// Every loop is muted, including the thumbnails. Stop all of them while a
// full-screen movie is playing. Explicitly release a previous screen's decoders.
const loops = () => document.querySelectorAll('#stage video.idle');
function play(element) {
    if (!element.isConnected || playing() || document.hidden || element.ended)
        return;
    void element.play().catch(() => { });
}
export function discardLoops() {
    for (const element of loops()) {
        element.onerror = null;
        element.pause();
        element.removeAttribute('src');
        element.load();
    }
}
export function startLoops() {
    for (const element of loops()) {
        element.muted = element.defaultMuted = true;
        element.onerror = () => {
            if (!element.isConnected)
                return;
            const still = document.createElement('img');
            still.src = element.poster;
            still.className = element.className;
            still.alt = element.getAttribute('aria-label') || '';
            element.replaceWith(still);
        };
        if (element.error)
            element.onerror(new Event('error'));
        else
            play(element);
    }
}
export function pauseLoops() { for (const video of loops())
    video.pause(); }
export function resumeLoops() { for (const video of loops())
    play(video); }
export function showFilm(kind, gear, s, then, preview = false, tier = 0) {
    if (playing())
        return;
    const pod = kind === 'pod', rescue = kind === 'rescue';
    const buddy = kind === 'buddy', cries = buddy || kind === 'roar';
    const fitting = kind === 'equip' && tier > 0;
    const { name, file, cry } = buddy || fitting ? actor(0, gear, tier) : actor(gear);
    silence();
    if (cries && s.sound && s.volume)
        void prepareCall(buddy ? gear : -1);
    if (!(motion(s) || preview) || !dialog.showModal) {
        if (cries)
            fx(kind, s, gear, tier);
        then();
        return;
    }
    pauseLoops();
    let active = true;
    let started = false;
    const video = document.createElement('video');
    video.muted = video.defaultMuted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    const stillName = pod ? 'pod' : rescue ? 'zone' + gear : file;
    // The poster can be visible before the first frame on a slow connection.
    const poster = kind !== 'equip' ? stillName : fitting ? actor(0, gear, tier - 1).file : actor(gear - 1).file;
    video.poster = './media/' + poster + '.webp';
    const src = pod ? podFile(tier) : rescue ? stillName : file + '-' + (buddy ? 'roar' : kind);
    video.src = './media/' + src + '.mp4';
    dialog.className = kind + (pod ? ' rank0' : fitting ? ' buddy' : '');
    panel.replaceChildren(video);
    caption.innerHTML = rescue ? zones[gear] : pod ? podTitle(-1) : cries ? name + ' <span>' + cry + '</span>' : 'しんかちゅう…';
    const reveal = () => {
        video.ontimeupdate = null;
        caption.innerHTML = name + '<span>に しんか！</span>';
    };
    if (kind === 'equip')
        video.ontimeupdate = () => {
            if (active && video.currentTime >= video.duration * .55)
                reveal();
        };
    skip.innerHTML = 'とばす' + svg('next');
    dialog.showModal();
    let phase = -1, opened = false, frame = 0, fallback = 0;
    const playSound = () => {
        if (started || !active)
            return;
        started = true;
        if (pod)
            fx('pod', s);
        else
            fx(rescue ? 'arrive' : kind, s, gear, tier);
    };
    // Drive the meter from decoded playback. A slow connection or paused tab
    // must not reveal the final rarity while the orange capsule is still on screen.
    const showPhase = (elapsed) => {
        const visible = podRankAt(tier, elapsed);
        if (visible > phase) {
            phase = visible;
            dialog.className = 'pod rank' + phase;
            caption.innerHTML = podTitle(phase);
            if (fallback)
                panel.innerHTML = `<img src="./media/${podFile(phase)}.webp" alt="">`;
            if (phase > 0)
                fx('promote', s, phase);
        }
        if (!opened && elapsed >= podOpensAt(tier)) {
            opened = true;
            fx('open', s);
        }
    };
    const watch = () => {
        if (!active || !pod || fallback)
            return;
        showPhase(video.currentTime);
        if (!opened)
            frame = requestAnimationFrame(watch);
    };
    const timeout = window.setTimeout(() => finish(), pod ? 10000 : 7000);
    finish = (cancel = false) => {
        if (!active)
            return;
        active = false;
        clearTimeout(timeout);
        clearTimeout(fallback);
        cancelAnimationFrame(frame);
        video.onended = video.onerror = video.onplaying = video.ontimeupdate = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        panel.replaceChildren();
        silence();
        dialog.close();
        caption.replaceChildren();
        if (!cancel)
            then();
        if (!playing())
            resumeLoops();
    };
    const fail = () => {
        if (!active || fallback)
            return;
        cancelAnimationFrame(frame);
        playSound();
        const position = video.currentTime || 0;
        video.onerror = video.onended = video.onplaying = null;
        video.pause();
        if (!pod) {
            if (kind === 'equip')
                reveal();
            panel.innerHTML = `<img src="./media/${stillName}.webp" alt="">`;
            fallback = window.setTimeout(() => finish(), 2430);
            return;
        }
        // Static posters also climb one step at a time if video decoding fails.
        panel.innerHTML = `<img src="./media/${podFile(phase)}.webp" alt="">`;
        const began = performance.now() - position * 1000;
        const tick = () => {
            if (!active)
                return;
            const elapsed = (performance.now() - began) / 1000;
            showPhase(elapsed);
            if (elapsed >= podDuration(tier)) {
                finish();
                return;
            }
            fallback = window.setTimeout(tick, 45);
        };
        fallback = window.setTimeout(tick, 45);
    };
    video.onended = () => finish();
    video.onplaying = () => {
        playSound();
        cancelAnimationFrame(frame);
        if (pod)
            watch();
    };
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
