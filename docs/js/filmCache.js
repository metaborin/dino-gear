import { actor } from './islands.js';
import { getCard } from './session.js';
// Keep the next stage available before the child's next mission if possible.
// The worker only accepts known movie stems. No notebook data leaves the app.
// Some browsers expose the API but deny access to third-party or private storage.
export const workers = (() => {
    try {
        return navigator.serviceWorker;
    }
    catch {
        return undefined;
    }
})();
const primed = new Set();
workers?.addEventListener('controllerchange', () => primed.clear());
window.addEventListener('online', () => primed.clear());
export function primeSuit(p, id) {
    const card = getCard(p, id);
    const sw = workers?.controller;
    if (!sw || !card)
        return;
    for (const tier of [0, 1, 2]) {
        const name = actor(0, id, tier).file;
        if (card.power < tier * 3 - 1 || primed.has(name))
            continue;
        try {
            sw.postMessage({ kind: 'prime-suit', stem: name });
            primed.add(name);
        }
        catch { /* A worker can be replaced while this page is still open. */ }
    }
}
let state = '', working = false;
export function cacheButton() {
    const element = document.querySelector('[data-go="saveSuits"]');
    if (!element)
        return;
    element.disabled = working;
    element.textContent = working ? '保存中…' : '仲間の動画をまとめて保存';
    document.getElementById('suit-status').textContent = state;
}
workers?.addEventListener('message', event => {
    const data = event.data;
    if (data?.kind !== 'suit-cache')
        return;
    const done = data.total === data.count, failed = data.count < 0;
    working = !done && !failed;
    state = failed ? '未保存の動画があります。通信と空き容量を確認して再度お試しください。' :
        done ? '全36体の動画を進化後の姿まで保存しました。' : '仲間の動画を保存中　' + data.count + ' / ' + data.total + ' 本';
    cacheButton();
});
export function saveSuits() {
    if (working)
        return;
    const sw = workers?.controller;
    if (sw) {
        working = true;
        state = '保存済みの動画を確認しています。保存中はこのページを開いたままにしてください。';
        try {
            sw.postMessage({ kind: 'save-suits' });
        }
        catch {
            working = false;
            state = 'ページを開き直してから、もう一度お試しください。';
        }
    }
    else
        state = 'オフラインの準備ができてから、もう一度お試しください。';
    cacheButton();
}
