/**
 * A keeper's choices as pictures with two or three words (menus 5): the portal's ring, the shop's coins, a
 * companion, the stash's chest, the builder's hammer, the door out and the way back. Drawn in the card's ink.
 */
export type ChoiceIcon = 'portal' | 'shop' | 'hire' | 'stash' | 'build' | 'leave' | 'back' | 'road';

const PATHS: Record<ChoiceIcon, string> = {
  portal: '<ellipse cx="10" cy="10" rx="6" ry="8" fill="none" stroke="#b58cff" stroke-width="2.2"/><ellipse cx="10" cy="10" rx="2.5" ry="4.5" fill="#6b4bb8" opacity="0.7"/>',
  shop: '<ellipse cx="8" cy="14" rx="5" ry="2" fill="#f2c14e" stroke="#8a6414"/><ellipse cx="8" cy="11.5" rx="5" ry="2" fill="#f2c14e" stroke="#8a6414"/><circle cx="14" cy="7" r="4" fill="#f2c14e" stroke="#8a6414"/>',
  hire: '<circle cx="10" cy="5.5" r="3" fill="currentColor"/><path d="M4 18 C4 11 16 11 16 18 Z" fill="currentColor"/>',
  stash: '<rect x="3" y="8" width="14" height="9" rx="1" fill="#8a5a34" stroke="#3a2412"/><path d="M3 8 C3 3 17 3 17 8 Z" fill="#a06a3a" stroke="#3a2412"/><rect x="9" y="8" width="2" height="3" fill="#f2c14e"/>',
  build: '<rect x="9" y="7" width="2.4" height="11" rx="0.6" fill="#a06a3a" transform="rotate(35 10 10)"/><rect x="5" y="2.5" width="9" height="4.5" rx="0.8" fill="#9a97a8" stroke="#4d4a58" transform="rotate(35 10 10)"/>',
  leave: '<rect x="4" y="2" width="9" height="16" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 10 H18 M15 7 L18 10 L15 13" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  back: '<path d="M8 5 L3 10 L8 15 M3 10 H17" fill="none" stroke="currentColor" stroke-width="2"/>',
  // The gate's road map (towns 4): a dirt track winding off between two banks toward the far end.
  road: '<path d="M6 19 C6 13 14 12 12 7 C11 4 9 3 10 1" fill="none" stroke="#a07a4a" stroke-width="4" stroke-linecap="round"/><path d="M6 19 C6 13 14 12 12 7 C11 4 9 3 10 1" fill="none" stroke="#d8b77a" stroke-width="1.4" stroke-dasharray="2 2"/>',
};

export function choiceIcon(icon: ChoiceIcon): string {
  return `<svg class="choice-icon" viewBox="0 0 20 20" width="24" height="24" aria-hidden="true">${PATHS[icon]}</svg>`;
}
