let ctx;
let master;
const calls = new Map();
let callToken = 0;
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
// Load only requested voices. A late decode must never play after skip or mute.
export function prepareCall(id) {
    if (!ctx)
        return;
    const audio = ctx;
    if (!calls.has(id)) {
        if (calls.size >= 4)
            calls.delete(calls.keys().next().value);
        const clip = fetch('./media/' + (id < 0 ? 'roar' : 'buddy' + id) + '.mp3')
            .then(r => { if (!r.ok)
            throw Error(); return r.arrayBuffer(); })
            .then(bytes => audio.decodeAudioData(bytes))
            .catch(() => { calls.delete(id); return undefined; });
        calls.set(id, clip);
    }
    return calls.get(id);
}
function cry(id, speed) {
    const token = ++callToken;
    const start = ctx.currentTime;
    void prepareCall(id)?.then(buffer => {
        if (token !== callToken || !ctx || !master || document.hidden)
            return;
        const offset = (ctx.currentTime - start) * speed;
        if (!buffer) {
            note(114, 40, 1.65, .37, .36, 'triangle');
            note(688, 188, 1.63, .31, .37, 'noise');
        }
        else if (offset < buffer.duration) {
            call = ctx.createBufferSource();
            call.buffer = buffer;
            call.playbackRate.value = speed;
            const gain = ctx.createGain();
            gain.gain.value = .79;
            call.connect(gain).connect(master);
            call.start(0, offset);
        }
    });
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
    callToken++;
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
export function fx(kind, settings, param = 0, tier = 0) {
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
        case 'star':
            [660, 880, 988, 1320, 1760].forEach((hz, i) => note(hz, hz, .36, .13, i * .075));
            break;
        case 'charge':
            note(178, 840, .42, .18, 0, 'triangle');
            note(654, 987, .32, .17, .14);
            break;
        case 'success':
            [523, 659, 784, 1046].slice(0, 3 + (param === 5 ? 1 : 0)).forEach((h, i) => note(h, h, .39, .16, .073 * i));
            break;
        case 'rare': {
            // The short resolving chord is also audible after skipping the opening.
            const chord = tier === 3 ? [392, 494, 587, 784, 988, 1175, 1568] :
                tier === 2 ? [330, 415, 494, 659, 988, 1319] : [440, 554, 659, 880];
            chord.forEach((hz, i) => note(hz, hz, .82, .122, i * .075));
            note(chord[0] / 2, chord[0] / 2, 1.14, .21, .11, 'triangle');
            if (tier === 3)
                note(196, 784, .89, .12, .36, 'triangle');
            break;
        }
        case 'arrive':
            [392, 523, 659, 784, 1046, 1318].forEach((h, i) => note(h, h, .65, .12, .067 * i));
            note(132, 131, .92, .26, .28, 'triangle');
            break;
        case 'roar':
            cry(-1, 1 - .026 * param);
            break;
        case 'buddy':
            cry(param, 1 - .025 * tier);
            break;
        case 'equip':
            if (tier) {
                note(tier === 1 ? 622 : 740, 1245, .62, .12, 1.26);
                note(tier === 1 ? 932 : 1109, 1661, .49, .085, 1.42);
            }
            for (const time of [.51, .72, .90, 1.1]) {
                note(1230, 70, .27, .45, time - .033, 'noise');
                note(340, 72, .23, .28, time, 'triangle');
                note(1750, 1540, .21, .058, time);
            }
            note(320, 1750, 1.47, .61, 1.14, 'noise');
            note(126, 550, 1.08, .18, 1.18, 'triangle');
            break;
        case 'pod':
            // The first charge is the same for every draw.
            note(152, 786, .74, .18, 0, 'triangle');
            for (let i = 0; i < 8; i++)
                note(620 + i * 39, 334, .095, .095, Math.pow(i / 8, .69) * .68, 'noise');
            note(392, 523, .42, .07, .28);
            break;
        case 'promote': {
            const chord = param === 3 ? [587, 740, 880, 1175, 1480, 1760] :
                param === 2 ? [494, 622, 740, 988, 1245] : [392, 494, 587, 784];
            note(180, 580 + param * 230, .34, .16, 0, 'triangle');
            note(387, 1550, .33, .13, 0, 'noise');
            chord.forEach((hz, i) => note(hz, hz, .53, .128, .045 + .071 * i));
            if (param === 3)
                note(147, 294, .83, .16, .12, 'triangle');
            break;
        }
        case 'open': {
            note(1321, 115, .7, .52, 0, 'noise');
            note(400, 75, .4, .31);
            for (let i = 0; i < 7; i++)
                note(523 * Math.pow(2, i / 4), 528 * Math.pow(2, i / 4), .65, .089, .02 + i * .055);
            break;
        }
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
