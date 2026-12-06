/**
 * The top-left corner's column (the progression note's HUD, the concept art's 03): the hero's own portrait and
 * three bars first, the party's frames under them. One column, so neither ever covers the other at any size
 * (the critic, 6 Dec: on a phone in landscape the frames sat over the hero's own bars).
 */
let column: HTMLDivElement | null = null;

export function topLeftColumn(): HTMLDivElement {
  if (!column) {
    column = document.createElement('div');
    column.className = 'hud-corner';
    document.body.appendChild(column);
  }
  return column;
}
