import { actor, rarities, rarity, regionOf, regions, roster, zones } from './islands.js';
import { reading } from './math.js';
import { localDay } from './calendar.js';
import { advance, canShowForm, charge, chooseRegion, cores, draw, exercise, getCard, hint, isClear, newPlayer, equipped, nextRegion, repeatSet, resume, reviewCard, setHero, start, startDrill, startMix, startToday, startUnit, submit, trainee, typeNumber, wear } from './session.js';
import { cacheButton, primeSuit, saveSuits, workers } from './filmCache.js';
import { SaveSlots, slots, slotKey, key } from './storage.js';
import { titleScreen } from './title.js';
import { guide } from './hints.js';
import { detail, gallery, growth, hangar, heroes, home, rest, results, soundSwitch, team } from './base.js';
import { practiceView, lessonVoice } from './practice.js';
import { reviewHub, units } from './modes.js';
import { defaultFilter, records } from './records.js';
import { pageLength } from './trends.js';
import { bounds, rangeError } from './period.js';
import { measureKeys, measures } from './compare.js';
import { moveDay } from './dailyView.js';
import { previewPoint } from './trendView.js';
import { studyOf } from './study.js';
import { rememberWeek, weeklyReview } from './week.js';
import { initialPlanFilter } from './planView.js';
import { helpVoice, howto } from './path.js';
import { confirmReset, parents } from './parents.js';
import { fx, readAloud, silence, stopSpeech, unlock } from './sound.js';
import { discardLoops, interrupt, motion, pauseLoops, playing, reduced, release, resumeLoops, showFilm, startLoops } from './cinema.js';
const stage = document.querySelector('#stage');
const notice = document.querySelector('#storage');
const toast = document.querySelector('#toast');
const live = document.querySelector('#announce');
const shelf = new SaveSlots();
let book = null, current = null;
let p = newPlayer();
let screen = 'title', selected = 0, region = 0, gear = 0;
let fromBook = false, previewId = Math.max(0, p.hero), previewTier = 0, trainingId = -1;
let trial;
let reunion = false, crewFilter = -1;
let filters = defaultFilter();
let planFilter = initialPlanFilter();
let spoken = false, walking = false;
let modelStep = null;
let modelTimer = 0, toastTimer = 0, lockUntil = 0, hintGuard = 0;
let cache = 'オフライン用のデータを確認しています。初回は通信が必要です。';
let serial = 0, screenDay = localDay();
function showToast(text) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toastTimer = window.setTimeout(() => { toast.textContent = ''; }, 2600);
}
// Confirm a change inside the existing headline without covering the
// navigation or restarting a dinosaur's animation.
function confirmTeam(title, announcement) {
    const heading = stage.querySelector('.mission h2');
    if (!heading)
        return;
    live.textContent = announcement;
    const saved = Array.from(heading.childNodes);
    heading.textContent = title;
    heading.classList.add('confirmed');
    window.setTimeout(() => {
        if (!heading.isConnected)
            return;
        heading.replaceChildren(...saved);
        heading.classList.remove('confirmed');
    }, 2600);
}
function warning() {
    notice.textContent = book?.status === 'temporary' ? 'いまは きろくを ほぞんできません。' :
        book?.status === 'invalid' ? '記録を読み込めないため、元の記録を残して一時的に遊んでいます。' : '';
}
function otherTab() {
    if (!book)
        return;
    p = book.state;
    interrupt();
    silence();
    go('home');
    showToast('べつの がめんの きろくを よみこんだよ。');
}
function save() {
    if (!book?.save()) {
        otherTab();
        return false;
    }
    warning();
    return true;
}
function fresh() {
    if (book?.sync()) {
        otherTab();
        return false;
    }
    return true;
}
function lesson() {
    const m = p.active;
    const ex = trial ?? m.current;
    const index = trial ? 0 : m.results.length - Number(!!ex.outcome);
    return {
        ex, index, id: trial ? selected : p.ally >= 0 ? p.ally : p.hero, practice: !!trial, spoken, modelStep, walking,
        intro: !trial && ex.problem.op === 'は' && !p.visits[ex.problem.step] && index < 2
    };
}
function render(focusAction = '', placed = false) {
    serial++;
    screenDay = localDay();
    release();
    warning();
    const moving = motion(p.settings);
    document.documentElement.classList.toggle('reduced', !moving);
    stage.className = screen === 'lesson' ? 'lesson' : screen === 'parent' || screen === 'confirm' || screen === 'records' ? 'parent' : 'world';
    stage.dataset.view = screen;
    let view = '';
    switch (screen) {
        case 'title':
            view = titleScreen(slots.map(slot => shelf.summary(slot)));
            break;
        case 'home':
            view = home(p, moving, current);
            break;
        case 'units':
            view = units(p);
            break;
        case 'records':
            view = records(p, filters);
            break;
        case 'review':
            view = reviewHub(p);
            break;
        case 'help':
            view = howto(p);
            break;
        case 'lesson':
            view = practiceView(p, lesson());
            break;
        case 'result':
            view = results(p, p.reports[0], moving);
            break;
        case 'rest':
            view = rest(p, moving);
            break;
        case 'growth':
            view = growth(p, gear, moving, placed, trainingId);
            break;
        case 'team':
            view = team(p, trainingId, crewFilter);
            break;
        case 'hangar':
            view = hangar(p, region);
            break;
        case 'heroes':
            view = heroes(p, fromBook, crewFilter);
            break;
        case 'book':
            view = gallery(p, region, moving);
            break;
        case 'card':
        case 'new':
            view = detail(p, selected, screen === 'new', moving, screen === 'new' && reunion);
            break;
        case 'parent':
            view = parents(p, cache, previewId, previewTier, planFilter);
            break;
        case 'confirm':
            view = confirmReset(current);
            break;
    }
    const location = (el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
    };
    const oldBox = Array.from(stage.querySelectorAll('.tenbox i'), e => e.classList[0]);
    const source = moving && screen === 'lesson' ? stage.querySelector('.loose i:last-child') : null;
    const from = source && location(source);
    discardLoops();
    stage.innerHTML = view;
    if (oldBox.length && screen === 'lesson' && moving) {
        const cells = Array.from(stage.querySelectorAll('.tenbox i'));
        const changes = cells.filter((e, i) => e.classList[0] !== oldBox[i]);
        if (changes.length === 1) {
            const cell = changes[0], target = location(cell);
            if (cell.classList.contains('gem') && from) {
                cell.animate?.([
                    { transform: 'translate(' + (from.x - target.x) + 'px,' + (from.y - target.y) + 'px)', zIndex: 2 },
                    { transform: 'translate(0,0)', zIndex: 2 }
                ], { duration: 227, easing: 'ease-out' });
            }
            else {
                cell.animate?.([{ opacity: .3, transform: 'scale(.65)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 192, easing: 'ease-out' });
            }
        }
    }
    startLoops();
    if (screen === 'parent')
        cacheButton();
    if (screen === 'growth' && moving)
        primeSuit(p, trainingId);
    if ((screen === 'card' || screen === 'new') && moving)
        primeSuit(p, selected);
    if (screen === 'result' || screen === 'home')
        primeTeam();
    if (focusAction) {
        const el = stage.querySelector(`[data-go="${focusAction}"]:enabled`);
        (el || stage).focus({ preventScroll: true });
    }
}
function moveLock(ms = 280) { lockUntil = performance.now() + ms; }
function go(to, placed = false) {
    screen = to;
    spoken = false;
    stopSpeech();
    hintGuard = 0;
    modelStep = null;
    walking = false;
    clearTimeout(modelTimer);
    toast.textContent = '';
    if (to !== 'lesson')
        trial = undefined;
    render('', placed);
    window.scrollTo(0, 0);
    stage.focus({ preventScroll: true });
    live.textContent = screen === 'lesson' ? reading(lesson().ex.problem) : '';
    moveLock(['lesson', 'confirm', 'hangar', 'growth'].includes(to) ? 180 : 0);
}
function showAnswer() {
    walking = false;
    const max = guide(lesson().ex.problem).end;
    if (!motion(p.settings) || !max)
        return;
    modelStep = 0;
    const tick = () => {
        if (screen !== 'lesson' || modelStep === null)
            return;
        modelStep++;
        if (modelStep >= max) {
            modelStep = null;
            live.textContent = lessonVoice(lesson());
        }
        else
            modelTimer = window.setTimeout(tick, Math.min(410, 2700 / max));
        render();
    };
    modelTimer = window.setTimeout(tick, 410);
}
function celebrate(id, then) {
    if (id < 0)
        showFilm('roar', p.gear, p.settings, then);
    else if (getCard(p, id))
        showFilm('buddy', id, p.settings, then, false, equipped(p, id));
}
function solve(action, keyboard) {
    const l = lesson(), ex = l.ex;
    const m = p.active;
    const before = ex.outcome;
    if (modelStep !== null && !['skipModel', 'walk', 'pause', 'galleryBack', 'speak'].includes(action))
        return;
    if (action === 'pause') {
        go('home');
        return;
    }
    if (action === 'galleryBack') {
        go('card');
        return;
    }
    if (action === 'speak') {
        stopSpeech();
        const text = lessonVoice(l);
        // When there is no offline Japanese voice, a second press closes the reading.
        spoken = !spoken && !readAloud(text, p.settings);
        live.textContent = text;
        render(keyboard ? 'speak' : '');
        return;
    }
    if (action === 'walkStart' || action === 'walk') {
        if (before !== 'model' || (action === 'walk' && !walking))
            return;
        const total = guide(ex.problem).end;
        if (!total)
            return;
        stopSpeech();
        spoken = false;
        clearTimeout(modelTimer);
        const step = action === 'walkStart' ? 0 : (modelStep ?? 0) + 1;
        walking = step < total;
        modelStep = walking ? step : null;
        if (step)
            fx('fill', p.settings, step);
        render(keyboard ? (walking ? 'walk' : 'next') : '');
        live.textContent = walking ? guide(ex.problem, step).text : lessonVoice(lesson());
        if (!walking)
            moveLock();
        return;
    }
    if (action === 'skipModel') {
        walking = false;
        modelStep = null;
        clearTimeout(modelTimer);
        render(keyboard ? 'next' : '');
        moveLock();
        return;
    }
    if (action === 'next') {
        if (!before)
            return;
        if (trial) {
            go('card');
            return;
        }
        const last = isClear(m);
        advance(p);
        if (!save())
            return;
        if (last) {
            celebrate(p.hero, () => {
                go('result');
                if (motion(p.settings))
                    fx('arrive', p.settings);
                moveLock(360);
            });
        }
        else
            go('lesson');
        moveLock(260);
        return;
    }
    if (before)
        return;
    // These buttons can appear under a finger just as a hint opens or ends.
    // Ignore accidental repeat taps without slowing down counting or typing.
    if ((action === 'model' || action === 'restart') && performance.now() < hintGuard)
        return;
    stopSpeech();
    spoken = false;
    const [cmd, val] = action.split('-');
    switch (cmd) {
        case 'number':
            typeNumber(ex, val);
            fx('tap', p.settings);
            break;
        case 'erase':
            ex.input = ex.input.slice(0, -1);
            break;
        case 'hint':
            hint(ex);
            hintGuard = performance.now() + 270;
            break;
        case 'hide':
            ex.hint = false;
            break;
        case 'step': {
            const end = guide(ex.problem).end;
            ex.move = Math.min(end, ex.move + 1);
            if (ex.move === end)
                hintGuard = performance.now() + 285;
            fx('fill', p.settings, ex.move);
            break;
        }
        case 'undo':
            ex.move = Math.max(0, ex.move - 1);
            break;
        case 'restart':
            ex.move = 0;
            break;
        case 'submit':
        case 'pick':
        case 'model': {
            if (cmd === 'pick')
                typeNumber(ex, val);
            if (trial)
                reviewCard(getCard(p, selected), ex, cmd === 'model');
            else
                submit(p, m.id, l.index, cmd === 'model');
            if (ex.outcome === 'model') {
                showAnswer();
                fx('lift', p.settings);
            }
            else if (ex.outcome)
                fx('success', p.settings, l.index + 1);
            moveLock(320);
            break;
        }
        default: return;
    }
    if (!trial || ex.outcome)
        if (!save())
            return;
    const focus = ex.outcome ? (modelStep === null ? 'next' : 'skipModel') :
        ex.hint && (cmd === 'hint' || cmd === 'step' || cmd === 'restart' || cmd === 'undo' || cmd === 'pick' || cmd === 'submit') ?
            guide(ex.problem).end > ex.move ? 'step' : ex.move ? 'restart' : 'hide' :
            cmd === 'hide' ? 'hint' : action;
    render(keyboard ? focus : '');
    if (ex.outcome)
        live.textContent = lessonVoice(lesson());
    else if (ex.hint && !ex.input)
        live.textContent = ((cmd === 'pick' || cmd === 'submit') ? 'もういちど。' : '') + guide(ex.problem, ex.move).text;
    else if (ex.input)
        live.textContent = 'こたえ ' + ex.input;
}
function playEvolution(queue) {
    if (!queue.length) {
        go('growth', true);
        return;
    }
    const i = queue.shift();
    showFilm('equip', trainingId < 0 ? i : trainingId, p.settings, () => playEvolution(queue), false, trainingId < 0 ? 0 : i);
}
function beginReview(mode, item) {
    if (mode === 'mistakes')
        return startDrill(p, 'mistakes');
    if (mode === 'list' && screen === 'records' && filters.tab === 'errors') {
        return startDrill(p, { step: filters.step, show: filters.show });
    }
    if (mode === 'unit')
        return startDrill(p, 'unit', Number(item));
    if (mode === 'item') {
        const index = Number(item), miss = studyOf(p).mistakes[index];
        if (miss)
            return startDrill(p, 'unit', miss.problem.step, Math.random, index);
    }
}
// Applying the selected topic or comparison must also honour dates the
// parent just typed, even if they skipped the separate display button.
function applyPeriodDates() {
    const current = filters.period;
    if (current.span !== 'custom')
        return true;
    const from = stage.querySelector('#period-from').value;
    const to = stage.querySelector('#period-to').value;
    const error = rangeError(from, to);
    if (error) {
        const alert = document.getElementById('period-error');
        alert.textContent = error;
        alert.scrollIntoView({ block: 'nearest' });
        return false;
    }
    if (from !== current.from || to !== current.to)
        filters.period = { ...current, from, to, window: 0, day: '' };
    return true;
}
function refreshPeriod(focus = '', control = '') {
    redrawInPlace(control, focus);
    if (filters.period.compare) {
        const dates = stage.querySelector('.compare-dates')?.innerText ?? '';
        const overview = stage.querySelector('#compare-overview')?.innerText ?? '';
        const byUnit = stage.querySelector('.compare-units') ? '単元ごとの比較　' + measures[filters.period.measure] : '';
        const lead = stage.querySelector('.advice-reason')?.innerText;
        live.textContent = [dates, lead, overview, byUnit].filter(Boolean).join('。');
        return;
    }
    const summary = Array.from(stage.querySelectorAll('.period-summary>div'), item => Array.from(item.children, el => el.textContent).join('　')).join('。');
    live.textContent = [stage.querySelector('#day-topic option:checked')?.textContent,
        stage.querySelector('.period-range')?.textContent, summary].join('　');
}
function refreshPlan(control = '', action = '', jump = false) {
    redrawInPlace(control, action);
    const panel = document.getElementById('weekplan');
    if (jump)
        panel?.scrollIntoView({ block: 'start' });
    if (!planFilter.open)
        return;
    const selected = stage.querySelector('#plan-range option:checked')?.textContent;
    live.textContent = [selected ?? stage.querySelector('.plan-period')?.textContent,
        stage.querySelector('.plan-score')?.textContent,
        stage.querySelector('.plan-measures [aria-pressed=true]')?.textContent].filter(Boolean).join('。');
}
function handle(action, keyboard = false) {
    if (playing() || !fresh())
        return;
    if (screen === 'title') {
        const slot = Number(action.match(/^slot-([123])$/)?.[1]);
        if (!slots.includes(slot))
            return;
        current = slot;
        book = shelf.open(slot);
        p = book.state;
        previewId = Math.max(0, p.hero);
        previewTier = 0;
        trainingId = -1;
        fromBook = false;
        reunion = false;
        crewFilter = -1;
        selected = region = gear = 0;
        filters = defaultFilter();
        planFilter = initialPlanFilter();
        go('home');
        return;
    }
    if (action === 'title' && screen === 'home') {
        const previous = current;
        silence();
        book = null;
        current = null;
        p = newPlayer();
        go('title');
        if (keyboard)
            stage.querySelector(`[data-go="slot-${previous}"]`)?.focus({ preventScroll: true });
        return;
    }
    if (screen === 'lesson')
        return solve(action, keyboard);
    const [cmd, arg, item] = action.split('-');
    switch (cmd) {
        case 'listen':
            if (screen === 'help' && !readAloud(helpVoice(p), p.settings))
                showToast(p.settings.volume ? 'えを みながら よんでね。' : 'おとが ０に なっているよ。');
            break;
        case 'home':
        case 'rest':
        case 'help':
        case 'units':
        case 'review':
        case 'confirm':
            go(cmd);
            break;
        case 'parent':
            if (rememberWeek(p) && !save())
                return;
            planFilter = initialPlanFilter();
            go('parent');
            break;
        case 'planstats': {
            if (screen !== 'parent')
                return;
            if (arg === 'open' || arg === 'close') {
                planFilter = { ...initialPlanFilter(), open: arg === 'open' };
                refreshPlan(keyboard && planFilter.open ? 'week-title' : '', keyboard && !planFilter.open ? 'planstats-open' : '', true);
                return;
            }
            if (!planFilter.open)
                return;
            if (arg === 'correct' || arg === 'solo') {
                planFilter.metric = arg;
                refreshPlan('', keyboard ? action : '');
                return;
            }
            const range = document.querySelector('#plan-range');
            if (!range)
                return;
            const i = arg === 'older' ? range.selectedIndex + 1 : arg === 'newer' ? range.selectedIndex - 1 : arg === 'week' ? Number(item) : -1;
            if (!Number.isInteger(i) || i < 0 || i >= range.options.length)
                return;
            planFilter.index = i;
            refreshPlan(keyboard ? 'plan-range' : '', '', arg === 'week');
            return;
        }
        case 'advice':
            if (screen !== 'parent')
                return;
            filters = { ...defaultFilter(), tab: 'daily' };
            filters.period.compare = true;
            go('records');
            if (keyboard)
                stage.querySelector('[data-go="period-week"]')?.focus({ preventScroll: true });
            stage.querySelector('.period-head')?.scrollIntoView();
            break;
        case 'records':
            if (arg !== 'scores' && arg !== 'errors' && arg !== 'trend' && arg !== 'daily')
                return;
            filters = { ...defaultFilter(), tab: arg, step: item === undefined ? -1 : Number(item) };
            go('records');
            break;
        case 'period': {
            if (screen !== 'records' || (filters.tab !== 'daily' && filters.tab !== 'scores'))
                return;
            if (arg !== 'week' && arg !== 'month' && arg !== 'quarter' && arg !== 'custom')
                return;
            if (arg === 'custom' && filters.period.span === 'custom' && !applyPeriodDates())
                return;
            filters.tab = 'daily';
            const current = filters.period;
            const dates = arg === 'custom' && (!current.from || !current.to) ? bounds(current) : {};
            filters.period = { ...current, ...dates, span: arg, day: '', window: 0 };
            refreshPeriod(keyboard ? action : '');
            break;
        }
        case 'applydates': {
            if (screen !== 'records' || filters.tab !== 'daily' || filters.period.span !== 'custom' || !applyPeriodDates())
                return;
            refreshPeriod(keyboard ? action : '');
            break;
        }
        case 'periodview':
        case 'measure': {
            if (screen !== 'records' || filters.tab !== 'daily' || !applyPeriodDates())
                return;
            if (cmd === 'periodview') {
                if (arg !== 'compare' && arg !== 'graph')
                    return;
                filters.period.compare = arg === 'compare';
            }
            else {
                const metric = measureKeys.find(key => key === arg);
                if (!metric || !filters.period.compare)
                    return;
                filters.period.measure = metric;
            }
            refreshPeriod(keyboard ? action : '');
            break;
        }
        case 'series':
        case 'daypage':
        case 'dayunit':
        case 'grouping': {
            if (screen !== 'records' || filters.tab !== 'daily' || !applyPeriodDates())
                return;
            if (cmd === 'series') {
                if (arg !== 'both' && arg !== 'correct' && arg !== 'solo')
                    return;
                filters.period.series = arg;
            }
            else if (cmd === 'grouping') {
                filters.period.weekly = arg === 'week';
            }
            else if (cmd === 'daypage') {
                const n = Number(arg);
                if (!Number.isInteger(n) || n < 0)
                    return;
                filters.period.window = n;
                filters.period.day = '';
            }
            else {
                filters.step = arg === 'all' ? -1 : Number(arg);
                filters.period.day = '';
                refreshPeriod('', keyboard ? 'day-topic' : '');
                stage.querySelector('.period-head')?.scrollIntoView();
                break;
            }
            refreshPeriod(keyboard ? action : '');
            break;
        }
        case 'metric':
        case 'trendpoint':
        case 'trendpage': {
            if (screen !== 'records' || filters.tab !== 'trend')
                return;
            if (cmd === 'metric') {
                if (arg !== 'correct' && arg !== 'solo')
                    return;
                filters.metric = arg;
            }
            else {
                const n = Number(arg);
                if (!Number.isInteger(n) || n < 0)
                    return;
                if (cmd === 'trendpage')
                    filters.page = n;
                filters.selected = cmd === 'trendpage' ? n * pageLength : n;
            }
            const focus = cmd === 'trendpage' ? 'trendpoint-' + filters.selected : action;
            render(keyboard ? focus : '');
            live.textContent = document.getElementById('change-readout')?.textContent ?? '';
            break;
        }
        case 'showmiss':
            if (screen !== 'records' || (arg !== 'open' && arg !== 'all' && arg !== 'solved'))
                return;
            filters.show = arg;
            filters.page = 0;
            render(keyboard ? action : '');
            live.textContent = stage.querySelector('.error-tabs [aria-pressed=true]')?.textContent ?? '';
            break;
        case 'misspage':
            if (screen !== 'records' || !Number.isInteger(Number(arg)) || Number(arg) < 0)
                return;
            filters.page = Number(arg);
            render();
            document.getElementById('error-list')?.focus({ preventScroll: true });
            document.getElementById('error-list')?.scrollIntoView();
            break;
        case 'sound':
            p.settings.sound = !p.settings.sound || !p.settings.volume;
            silence();
            if (p.settings.sound) {
                if (!p.settings.volume)
                    p.settings.volume = 50;
                unlock(p.settings);
                fx('lift', p.settings);
            }
            if (save()) {
                const button = stage.querySelector('.sound');
                button.outerHTML = soundSwitch(p);
                if (keyboard)
                    stage.querySelector('.sound').focus();
            }
            break;
        case 'hear':
        case 'roar':
        case 'again': {
            const id = cmd === 'hear' ? selected : p.hero;
            celebrate(id, () => {
                const { name, cry } = actor(p.gear, id, equipped(p, id));
                if (!motion(p.settings))
                    showToast(name + '　' + cry);
                moveLock();
            });
            break;
        }
        case 'filter': {
            if (screen !== 'heroes' && screen !== 'team')
                return;
            const filter = arg === 'all' ? -1 : Number(arg);
            if (filter !== -1 && !rarities[filter])
                return;
            crewFilter = filter;
            render(keyboard ? action : '');
            live.textContent = (filter < 0 ? 'ぜんぶ' : rarities[filter].name) + '　' + stage.querySelectorAll('.crew-list button').length + 'たい';
            break;
        }
        case 'heroes':
            crewFilter = -1;
            fromBook = screen === 'book';
            go('heroes');
            break;
        case 'hero': {
            const id = arg === 'rex' ? -1 : Number(arg);
            if (!setHero(p, id) || !save())
                return;
            fx('lift', p.settings);
            go('home');
            confirmTeam('しゅやくに なったよ！', actor(p.gear, id, equipped(p, id)).short + 'が しゅやくに なったよ！');
            moveLock();
            break;
        }
        case 'start':
        case 'unit':
        case 'repeat':
        case 'mix':
        case 'resume':
        case 'drill':
        case 'today': {
            if (cmd === 'today' && screen !== 'home' && screen !== 'parent')
                return;
            const route = arg === 'normal' ? -1 : Number(arg);
            const m = cmd === 'today' ? startToday(p) :
                cmd === 'drill' ? beginReview(arg, item) :
                    cmd === 'unit' ? startUnit(p, route) :
                        cmd === 'mix' ? startMix(p) :
                            cmd === 'resume' ? resume(p, Number(arg)) :
                                cmd === 'repeat' ? repeatSet(p) : start(p);
            if (m?.drill === 'unit' && cmd !== 'today' && !isClear(m))
                rememberWeek(p);
            if (!m || !save())
                return;
            if (isClear(m)) {
                solve('next', keyboard);
                return;
            }
            fx('start', p.settings);
            go('lesson');
            break;
        }
        case 'team':
            crewFilter = -1;
            go('team');
            break;
        case 'growthBack':
            go('growth');
            break;
        case 'growth': {
            const id = arg === undefined ? p.hero : arg === 'rex' ? -1 : Number(arg);
            if (!trainee(p, id))
                return;
            trainingId = id;
            gear = equipped(p, id);
            go('growth');
            break;
        }
        case 'form':
            if (screen !== 'growth' || !canShowForm(p, trainingId, Number(arg)))
                return;
            gear = Number(arg);
            render(keyboard ? action : '');
            break;
        case 'charge': {
            const unit = trainee(p, trainingId);
            if (screen !== 'growth' || !unit || !cores(unit))
                return;
            const films = charge(unit);
            gear = unit.gear;
            if (!save())
                return;
            if (!films.length || !motion(p.settings))
                fx(unit.used > 6 ? 'star' : 'charge', p.settings);
            playEvolution(films);
            break;
        }
        case 'replayEquip': {
            if (screen !== 'growth' || !gear || !canShowForm(p, trainingId, gear))
                return;
            showFilm('equip', trainingId < 0 ? gear : trainingId, p.settings, () => moveLock(0), false, trainingId < 0 ? 0 : gear);
            break;
        }
        case 'wear':
            if (screen !== 'growth' || !wear(p, trainingId, gear) || !save())
                return;
            fx('charge', p.settings);
            go(p.hero === trainingId ? 'home' : 'growth');
            break;
        case 'hangar':
            region = nextRegion(p, screen === 'growth' && trainingId >= 0 ? regionOf(trainingId) :
                ['card', 'new', 'book'].includes(screen) ? region : p.habitat);
            if (region !== p.habitat && (screen === 'book' || screen === 'card' || screen === 'growth')) {
                if (!chooseRegion(p, region) || !save())
                    return;
            }
            go('hangar');
            break;
        case 'area':
            if (screen !== 'hangar' || !chooseRegion(p, Number(arg)) || !save())
                return;
            region = Number(arg);
            fx('lift', p.settings);
            render(keyboard ? action : '');
            live.textContent = regions[region] + 'の ガチャ';
            moveLock(115);
            break;
        case 'draw': {
            const count = p.cards.length;
            if (screen !== 'hangar' && screen !== 'new')
                return;
            const found = draw(p, Math.random, region);
            if (!found || !save())
                return;
            reunion = p.cards.length === count;
            selected = found.id;
            region = regionOf(selected);
            const rank = rarity[selected];
            showFilm('pod', 0, p.settings, () => {
                fx(rank ? 'rare' : reunion ? 'star' : 'arrive', p.settings, 0, rank);
                go('new');
                moveLock(330);
                live.textContent = rarities[rank].name + '！ ' + roster[selected][0] + (reunion ? ' コア ２こ！' : ' なかまに なった！');
            }, false, rank);
            break;
        }
        case 'pair':
            if (!getCard(p, selected))
                return;
            p.ally = selected;
            if (save()) {
                fx('start', p.settings);
                go('home');
                confirmTeam('いっしょに とこう！', roster[selected][1] + 'が おともに なったよ！');
            }
            break;
        case 'book':
            region = regionOf(p.cards.at(-1)?.id ?? 0);
            go('book');
            break;
        case 'gallery':
            go('book');
            break;
        case 'zone':
            if (!regions[Number(arg)])
                return;
            region = Number(arg);
            render(keyboard ? action : '');
            break;
        case 'card':
            selected = Number(arg);
            region = regionOf(selected);
            fx('lift', p.settings);
            go('card');
            break;
        case 'practice': {
            const card = getCard(p, selected);
            if (!card)
                return;
            trial = exercise(card.problem);
            go('lesson');
            break;
        }
        case 'jump':
            if (keyboard && arg === 'weekplan')
                document.getElementById('week-title')?.focus({ preventScroll: true });
            document.getElementById(arg)?.scrollIntoView({ behavior: motion(p.settings) ? 'smooth' : 'auto' });
            break;
        case 'saveSuits':
            if (screen === 'parent')
                saveSuits();
            break;
        case 'audition':
        case 'trySuit':
            if (screen === 'parent' && canShowForm(p, previewId, previewTier) && (cmd === 'audition' || previewTier > 0))
                showFilm(cmd === 'audition' ? 'buddy' : 'equip', previewId, p.settings, () => moveLock(0), true, previewTier);
            break;
        case 'preview': {
            // Recheck the active save at playback, including stale controls.
            if (screen !== 'parent')
                return;
            if (arg === 'pod') {
                const rank = Number(item);
                if (rarities[rank])
                    showFilm('pod', 0, p.settings, () => {
                        if (rank)
                            fx('rare', p.settings, 0, rank);
                        moveLock(0);
                    }, true, rank);
            }
            else {
                const index = Number(item);
                const rescue = arg === 'rescue' && !!zones[index];
                const rex = (arg === 'roar' || arg === 'equip' && index > 0) && canShowForm(p, -1, index);
                if (rescue || rex)
                    showFilm(arg, index, p.settings, () => moveLock(0), true);
            }
            break;
        }
        case 'reset':
            if (screen !== 'confirm' || !book)
                return;
            book.reset();
            p = book.state;
            previewId = previewTier = 0;
            trainingId = -1;
            silence();
            go('home');
            showToast(book.status === 'saved' ? '記録を消しました。' : 'この画面の記録だけを消しました。');
            break;
    }
}
// Serialize writes across open tabs, and discard a queued tap if its screen has gone away.
function dispatch(action, keyboard = false, directKey = false) {
    // A new physical number key is deliberate, even just after Enter. Keep the
    // guard on taps to prevent the same spot from acting on two different screens.
    const typing = directKey && screen === 'lesson' && !lesson().ex.outcome &&
        (/^(number|pick)-/.test(action) || action === 'erase' || action === 'submit');
    if (playing() || (!typing && performance.now() < lockUntil))
        return;
    unlock(p.settings);
    const id = serial;
    const guarded = ['slot', 'today', 'parent', 'drill', 'mix', 'resume', 'unit', 'repeat', 'start', 'next', 'charge', 'area', 'hangar', 'draw', 'pair', 'hero', 'wear', 'model', 'submit', 'reset', 'pick'];
    if (navigator.locks && guarded.includes(action.split('-')[0])) {
        void navigator.locks.request(current ? slotKey(current) : key, () => { if (id === serial)
            handle(action, keyboard); });
    }
    else
        handle(action, keyboard);
}
stage.addEventListener('click', e => {
    const plot = e.target.closest('.day-plot');
    if (plot && screen === 'records' && filters.tab === 'daily') {
        const cursor = stage.querySelector('#day-cursor');
        if (cursor) {
            const box = plot.getBoundingClientRect();
            cursor.value = String(Math.floor((e.clientX - box.left) * (Number(cursor.max) + 1) / box.width));
            moveDay(p, filters.period, filters.step, cursor);
        }
        return;
    }
    const el = e.target.closest('button[data-go]');
    if (el && !el.disabled && stage.contains(el))
        dispatch(el.dataset.go, e.detail === 0);
});
document.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing)
        return;
    if (e.repeat && (e.key === 'Enter' || e.key === ' ' || /^\d$/.test(e.key))) {
        e.preventDefault();
        return;
    }
    if (playing())
        return;
    const focused = e.target.closest('button');
    if (e.key === 'Escape') {
        if (screen === 'parent' && planFilter.open) {
            dispatch('planstats-close', true);
            return;
        }
        const back = screen === 'lesson' ? (trial ? 'galleryBack' : 'pause') : (screen === 'confirm' || screen === 'records') ? 'parent' : screen === 'team' ? 'growthBack' : screen === 'card' || (screen === 'heroes' && fromBook) ? 'gallery' : 'home';
        if (screen === 'home')
            dispatch('title', true);
        else if (screen !== 'title')
            dispatch(back, true);
        return;
    }
    if (screen !== 'lesson')
        return;
    const ex = lesson().ex;
    let cmd = '';
    // Enter activates a focused button natively. After direct digit input it submits the answer.
    if (e.key === 'Enter' && !focused) {
        cmd = walking ? 'walk' : modelStep !== null ? 'skipModel' : ex.outcome ? 'next' : 'submit';
    }
    else if (e.key === 'Backspace')
        cmd = 'erase';
    else if (/^\d$/.test(e.key)) {
        if (ex.choices.length && !ex.choices.includes(Number(e.key)))
            return;
        cmd = (ex.choices.length ? 'pick-' : 'number-') + e.key;
    }
    if (cmd) {
        e.preventDefault();
        dispatch(cmd, false, true);
    }
});
stage.addEventListener('input', e => {
    const el = e.target;
    if (screen === 'records' && el.id === 'review-cursor')
        previewPoint(p, filters, el);
    if (screen === 'records' && el.id === 'day-cursor')
        moveDay(p, filters.period, filters.step, el);
    if (screen === 'parent' && el.id === 'volume')
        document.getElementById('volume-label').textContent = el.value + '%';
});
stage.addEventListener('change', e => {
    const el = e.target;
    if (screen === 'parent' && el.id === 'plan-range' && planFilter.open && fresh()) {
        planFilter.index = Number(el.value);
        refreshPlan(el.id);
        return;
    }
    if (screen === 'records' && el.id === 'day-topic' && filters.tab === 'daily' && fresh()) {
        if (!applyPeriodDates()) {
            el.value = String(filters.step);
            return;
        }
        filters.step = Number(el.value);
        filters.period.day = '';
        refreshPeriod('', el.id);
        return;
    }
    if (screen === 'records' && el.id === 'review-cursor' && el instanceof HTMLInputElement && fresh()) {
        filters.selected = Number(el.max) - el.valueAsNumber;
        filters.page = Math.floor(filters.selected / pageLength);
        redrawInPlace(el.id);
        return;
    }
    if (screen === 'records' && (el.id === 'error-topic' || el.id === 'trend-topic') && fresh()) {
        filters.step = Number(el.value);
        filters.page = 0;
        filters.selected = 0;
        redrawInPlace(el.id);
        if (el.id === 'trend-topic')
            live.textContent = document.getElementById('change-readout')?.textContent ?? stage.querySelector('.record-empty')?.textContent ?? '';
        return;
    }
    if (screen !== 'parent' || !fresh())
        return;
    const value = Number(el.value), s = p.settings;
    switch (el.id) {
        case 'buddy':
            if (roster[value] && value !== previewId) {
                previewId = value;
                previewTier = 0;
                redrawInPlace(el.id);
            }
            return;
        case 'suit':
            previewTier = canShowForm(p, previewId, value) ? value : 0;
            el.value = String(previewTier);
            stage.querySelector('[data-go="trySuit"]').disabled = !previewTier;
            return;
        case 'limit':
            s.limit = value;
            if (s.fixed > value)
                s.fixed = value;
            rememberWeek(p, weeklyReview(p, localDay(), studyOf(p), true));
            break;
        case 'fixed':
            if (value === -2) {
                s.fixed = -1;
                s.sequence = true;
            }
            else {
                s.fixed = value;
                delete s.sequence;
            }
            break;
        case 'stage':
            p.stage = value;
            break;
        case 'audio':
            s.sound = !!value;
            silence();
            if (s.sound && !s.volume)
                s.volume = 50;
            unlock(s);
            fx('lift', s);
            break;
        case 'volume':
            s.volume = value;
            unlock(s);
            fx('tap', s);
            break;
        case 'motion':
            s.motion = el.value;
            break;
        default: return;
    }
    if (!save())
        return;
    if (el.id === 'volume')
        return;
    redrawInPlace(el.id);
});
// Keep an expanded timetable (and any history being compared) visible when
// the family adjusts the limit or the date changes while reading the page.
function redrawInPlace(control, focusAction = '') {
    const open = [...stage.querySelectorAll('details')].map(node => node.open ? node.className : null);
    const y = window.scrollY;
    render(focusAction);
    [...stage.querySelectorAll('details')].forEach((entry, i) => { entry.open = open[i] === entry.className; });
    if (control)
        document.getElementById(control)?.focus({ preventScroll: true });
    window.scrollTo(0, y);
}
window.addEventListener('storage', e => {
    if (screen === 'title' && (e.key === null || e.key === key || slots.some(slot => e.key === slotKey(slot)))) {
        const focused = document.activeElement?.dataset.go;
        render(focused ?? '');
    }
    else if (current && (e.key === slotKey(current) || e.key === null))
        fresh();
});
// A tablet can sit on home overnight. Update the displayed range when
// the local date changes, without disturbing a problem already in progress.
function refreshDate() {
    if (document.hidden || playing() || screenDay === localDay() || !['home', 'parent', 'units', 'records'].includes(screen))
        return;
    if (screen === 'parent') {
        if (!fresh() || (rememberWeek(p) && !save()))
            return;
    }
    redrawInPlace();
}
function nextDay() {
    const date = new Date();
    date.setHours(24, 0, 0, 100);
    window.setTimeout(() => { refreshDate(); nextDay(); }, Math.max(100, date.getTime() - Date.now()));
}
nextDay();
window.addEventListener('pageshow', () => { if (screen === 'title')
    render();
else
    fresh(); refreshDate(); });
window.addEventListener('focus', refreshDate);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        silence();
        pauseLoops();
    }
    else {
        fresh();
        refreshDate();
        resumeLoops();
    }
});
reduced.addEventListener('change', () => { if (p.settings.motion === 'system' && !playing())
    render(); });
function offlineStatus(message) {
    cache = message;
    const el = document.getElementById('offline');
    if (el)
        el.textContent = cache;
}
function primeTeam() {
    if (current && motion(p.settings)) {
        primeSuit(p, p.hero);
        primeSuit(p, p.ally);
    }
}
function register() {
    if (!workers) {
        offlineStatus('この環境ではオフラインの準備ができません。通信できる状態でお使いください。');
        return;
    }
    workers.addEventListener('controllerchange', primeTeam);
    window.addEventListener('online', primeTeam);
    const ready = workers.ready;
    const failed = () => offlineStatus('オフラインの準備が完了していません。通信できる状態で開き直してください。');
    void workers.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(reg => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => { if (worker.state === 'redundant' && !reg.active)
            failed(); });
        return ready;
    }).then(() => {
        offlineStatus('オフラインの準備ができました。通信がなくても計算と育成ができます。');
        primeTeam();
    }).catch(failed);
}
if ('speechSynthesis' in window)
    window.speechSynthesis.getVoices();
render();
window.addEventListener('load', register);
