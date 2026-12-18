let ctx;
let master;
let roarBuffer;
let call;
let voice;
let noise;
export function unlock(settings) {
    if (!settings.sound || !window.AudioContext)
        return;
    try {
        if (!ctx) {
            ctx = new AudioContext();
            master = ctx.createGain();
            master.connect(ctx.destination);
            const audio = ctx;
            void fetch('./media/roar.mp3').then(r => r.arrayBuffer()).then(buf => audio.decodeAudioData(buf))
                .then(clip => { roarBuffer = clip; }).catch(() => { });
            noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
            const samples = noise.getChannelData(0);
            for (let i = 0; i < samples.length; i++)
                samples[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === 'suspended')
            void ctx.resume().catch(() => { });
        if (master)
            master.gain.value = settings.volume / 100;
    }
    catch { /* Sound never blocks a mission. */ }
}
function note(hz, endHz, duration, volume, delay = 0, shape = 'sine') {
    if (!ctx || !master)
        return;
    const time = ctx.currentTime + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    gain.connect(master);
    if (shape === 'noise') {
        const src = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        src.buffer = noise;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(hz, time);
        filter.frequency.exponentialRampToValueAtTime(endHz, time + duration);
        src.connect(filter).connect(gain);
        src.start(time);
        src.stop(time + duration);
    }
    else {
        const tone = ctx.createOscillator();
        tone.type = shape;
        tone.frequency.setValueAtTime(hz, time);
        tone.frequency.exponentialRampToValueAtTime(endHz, time + duration);
        tone.connect(gain);
        tone.start(time);
        tone.stop(time + duration);
    }
}
export function silence() {
    if (call) {
        try {
            call.stop();
        }
        catch { /* already ended */ }
        call = undefined;
    }
    if (ctx && master) {
        master.disconnect();
        master = ctx.createGain();
        master.connect(ctx.destination);
    }
    stopSpeech();
}
export function fx(kind, settings, param = 0) {
    if (!settings.sound || !ctx || !master || !settings.volume)
        return;
    master.gain.value = settings.volume / 100;
    switch (kind) {
        case 'tap':
            note(570, 330, .10, .11);
            break;
        case 'lift':
            note(335, 610, .14, .17);
            break;
        case 'fill':
            note(340 + param * 31, 500 + param * 29, .25, .21);
            break;
        case 'start':
        case 'charge':
            note(178, 840, .42, .18, 0, 'triangle');
            note(654, 987, .32, .17, .14);
            break;
        case 'success':
            [523, 659, 784, 1046].slice(0, 3 + (param === 5 ? 1 : 0)).forEach((h, i) => note(h, h, .39, .16, .073 * i));
            break;
        case 'arrive':
            [392, 523, 659, 784, 1046, 1318].forEach((h, i) => note(h, h, .65, .12, .067 * i));
            note(132, 131, .92, .26, .28, 'triangle');
            break;
        case 'roar':
            if (roarBuffer) {
                call = ctx.createBufferSource();
                call.buffer = roarBuffer;
                call.playbackRate.value = 1 - .026 * param;
                const g = ctx.createGain();
                g.gain.value = .79;
                call.connect(g).connect(master);
                call.start();
            }
            else {
                note(114, 40, 1.84, .56, .41, 'triangle');
                note(688, 188, 1.75, .44, .42, 'noise');
            }
            break;
        case 'equip':
            for (const time of [.51, .72, .90, 1.1]) {
                note(1230, 70, .27, .45, time - .033, 'noise');
                note(340, 72, .23, .28, time, 'triangle');
                note(1750, 1540, .21, .058, time);
            }
            note(320, 1750, 1.47, .61, 1.14, 'noise');
            note(126, 550, 1.08, .18, 1.18, 'triangle');
            break;
        case 'pod':
            note(152, 1743, 1.3, .19, 0, 'triangle');
            for (let i = 0; i < 14; i++)
                note(620 + i * 39, 334, .1, .11, Math.pow(i / 14, .69) * 1.1, 'noise');
            note(1321, 115, .7, .58, 1.22, 'noise');
            note(400, 75, .4, .34, 1.23);
            for (let i = 0; i < 7; i++)
                note(523 * Math.pow(2, i / 4), 528 * Math.pow(2, i / 4), .65, .089, 1.24 + i * .055);
            break;
    }
}
export function stopSpeech() {
    if (voice && 'speechSynthesis' in window)
        window.speechSynthesis.cancel();
    voice = undefined;
}
export function readAloud(text, settings) {
    stopSpeech();
    if (!('speechSynthesis' in window) || !settings.volume)
        return false;
    const local = speechSynthesis.getVoices().find(v => v.localService && /^ja(-|_|$)/i.test(v.lang));
    if (!local)
        return false;
    voice = new SpeechSynthesisUtterance(text.replaceAll('＋', ' たす ').replaceAll('−', ' ひく '));
    voice.voice = local;
    voice.lang = 'ja-JP';
    voice.rate = .86;
    voice.volume = settings.volume / 100;
    speechSynthesis.speak(voice);
    return true;
}
