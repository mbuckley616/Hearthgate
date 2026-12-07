/**
 * "Hearthgate is open in another tab" (Solo first 5, one tab at a time): shown when another tab holds
 * the save. This tab has stopped saving and its solo world is paused; Play here (F, a pad's A, a click
 * or a tap) moves the game to this tab. Nothing on it needs hover; the button is 48 px.
 */
export class OtherTabCard {
  private readonly root = document.createElement('div');
  readonly button = document.createElement('button');
  visible = false;

  constructor(playHere: () => void) {
    // The loading card's look, a plain message over a dimmed game.
    this.root.className = 'loading-card other-tab-card';
    const card = document.createElement('div');
    card.className = 'loading-card-box';
    card.setAttribute('role', 'alertdialog');
    const title = document.createElement('div');
    title.className = 'loading-card-title';
    title.textContent = 'Hearthgate is open in another tab';
    const note = document.createElement('div');
    note.className = 'loading-card-note';
    note.textContent = 'Only one tab saves your hero and village. This one has stopped; play here to move the game to it.';
    this.button.className = 'menu-btn other-tab-play';
    this.button.innerHTML = 'Play here <kbd>F</kbd>';
    this.button.addEventListener('click', playHere);
    card.append(title, note, this.button);
    this.root.appendChild(card);
    this.root.style.display = 'none';
    document.body.appendChild(this.root);
  }

  show(): void {
    this.visible = true;
    this.root.style.display = 'flex';
    this.button.focus();
  }
}
