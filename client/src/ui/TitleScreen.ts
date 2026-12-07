import { focusShown, reachable } from './menuFocus';
import { pixelTitle } from './pixelArt';
import { CLASS_NAMES, HERO_CLASSES, type HeroClass } from '@hearthgate/shared/sim/classes';

/** In `client/public/`, a copy of `docs/art/look/00-cover.webp`. */
export const COVER_URL = `${import.meta.env.BASE_URL}cover.webp`;

export interface TitleActions {
  play: () => void;
  host: () => void;
  join: (code: string) => void;
}

/** One line a class (the progression note, "Choosing"): what it fights with and wears, as it is today. */
export const CLASS_LINES: Record<HeroClass, string> = {
  knight: 'Sword, mace or axe, a shield, and plate.',
  sorceress: 'Staff, wand or sceptre, a tome, and robes.',
  ranger: 'Shortbow, longbow or crossbow, a buckler, and hide.',
  rogue: 'Daggers or throwing knives, and dark leather.',
};

/** A cog: Settings (menus 9). */
const COG_SVG =
  '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M10.3 2h3.4l.5 2.6 1.7.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.7 2.6.5v3.4l-2.6.5-.7 1.7 1.5 2.2-2.4 2.4-2.2-1.5-1.7.7-.5 2.6h-3.4l-.5-2.6-1.7-.7-2.2 1.5-2.4-2.4 1.5-2.2-.7-1.7L2 13.7v-3.4l2.6-.5.7-1.7-1.5-2.2 2.4-2.4 2.2 1.5 1.7-.7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></svg>';
/** A pad: Controls (menus 9). */
const PAD_SVG =
  '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M7 6h10a5 5 0 0 1 4.9 4l1 5.2a3 3 0 0 1-5.2 2.6L15.4 16H8.6l-2.3 1.8a3 3 0 0 1-5.2-2.6l1-5.2A5 5 0 0 1 7 6zm0 3v1.5H5.5v2H7V14h2v-1.5h1.5v-2H9V9zm9.5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm-2 2.6a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg>';

/**
 * The title screen (brief M6: "menus and a title screen"): the logo over the
 * live arena, and Play / Host / Join / Settings / Controls. Settings and the
 * controls list are shared with the pause menu.
 */
export class TitleScreen {
  readonly root = document.createElement('div');
  private side = document.createElement('div');
  /** The main action (menus 2): focused whenever the title opens. */
  private play: HTMLButtonElement | null = null;
  private menu!: HTMLElement;
  /** The class screen (the classes item): over the menu's place, until a class is picked. */
  private readonly classes = document.createElement('div');
  visible = true;

  constructor(
    private readonly actions: TitleActions,
    private readonly settings: HTMLElement,
    private readonly controls: HTMLElement,
  ) {
    this.root.className = 'title-screen';
    // Michael's cover (3 Dec) behind the buttons. It carries the logo's own lettering, so the drawn
    // logo steps aside only once the picture has loaded: a page that cannot fetch it keeps a title.
    const backdrop = document.createElement('div');
    backdrop.className = 'title-backdrop';
    const cover = document.createElement('div');
    cover.className = 'title-cover';
    this.root.append(backdrop, cover);
    const img = new Image();
    img.onload = () => this.root.classList.add('has-cover');
    img.src = COVER_URL;
    const logo = document.createElement('div');
    logo.className = 'title-logo';
    logo.appendChild(pixelTitle('HEARTHGATE'));
    const tag = document.createElement('div');
    tag.className = 'title-tag';
    tag.textContent = 'A combat slice';

    const menu = document.createElement('div');
    menu.className = 'title-menu';
    this.menu = menu;
    const button = (label: string, fn: () => void, into: HTMLElement = menu, cls = '') => {
      const b = document.createElement('button');
      b.className = `menu-btn${cls ? ` ${cls}` : ''}`;
      b.textContent = label;
      b.addEventListener('click', fn);
      into.appendChild(b);
      return b;
    };
    // Menus 9: one main action, large and focused; play with friends as one smaller pair under it.
    this.play = button('Play', () => this.actions.play(), menu, 'title-play');
    const friends = document.createElement('div');
    friends.className = 'title-friends';
    const friendsLabel = document.createElement('div');
    friendsLabel.className = 'title-friends-label';
    friendsLabel.textContent = 'With friends';
    const pair = document.createElement('div');
    pair.className = 'title-pair';
    friends.append(friendsLabel, pair);
    menu.appendChild(friends);
    button('Host', () => this.actions.host(), pair);
    const joinRow = document.createElement('div');
    joinRow.className = 'title-join';
    joinRow.style.display = 'none';
    joinRow.innerHTML = '<input maxlength="4" placeholder="CODE" spellcheck="false" aria-label="Party code"><button class="menu-btn small">Join</button>';
    const code = joinRow.querySelector('input')!;
    const go = () => {
      const c = code.value.trim().toUpperCase();
      if (c.length === 4) this.actions.join(c);
    };
    joinRow.querySelector('button')!.addEventListener('click', go);
    code.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') go();
    });
    button(
      'Join',
      () => {
        joinRow.style.display = joinRow.style.display === 'none' ? 'flex' : 'none';
        code.focus();
      },
      pair,
    );
    menu.appendChild(joinRow);
    // T4b's editor is a maker's tool, not a player's: off the title unless the page asks (`?editor`).
    if (new URLSearchParams(location.search).has('editor')) {
      button('Dungeon editor', () => {
        location.href = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}editor.html${location.search.replace(/[?&]editor(=[^&]*)?/, '').replace(/^&/, '?')}`;
      });
    }

    // Settings and Controls as icons in the corner (menus 9), each a 48 px button named for a reader and a hover.
    const corner = document.createElement('div');
    corner.className = 'title-corner';
    const icon = (label: string, svg: string, fn: () => void) => {
      const b = document.createElement('button');
      b.className = 'menu-btn title-icon';
      b.setAttribute('aria-label', label);
      b.title = label;
      b.innerHTML = svg;
      b.addEventListener('click', fn);
      corner.appendChild(b);
      return b;
    };
    icon('Settings', COG_SVG, () => this.showSide(this.settings));
    icon('Controls', PAD_SVG, () => this.showSide(this.controls));

    this.side.className = 'title-side';
    const foot = document.createElement('div');
    foot.className = 'title-foot';
    foot.textContent = 'Solo, or with up to three friends';
    const left = document.createElement('div');
    left.className = 'title-left';
    this.classes.className = 'class-pick';
    this.classes.style.display = 'none';
    left.append(logo, tag, menu, this.classes, foot);
    this.root.append(left, this.side, corner);
    document.body.appendChild(this.root);
    document.body.classList.add('on-title');
    focusShown(this.play ?? undefined);
  }

  /**
   * The class screen (the classes item): the four two by two, each a name, its line and a 48 px
   * button; keys, a pad, a click or a tap picks (rule 4). Opens with the suggested class focused, for
   * a new hero the Knight, for an old save its pick from its highest weapon. Back returns to the menu.
   */
  showClasses(suggested: HeroClass, pick: (cls: HeroClass) => void): void {
    this.classes.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'class-pick-head';
    head.textContent = 'Choose your class';
    const row = document.createElement('div');
    row.className = 'class-pick-row';
    let focus: HTMLButtonElement | null = null;
    for (const cls of HERO_CLASSES) {
      const b = document.createElement('button');
      b.className = `menu-btn class-card class-${cls}`;
      b.dataset.cls = cls;
      b.innerHTML = `<span class="class-card-name">${CLASS_NAMES[cls]}</span><span class="class-card-line">${CLASS_LINES[cls]}</span>`;
      b.addEventListener('click', () => {
        this.hideClasses();
        pick(cls);
      });
      row.appendChild(b);
      if (cls === suggested) focus = b;
    }
    const back = document.createElement('button');
    back.className = 'menu-btn small class-pick-back';
    back.textContent = 'Back';
    back.addEventListener('click', () => {
      this.hideClasses();
      focusShown(this.play ?? undefined);
    });
    this.classes.append(head, row, back);
    this.menu.style.display = 'none';
    this.side.style.display = 'none';
    this.classes.style.display = 'flex';
    focusShown(focus ?? undefined);
  }

  private hideClasses(): void {
    this.classes.style.display = 'none';
    this.menu.style.display = '';
  }

  /** Whether the class screen is up. */
  get pickingClass(): boolean {
    return this.classes.style.display !== 'none';
  }

  private showSide(panel: HTMLElement): void {
    const same = this.side.firstChild === panel && this.side.style.display !== 'none';
    this.side.innerHTML = '';
    this.side.style.display = same ? 'none' : 'block';
    if (!same) {
      this.side.appendChild(panel);
      // Settings or Controls open on their first control (menus 2), so keys and a pad go straight in.
      focusShown(reachable(panel)[0]);
    }
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.style.display = v ? 'flex' : 'none';
    // The game's HUD stays hidden behind the title.
    document.body.classList.toggle('on-title', v);
    if (!v) {
      this.side.style.display = 'none';
      this.hideClasses();
    } else focusShown(this.play ?? undefined);
  }
}
