import { equation, levels } from './math.js';
import { forms, goals, grades, roster, zones } from './islands.js';
import { focus, isClear, nextReview, stats } from './session.js';
import { suggestion } from './hints.js';
import { button as b, image, pad, statusBar, svg } from './ui.js';
function detail(results) {
    const rows = results.map((r, i) => `<li><span>${i + 1}問目</span><b>${equation(r.problem)}</b><span>${{ self: '自分で', help: '手助けあり', model: '見本を見た' }[r.outcome]}</span></li>`).join('');
    return `<ol class="answers-list">${rows}</ol>`;
}
const levelLabel = (step) => levels[step][0] + '　' + levels[step][1];
function selectLevel(id, selected, label, max, auto = false) {
    const options = levels.slice(0, max + 1).map((row, i) => `<option value="${i}" ${selected === i ? 'selected' : ''}>${levelLabel(i)}　${row[2]}</option>`);
    if (auto)
        options.unshift(`<option value="-1" ${selected === -1 ? 'selected' : ''}>おまかせ（進み具合に合わせる）</option>`);
    return `<label>${label}<select id="${id}">${options.join('')}</select></label>`;
}
export function parents(p, cache, previewId, previewTier) {
    const { settings: v, active, reports } = p;
    const latest = reports[0], review = nextReview(p);
    const n = focus(p);
    const where = review ?? latest?.results[4].problem;
    const counts = latest ? stats(latest.results) : [0, 0, 0];
    const log = reports.map((r, i) => `<details ${i === 0 ? 'open' : ''}>
     <summary>${r.day}　${levels[r.step][1]} <small>${stats(r.results).join(' ／ ')}</small></summary>
     <p>ミッション ${pad(r.slot + 1)}　${goals[r.slot][0]}　${r.first ? 'その日最初の５問' : '追加練習'}</p>
     ${detail(r.results)}
    </details>`).join('');
    return statusBar('おうちの方へ', '', 'home') + `
   <div class="family">
    <nav class="subnav">
      ${b('jump-progress', '学習記録')}${b('jump-range', '練習範囲')}${b('jump-effects', '音と演出')}${b('jump-data', '保存')}
    </nav>
    <section id="progress">
     <h2>学習記録</h2>
     <p>これまでに ${p.days.length} 日、${p.nextId - 1 - Number(!!active && !isClear(active))} 回のミッションを完了しました。</p>
     ${active && !isClear(active) ? `<div class="in-progress"><h3>途中　${active.results.length} / ５問</h3>${detail(active.results)}<p>再開するときの式は ${equation(active.current.problem, false)} です。</p></div>` : ''}
     ${latest ? `<h3>直近の５問　${latest.day}</h3>
       <div class="stats">${['自分で', '手助けあり', '見本を見た'].map((x, i) => `<div><span>${x}</span><strong>${counts[i]}<small> 問</small></strong></div>`).join('')}</div>
       <p>「自分で」は初回に追加ヒントなしで正解。「手助けあり」はヒントや再挑戦で正解。「見本を見た」は完成した式を確認した問題です。</p>` : '<p>１回５問を終えると、式ごとの記録がここに残ります。</p>'}
     ${where ? `<div class="guidance"><strong>${review ? '次の復習候補' : '振り返り'}　${equation(where, false)}</strong>
      <p>${suggestion(where)}</p></div>` : ''}
     ${latest ? `<h3>履歴（直近30回）</h3><p>数字の順は「自分で ／ 手助けあり ／ 見本を見た」です。図鑑の復習ではこの記録は変わりません。</p>${log}` : ''}
    </section>
    <section id="range">
     <h2>練習範囲</h2>
     <p>次に始める５問は <strong>${levelLabel(n)}</strong> です。${active ? '途中の問題には変更を反映しません。' : ''}</p>
     <div class="settings">
       ${selectLevel('limit', v.limit, '学校で習った範囲の上限', levels.length - 1)}
       ${selectLevel('fixed', v.fixed, '練習する内容', v.limit, true)}
       ${v.fixed < 0 ? selectLevel('stage', n, 'おまかせの現在位置', v.limit) : ''}
     </div>
     <p>おまかせでは、最後の１問を含めて２～５問目のうち３問以上を自分で解けた回が、２回続くと進みます。１問目は範囲内の復習か準備です。単元を指定すると、その範囲に絞って練習します。</p>
    </section>
    <section id="effects">
     <h2>音と演出</h2>
     <div class="settings">
       <label>効果音と恐竜の声<select id="audio"><option value="0" ${!v.sound ? 'selected' : ''}>オフ</option><option value="1" ${v.sound ? 'selected' : ''}>オン</option></select></label>
       <label for="volume">音量と読み上げの大きさ　<output id="volume-label">${v.volume}%</output>
         <input type="range" id="volume" min="0" max="100" step="5" value="${v.volume}"></label>
       <label>画面の動き<select id="motion">${['system', 'less', 'full'].map((val, i) => `<option value="${val}" ${val === v.motion ? 'selected' : ''}>${['端末の設定に合わせる', '動きを減らす', 'すべての演出を再生'][i]}</option>`).join('')}</select></label>
     </div>
     <p>「よみあげ」は効果音がオフでも使えます。端末に日本語の音声がない場合は、かなで表示します。</p>
     <h3>演出を試す</h3><p>この欄では動きの設定にかかわらず再生します。チケットや学習記録、装備は変わりません。</p>
     <div class="clips">
       ${forms.map((f, i) => b('preview-roar-' + i, image(f[4]) + svg('play') + f[0] + 'の咆哮')).join('')}
       ${b('preview-pod-0', image('pod') + svg('play') + 'カプセル開封')}
       ${[1, 2].map(i => b('preview-equip-' + i, image(forms[i][4]) + svg('play') + forms[i][0] + 'に進化')).join('')}
     </div>
     <h3>仲間の動きと鳴き声・進化</h3>
     <p>まだ出会っていない仲間も、ここで試せます。${v.sound && v.volume ? '' : '声を聞くには「効果音と恐竜の声」をオンにして音量を上げてください。'}</p>
     <div class="settings preview-buddy"><label>仲間を選ぶ<select id="buddy">
       ${roster.map(([name], i) => `<option value="${i}" ${i === previewId ? 'selected' : ''}>${pad(i + 1)}　${name}</option>`).join('')}
     </select></label>
     <label>装備を選ぶ<select id="suit">${grades.map((grade, i) => `<option value="${i}" ${i === previewTier ? 'selected' : ''}>${grade}${i ? '装備' : '姿'}</option>`).join('')}</select></label>
     <div class="preview-buttons">
       ${b('audition', svg('play') + '鳴き声を再生', 'secondary')}
       ${b('trySuit', svg('bolt') + '進化を再生', 'secondary', previewTier ? '' : 'disabled')}
     </div></div>
     <p>シルバーまたはゴールドを選ぶと、装備が付く様子を再生できます。試しても図鑑やコアの数は変わりません。</p>
     <h3>救助の場面</h3>
     <div class="clips">${zones.map((name, i) => b('preview-rescue-' + i, image('zone' + i) + svg('play') + name)).join('')}</div>
    </section>
    <section id="data">
     <h2>ごほうびと保存</h2>
     <p>その日最初の５問を、ヒントや見本を使っても最後まで取り組めば達成です。ガチャ券は集めた日数で18日目まで、コアは６日目まで。休んでも失いません。各地域６体は重複せず、残った仲間から同じ確率で選びます。課金と広告はありません。</p>
     <p>レックスはコア３個でジェット、６個でソーラー装備になります。その日最初の５問を終えた時点で、主役とサポートの仲間も各１個、専用コアを受け取ります。兼任している場合は１個です。合計６個まで貯まり、レックスの分は減りません。</p>
     <p>「そだてる」でコアを入れると、仲間は累計３個でシルバー、６個でゴールドに進化します。以前のサポート日数も最大６日分を引き継ぎます。開放した姿にはいつでも着替えられます。</p>
     <p>カードの枠はサポート３日で銀、６日で金です。カードの式を１回目に自力で正解すると印がつきます。</p>
     <p>ホームの「しゅやくを えらぶ」や、手に入れた仲間のカードで主役を交代できます。主役はホームとクリアの演出に登場します。「いっしょに いく」で選ぶサポート役や、レックスの装備は別々に保存されます。</p>
     <p>１ブラウザーに１人分を保存します。端末やブラウザーの変更、サイトデータの削除では引き継げません。アプリから学習記録をサーバーに送ることはありません。</p>
     <p id="offline">${cache}</p>
     <div class="offline-extras">
       <h3>進化の動画を端末に保存</h3>
       <p>進化後の大きな動画は、育成や再生に合わせて保存します。すべての演出を通信なしで楽しむには、ここでまとめて保存できます。追加は最大約81 MBです。未保存の動画はオフライン時に静止画で表示します。</p>
       ${b('saveSuits', '進化の動画をまとめて保存', 'secondary')}
       <p role="status" id="suit-status"></p>
     </div>
     ${b('confirm', 'このブラウザーの記録を消す', 'delete')}
    </section>
    ${b('home', 'きちへ', 'secondary')}
   </div>`;
}
export function confirmReset() {
    return statusBar('記録の削除', '', 'parent', '戻る') + `<div class="family danger">
    <h2>ダイノギアの記録をすべて消しますか？</h2>
    <p>このブラウザーの学習記録、途中の問題、仲間、装備、チケット、設定がすべて消えます。元に戻せません。</p>
    <div class="actions">${b('parent', 'やめる', 'primary')}${b('reset', 'すべて消す', 'delete')}</div></div>`;
}
