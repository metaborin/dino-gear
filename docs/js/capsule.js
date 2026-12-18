import { rarities } from './islands.js';
// The 24 fps animations spend 18 frames on each charge. The opening motion
// starts 1.22 seconds into the final stage. The draw has already been saved.
export const beat = .75;
export const podDuration = (target) => 2 + beat * target;
export const podRankAt = (target, elapsed) => elapsed < beat ? -1 : Math.min(target, Math.floor(elapsed / beat));
export const podOpensAt = (target) => 1.22 + beat * target;
export const podFile = (rank) => rank > 0 ? 'pod-' + rarities[rank].key : 'pod';
// Only the CURRENT level is passed here. Poster, border, name and lights all
// begin identical and the four positions never disclose the destination.
export function podTitle(rank) {
    const heading = rank < 0 ? 'なにが でるかな？' : rarities[rank].name + '！';
    const lights = rarities.map((_, i) => `<i class="rank${i}${i <= Math.max(0, rank) ? ' lit' : ''}"></i>`).join('');
    return `<span class="rank-meter" aria-hidden="true">${lights}</span>${rank > 0 ? '<small>ランクアップ！</small>' : ''}
    <b>${heading}</b>`;
}
