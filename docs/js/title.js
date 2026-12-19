import { clears, continuation, isClear } from './session.js';
function card({ slot, state, player }) {
    const mission = player && continuation(player);
    const action = state === 'empty' ? 'はじめる' : state === 'invalid' ? '一時的に あそぶ' : state === 'temporary' && !player ? 'あそぶ' : 'つづける';
    const detail = state === 'empty' ? 'きろくは まだないよ' : state === 'invalid' ? '前の記録はそのままです' :
        player ? `クリア ${clears(player)}回 ・ なかま ${player.cards.length}体` : 'この端末では保存できません';
    let extra = '';
    if (state === 'temporary' && player)
        extra = 'この画面だけの きろく';
    else if (mission)
        extra = isClear(mission) ? 'ミッション クリア！' : `とちゅうの ５もん：${Math.min(4, mission.results.length)} / 5`;
    return `<button class="profile-card profile-${slot}" type="button" data-go="slot-${slot}">
    <span class="profile-index">${slot}</span><span class="profile-main">
      <span class="profile-label">ぼうけんデータ ${slot}</span>
      <span class="profile-detail">${detail}</span>
      ${extra ? `<span class="profile-detail profile-extra">${extra}</span>` : ''}
    </span><span class="profile-cta">${action} <span aria-hidden="true">›</span></span>
  </button>`;
}
export function titleScreen(data) {
    return `<section class="title-cover" aria-labelledby="cover-heading">
    <div class="title-art" aria-hidden="true"></div>
    <div class="title-brand"><span class="title-tag">レックスと しゅつどう！</span>
    <h1 id="cover-heading">ダイノギア<span>けいさんレスキュー</span></h1>
    <p>５もんに こたえて、<wbr>なかまを たすけよう。</p></div>
    <div class="title-picker"><h2>ぼうけんデータを えらぼう</h2>
      <div class="profile-grid">${data.map(card).join('')}</div>
      <p class="title-note">えらんだ ばんごうに、つづきが のこるよ。</p>
    </div>
  </section>`;
}
