import { equation, levels } from './math.js';
import { forms, goals, grades, members, rarities, rarity, regions, roster, zones } from './islands.js';
import { dateLabel, localDay, schoolLimit, schoolPlan } from './calendar.js';
import { mixPlan } from './adaptive.js';
import { recordLinks } from './records.js';
import { canPractice, studyOf } from './study.js';
import { weeklyReview } from './week.js';
import { weekPanel } from './weekView.js';
import { weeklyAdvice } from './adviceView.js';
import { byDate, canShowForm, clears, focus, isClear, nextReview, stats } from './session.js';
import { suggestion } from './hints.js';
import { button as b, image, pad, statusBar, svg } from './ui.js';
function detail(results) {
    const rows = results.map((r, i) => `<li><span>${i + 1}問目</span><b>${equation(r.problem)}</b><span>${{ self: '自分で', help: r.wrong ? '解き直して正解' : '手助けあり', model: '見本を見た' }[r.outcome]}</span></li>`).join('');
    return `<ol class="answers-list">${rows}</ol>`;
}
function reviewLabel(drill, step) {
    if (drill === 'unit')
        return '復習　' + levels[step][1];
    const title = typeof drill === 'object' && drill.show === 'solved' ? '正解済みの問題' : '間違えた問題';
    const unit = typeof drill === 'object' && drill.step >= 0 ? levels[drill.step][1] + '　' : '';
    return '復習　' + unit + title;
}
const levelLabel = (step) => levels[step][0] + '　' + levels[step][1];
function selectLevel(id, selected, label, max, auto = false) {
    const options = levels.slice(0, max + 1).map((row, i) => `<option value="${i}" ${selected === i ? 'selected' : ''}>${levelLabel(i)}　${row[2]}</option>`);
    if (auto)
        options.unshift(`<option value="-1" ${selected === -1 ? 'selected' : ''}>おまかせ（日付と学習記録で選ぶ）</option>`, `<option value="-2" ${selected === -2 ? 'selected' : ''}>順番に練習（正解に合わせて進む）</option>`);
    return `<label>${label}<select id="${id}">${options.join('')}</select></label>`;
}
function schedule(p, day) {
    const estimated = schoolLimit(day);
    const { limit: cap, shares, needs, review } = mixPlan(p, day);
    const breakdown = shares.map((amount, i) => ({ amount, i })).sort((a, b) => b.amount - a.amount || b.i - a.i).map(({ amount, i }) => {
        const due = review?.problem.step === i;
        const note = due ? (review.wrong ? '解き直し' : '復習') : needs[i] >= .15 ? '練習多め' : '';
        const width = amount / 10;
        return `<li class="${note ? 'extra' : ''}">
      <div><span>${levels[i][1]}</span>${note ? `<small>${note}</small>` : ''}<b>${width}%</b></div>
      <div class="share-track" aria-hidden="true"><i style="width:${width}%"></i></div>
    </li>`;
    });
    const rows = schoolPlan.map(([month, date], i) => `<li class="${i <= cap ? 'included' : ''}"><b>${month}月${date}日</b>
    <span>${levels[i][1]}</span><small>${i <= cap ? '出題中' : i > p.settings.limit ? '上限外' : 'これから'}</small></li>`);
    return `<div class="plan-note"><h3>${dateLabel(day)}の「おまかせ」</h3>
    <p>出題範囲は${cap ? `「５までの数」から「${levels[cap][1]}」までの<strong>${cap + 1}単元</strong>` : '「５までの数」だけ'}です。${cap < estimated ? 'ご家庭で設定した上限に合わせています。' : ''}</p>
    <p>${cap ? '最近習った単元や、間違いが続いた単元を多めに選びます。' : ''}１回５問で、同じ式は重なりません。</p>
    ${review ? `<p class="next-review"><b>${review.wrong ? '次に解き直す式' : '次の復習'}</b>　${equation(review.problem, false)}</p>` : ''}
    <details><summary>単元ごとの出題割合を見る</summary>
      <p>${cap ? '今の日付と学習記録で、何度も５問を選んだときの平均です。１回ごとの内訳は変わります。' : '今は「５までの数」から５問を選びます。'}</p>
      <ol class="topic-shares" aria-label="おまかせの出題割合">${breakdown.join('')}</ol>
      <p>直近30回の練習から、単元ごとに最新の８問までを参考にします。ヒントだけを使った場合より、間違えた場合に出題を増やします。自力で正解が続くと、元の割合に近づきます。</p>
      <p>復習する式があれば、５問のうち１問に入れます。間違えた式を先に選び、自力で解けたら復習の候補から外します。</p>
    </details>
    <details><summary>日付ごとに増える単元を見る</summary>
      <ol class="plan-list">${rows.join('')}</ol>
      <p>東京書籍『新編 新しい算数』１年の年間指導計画（令和６年２月版）を参考に、アプリで練習を始める日を決めています。学校ごとに時期は異なります。端末の日付を使い、４月１日から新しい年度になります。</p>
    </details></div>`;
}
export function parents(p, cache, previewId, previewTier, plan) {
    const { settings: v, active, reports } = p;
    const rexForms = forms.filter((_, i) => canShowForm(p, -1, i));
    const buddyForms = grades.filter((_, i) => canShowForm(p, previewId, i));
    const tier = canShowForm(p, previewId, previewTier) ? previewTier : 0;
    const latest = reports[0], review = nextReview(p);
    const pending = active && !isClear(active) ? [active, ...p.paused] : p.paused;
    const day = localDay(), n = focus(p, day);
    const study = studyOf(p);
    const week = weeklyReview(p, day, study);
    const where = review ?? latest?.results[4].problem;
    const counts = latest ? stats(latest.results) : [0, 0, 0];
    const log = reports.map((r, i) => `<details ${i === 0 ? 'open' : ''}>
     <summary>${r.day}　${r.drill ? reviewLabel(r.drill, r.step) : r.mixDay ? 'おまかせ' : (r.manual ? '単元別　' : '') + levels[r.step][1]} <small>${stats(r.results).join(' ／ ')}</small></summary>
     <p>ミッション ${pad(r.slot + 1)}　${goals[r.slot][0]}　${r.ticket && r.core ? 'ガチャ券とコアを獲得' : r.ticket ? 'ガチャ券を獲得' : r.core ? 'コアを獲得' : '記録済み'}</p>
     ${detail(r.results)}
    </details>`).join('');
    return statusBar('おうちの方へ', '', 'home') + `
   <div class="family">
    <nav class="subnav">
      ${b('jump-progress', '学習記録')}${b('jump-weekplan', '復習計画')}${b('jump-range', '練習範囲')}${b('jump-effects', '音と演出')}${b('jump-data', '保存')}
    </nav>
    <section id="progress">
     <h2>学習記録</h2>
     ${recordLinks(p, undefined, study)}
     ${weeklyAdvice(week.comparison, i => canPractice(p, i, study))}
     ${weekPanel(week, plan)}
     <p>これまでに ${p.days.length} 日、${clears(p)} 回のミッションを完了しました。</p>
     ${pending.map(m => `<div class="in-progress"><h3>途中　${m.drill ? reviewLabel(m.drill, m.step) : m.mixDay ? 'おまかせ　' + dateLabel(m.mixDay) + '開始' : (m.manual ? '単元別　' : '通常　') + levels[m.step][1]}　${m.results.length} / ５問</h3>${detail(m.results)}<p>再開するときの式は ${equation(m.current.problem, false)} です。</p></div>`).join('')}
     ${latest ? `<h3>直近の５問　${latest.day}</h3>
       <div class="stats">${['自分で', '手助けあり', '見本を見た'].map((x, i) => `<div><span>${x}</span><strong>${counts[i]}<small> 問</small></strong></div>`).join('')}</div>
       <p>「自分で」はヒントなしで１回目に正解した問題です。「手助けあり」にはヒントを使った問題と、解き直して正解した問題が含まれます。「見本を見た」は完成した式を確認した問題です。</p>` : '<p>１回５問を終えると、式ごとの記録がここに残ります。</p>'}
     ${where ? `<div class="guidance"><strong>${review ? '次の復習候補' : '振り返り'}　${equation(where, false)}</strong>
      <p>${suggestion(where)}</p></div>` : ''}
     ${latest ? `<h3>履歴（直近30回）</h3><p>数字の順は「自分で ／ 手助けあり ／ 見本を見た」です。図鑑の復習ではこの記録は変わりません。</p>${log}` : ''}
    </section>
    <section id="range">
     <h2>練習範囲</h2>
     ${schedule(p, day)}
     <p>${byDate(p) ? '通常モードは「おまかせ」です。' : '通常モードで次に始める５問は「' + levelLabel(n) + '」です。'}${active || p.paused.length ? ' 途中の問題はそのまま再開できます。' : ''}</p>
     <div class="settings">
       ${selectLevel('limit', v.limit, '学校で習った範囲の上限', levels.length - 1)}
       ${selectLevel('fixed', v.sequence ? -2 : v.fixed, '通常モードで練習する内容', v.limit, true)}
       ${v.sequence ? selectLevel('stage', n, '順番に練習の現在位置', v.limit) : ''}
     </div>
     ${v.sequence ? '<p>「順番に練習」では、最後の１問を含めて２～５問目のうち３問以上を自分で解けた回が２回続くと次へ進みます。</p>' : ''}
     <p>「つづきから」は中断した問題を開きます。「おまかせ」は途中の問題を残し、今日の範囲で新しい５問を始めます。通常モードで単元を固定していても、このボタンでは日付に合わせて出題します。上限を変えても開始済みの５問は変わりません。</p>
     <p>「もんだいを えらぶ」では上限内の１単元を指定したり、以前の「おまかせ」の続きを選んだりできます。「ふくしゅう」では、上限内で間違えた式や練習した単元を選べます。「おまかせ」、単元別、復習の成績は「順番に練習」の進級に影響しません。</p>
    </section>
    <section id="effects">
     <h2>音と演出</h2>
     <div class="settings">
       <label>効果音と恐竜の声<select id="audio"><option value="0" ${!v.sound ? 'selected' : ''}>オフ</option><option value="1" ${v.sound ? 'selected' : ''}>オン</option></select></label>
       <label for="volume">音量と読み上げの大きさ　<output id="volume-label">${v.volume}%</output>
         <input type="range" id="volume" min="0" max="100" step="5" value="${v.volume}"></label>
       <label>画面の動き<select id="motion">${['system', 'less', 'full'].map((val, i) => `<option value="${val}" ${val === v.motion ? 'selected' : ''}>${['端末の設定に合わせる', '動きを減らす', 'すべての演出を再生'][i]}</option>`).join('')}</select></label>
     </div>
     <p>「あそびかた」では計算、ガチャ、進化を絵で説明します。計算中の「ヒント」は絵全体を押して使えます。間違えたときも同じ図が出ます。２回間違えたときや「おてほん」を選んだときは、解き方を１つずつ見直せます。</p>
     <p>「きく」は効果音がオフでも使えます。端末に日本語の音声がない場合は、かなで表示します。</p>
     <h3>演出を試す</h3><p>進化後の姿と演出は、この冒険データでその恐竜を進化させると見られます。ここでは動きの設定にかかわらず再生します。チケットや学習記録、装備は変わりません。</p>
     <div class="clips">
       ${rexForms.map((f, i) => b('preview-roar-' + i, image(f[4]) + svg('play') + f[0] + 'の咆哮')).join('')}
       ${rexForms.map((f, i) => i ? b('preview-equip-' + i, image(f[4]) + svg('play') + f[0] + 'に進化') : '').join('')}
     </div>
     <h3>ガチャの開封演出</h3>
     <p>どれも同じオレンジ色から始まります。レアは青、スーパーレアは青から紫、レジェンドはさらに金へと変わります。抽選は１回だけです。演出を飛ばしても結果は変わりません。</p>
     <div class="clips pods">${rarities.map((r, i) => b('preview-pod-' + i, image('pod' + (i ? '-' + r.key : '')) + svg('play') + r.name, 'rank' + i)).join('')}</div>
     <h3>仲間の動きと鳴き声・進化</h3>
     <p>まだ出会っていない仲間も、最初の姿で鳴き声を試せます。${v.sound && v.volume ? '' : '声を聞くには「効果音と恐竜の声」をオンにして音量を上げてください。'}</p>
     <div class="settings preview-buddy"><label>仲間を選ぶ<select id="buddy">
       ${regions.map((zone, z) => `<optgroup label="${zone}">${members(z).map(i => `<option value="${i}" ${i === previewId ? 'selected' : ''}>${pad(i + 1)}　${roster[i][0]}（${rarities[rarity[i]].name}）</option>`).join('')}</optgroup>`).join('')}
     </select></label>
     <label>姿を選ぶ<select id="suit"${buddyForms.length === 1 ? ' disabled' : ''}>${buddyForms.map((grade, i) => `<option value="${i}" ${i === tier ? 'selected' : ''}>${grade}${i ? '装備' : '姿'}</option>`).join('')}</select></label>
     <div class="preview-buttons">
       ${b('audition', svg('play') + '鳴き声を再生', 'secondary')}
       ${b('trySuit', svg('bolt') + '進化を再生', 'secondary', tier ? '' : 'disabled')}
     </div></div>
     <p>進化済みの姿を選ぶと、進化する場面をもう一度見られます。図鑑やコアの数は変わりません。</p>
     <h3>救助の場面</h3>
     <div class="clips">${zones.map((name, i) => b('preview-rescue-' + i, image('zone' + i) + svg('play') + name)).join('')}</div>
    </section>
    <section id="data">
     <h2>ごほうびと保存</h2>
     <p>通常モード、単元別、復習のどれでも、５問を終えるたびにガチャ券１枚とレックスのコア１個が手に入ります。同じ日に何回でも受け取れます。ヒントや見本を使っても同じです。図鑑の１問復習は対象外です。課金や広告はありません。</p>
     <p>５問目の時点で主役と「おとも」の仲間も専用コアを各１個受け取ります。同じ仲間が兼任するときは１個です。「おとも」で参加した回数が３回で銀、６回で金のカード枠になります。これまでの参加日数はそのまま回数に引き継ぎます。</p>
     <p>ガチャでは６つの地域から好きな場所を選べます。仲間は各６体、合計36体です。通常はノーマル56％（２体が各28％）、レア30％（２体が各15％）、スーパーレア10％（１体）、レジェンド４％（１体）です。レア度によって開封時の映像と音が変わります。育成に必要なコア数は同じです。</p>
     <p>同じ仲間が出ると、その仲間のコアが２個増えます。最初の出会いの式や装備も残ります。重複が続けて２回出た次は、まだそろっていない地域を選び、未入手の仲間だけに絞って同じ比率で抽選します。残り１体なら必ず出ます。全員がそろうと、選んだ地域の誰かに毎回コアが２個入ります。</p>
     <p>「そだてる」では累計３個と６個で「しんか する！」ボタンが出ます。押すとコアが入り、進化します。進化するまでは姿と名前が「ひみつ」です。開放済みの姿には「この すがたに する」でいつでも着替えられます。７個目からは１個につきスターが１つ増え、１個で青、３個で金、６個で虹色に輝きます。</p>
     <p>図鑑のカードにある出会いの式を１回目に自力で正解すると、チェックが付きます。</p>
     <p>ホームの「しゅやくを えらぶ」や、手に入れた仲間のカードで主役を交代できます。主役はホームとクリアの演出に登場します。「おともに する」で選んだ仲間は問題を解くときに登場します。主役、おとも、装備はそれぞれ別に保存されます。</p>
     <p>このブラウザーに、ぼうけんデータごとに保存します。端末やブラウザーの変更、サイトデータの削除では引き継げません。アプリから学習記録をサーバーに送ることはありません。</p>
     <p id="offline">${cache}</p>
     <div class="offline-extras">
       <h3>仲間の動画を端末に保存</h3>
       <p>仲間の大きな動画は、入手や育成、再生に合わせて保存します。すべての演出を通信なしで楽しむには、ここでまとめて保存できます。追加は最大約227 MBです。未保存の動画はオフライン時に静止画で表示します。</p>
       ${b('saveSuits', '仲間の動画をまとめて保存', 'secondary')}
       <p role="status" id="suit-status"></p>
     </div>
     ${b('confirm', 'このぼうけんデータを消す', 'delete')}
    </section>
    ${b('home', 'ホーム', 'secondary')}
   </div>`;
}
export function confirmReset(slot) {
    return statusBar('記録の削除', '', 'parent', '戻る') + `<div class="family danger">
    <h2>ぼうけんデータ ${slot} を消しますか？</h2>
    <p>選んだデータの学習記録、途中の問題、仲間、装備、ガチャ券、コア、スター、設定が消えます。他のぼうけんデータは消えません。元に戻せません。</p>
    <div class="actions">${b('parent', 'やめる', 'primary')}${b('reset', 'データ ' + slot + ' を消す', 'delete')}</div></div>`;
}
