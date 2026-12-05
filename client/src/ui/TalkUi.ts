import { promptDevice, promptGlyph } from './prompts';
import type { Villager } from '@hearthgate/shared/level/village';

/** How long a villager's line stays up, seconds. */
const LINE_S = 7;

/**
 * Talking to villagers (T3): a hint when one is in reach ("F: talk to Aldous", or A on a pad), and
 * their line in a panel at the bottom of the screen once you press it. Purely the browser's: nothing
 * a villager says changes the fight, so the server is not asked.
 */
export class TalkUi {
  private hint = document.createElement('div');
  private box = document.createElement('div');
  private name = document.createElement('div');
  private line = document.createElement('div');
  private shownFor = 0;
  private hinted = '';

  constructor() {
    this.hint.className = 'talk-hint';
    this.box.className = 'talk-box';
    this.name.className = 'talk-name';
    this.line.className = 'talk-line';
    this.box.append(this.name, this.line);
    this.hint.style.display = 'none';
    this.box.style.display = 'none';
    document.body.append(this.hint, this.box);
  }

  /**
   * Per frame: the villager in reach (or null) and whether talk was pressed. A keeper's choices are
   * their card's (P11, KeeperCard); this is the hint and a line said in passing.
   */
  update(near: Villager | null, pressed: boolean, dt: number, door: string | null = null): void {
    if (near && pressed) {
      this.name.textContent = near.name;
      this.line.textContent = near.line;
      this.shownFor = LINE_S;
    }
    this.shownFor = Math.max(0, this.shownFor - dt);
    this.box.style.display = this.shownFor > 0 ? 'block' : 'none';
    // The talk prompt in the strip's glyph (menus 1): the interact key or button of the device last used.
    const what = near && this.shownFor === 0 ? `Talk to ${near.name}` : door ? `${door[0].toUpperCase()}${door.slice(1)}` : '';
    const hint = what ? `<kbd class="glyph glyph-${promptDevice()}">${promptGlyph('interact', promptDevice())}</kbd><span>${what}</span>` : '';
    if (hint !== this.hinted) {
      this.hinted = hint;
      this.hint.innerHTML = hint;
      this.hint.style.display = hint ? 'flex' : 'none';
    }
  }

  /** Show someone's words now (Keeper Wren turning the ring, T4b). */
  say(name: string, line: string): void {
    this.name.textContent = name;
    this.line.textContent = line;
    this.shownFor = LINE_S;
    this.box.style.display = 'block';
  }

  /** Leaving the village: nothing stays up. */
  clear(): void {
    this.shownFor = 0;
    this.update(null, false, 0);
  }
}
