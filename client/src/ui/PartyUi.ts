import { tuning, type Style } from '@hearthgate/shared/config/tuning';
import { topLeftColumn } from './corner';
import { CATALOGUE } from '@hearthgate/shared/sim/catalogue';
import { levelFor } from '@hearthgate/shared/sim/gear';
import { HIRES } from '@hearthgate/shared/sim/henchman';
import { kitOf } from '@hearthgate/shared/sim/classes';
import { heroTitle } from '@hearthgate/shared/sim/specs';
import { magickaMax } from '@hearthgate/shared/sim/magicka';
import { staminaMax } from '@hearthgate/shared/sim/stamina';
import type { PlayerState, SimState } from '@hearthgate/shared/sim/types';
import { ICONS, iconUrl } from './pixelArt';
import { classBadgeHtml, frameClass } from './classCrest';

const KIT_WEAPON: Record<Style, string> = { sword: 'Sword', bow: 'Bow', staff: 'Staff' };

/** Each frame's head (P13), drawn once: a henchman's by kit, a player's hero otherwise. */
const HEADS: Record<string, string> = {};
function headFor(p: PlayerState): string {
  const key = p.henchman ? `head${p.style[0].toUpperCase()}${p.style.slice(1)}` : 'headHero';
  return (HEADS[key] ??= iconUrl(ICONS[key]));
}

/** A frame's second line (P13): a henchman's title and its Tavern's cap; a player's class and weapon. */
function frameLine(p: PlayerState): string {
  if (p.henchman) return `${HIRES[kitOf(p)].title}${p.brain?.cap ? `  ·  up to Lv ${p.brain.cap}` : ''}`;
  const weapon = p.look?.map((id) => CATALOGUE.get(id)).find((e) => e?.slot === 'weapon')?.name ?? KIT_WEAPON[p.style];
  return `${heroTitle(p.style, p.heroClass)}  ·  ${weapon}`;
}

/**
 * A party frame's word for a down hero, as their own HUD reads it. Out of a run's fight a downed hero
 * stands up alone on `downTime` and the bleed-out never ticks (`stepPlayer`), so a frame reading
 * `bleed` there showed a frozen "down 30s" (the critic, 3 Dec). In a fight: Hearthgate's bleed-out
 * left (T5), or out until the room is cleared; the slice's downs just wait.
 */
export function downWords(p: PlayerState, inRun: boolean): string {
  if (p.mode !== 'down') return '';
  if (!inRun) return p.downTime > 0 ? ` · up in ${Math.ceil(p.downTime)}s` : ' · down';
  if (p.bleed === undefined) return ' · down';
  return p.bleed > 0 ? ` · down ${Math.ceil(p.bleed)}s` : ' · out';
}

/**
 * The HUD's own line for a down hero, or null for none. Out of a fight a down hero stands once
 * `downTime` runs out, except on a wiped floor (D10), where the party stays down and the end card takes
 * each home: there `downTime` keeps falling, and the HUD read "back up in -26" over the card (the
 * desktop runner's `glide` clip, 12 Dec). Nothing to count down to, so no line.
 */
export function downLine(p: PlayerState, inRun: boolean): string | null {
  if (p.mode !== 'down') return null;
  if (!inRun) return p.downTime > 0 ? `Down — back up in ${Math.ceil(p.downTime)}` : null;
  if (p.bleed === undefined) return null;
  return p.bleed > 0 ? `Down — bleeding out in ${Math.ceil(p.bleed)}  ·  a friend can revive you` : 'Out until the room is cleared';
}

export interface PartyActions {
  /** Host: open a room and return its code. */
  invite: () => Promise<string>;
  /** Save the player's name. */
  rename: (name: string) => void;
  /** Leave a dead co-op session for solo. */
  playSolo: () => void;
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/**
 * Co-op UI: the party panel on the pause card (name, invite link, status),
 * the other heroes' health frames, and the revive prompt.
 */
/**
 * A frame's three bars (`docs/progression.md`, "HUD": three bars under each portrait, the party's
 * too): health red, Magicka blue, stamina green, each a whole percent so the frame's markup only
 * changes when a bar moves a step.
 */
export function frameBars(p: PlayerState): { hp: number; magicka: number; stamina: number } {
  const pct = (v: number, max: number): number => Math.round(Math.max(0, Math.min(1, max > 0 ? v / max : 0)) * 100);
  return { hp: pct(p.hp, p.maxHp), magicka: pct(p.magicka, magickaMax(p)), stamina: pct(p.stamina, staminaMax(p)) };
}

export class PartyUi {
  /** Goes inside the pause overlay card. */
  readonly panel = document.createElement('div');
  private status = document.createElement('div');
  private link = document.createElement('div');
  private inviteBtn = document.createElement('button');
  private soloBtn = document.createElement('button');
  private frames = document.createElement('div');
  private prompt = document.createElement('div');
  private promptText = document.createElement('div');
  private promptFill = document.createElement('div');
  private endedBanner = document.createElement('div');
  private shownFrames = '';

  constructor(
    name: string,
    private readonly actions: PartyActions,
  ) {
    this.panel.className = 'party-panel';
    // Clicks here mustn't fall through to "click to play".
    this.panel.addEventListener('click', (e) => e.stopPropagation());
    const nameRow = document.createElement('label');
    nameRow.className = 'party-name';
    nameRow.innerHTML = '<span>Your name</span>';
    const input = document.createElement('input');
    input.maxLength = 16;
    input.placeholder = 'Player';
    input.value = name;
    input.addEventListener('change', () => this.actions.rename(input.value.trim().slice(0, 16)));
    nameRow.appendChild(input);

    this.inviteBtn.className = 'party-btn';
    this.inviteBtn.textContent = 'Invite friends';
    this.inviteBtn.addEventListener('click', () => this.invite());
    this.soloBtn.className = 'party-btn';
    this.soloBtn.textContent = 'Play solo instead';
    this.soloBtn.addEventListener('click', () => this.actions.playSolo());
    this.link.className = 'party-link';
    this.status.className = 'party-status';

    const title = document.createElement('div');
    title.className = 'party-title';
    title.textContent = 'Co-op';
    // On the server every player may invite, and anyone whose connection ended may start afresh.
    this.panel.append(title, nameRow, this.status, this.link, this.inviteBtn, this.soloBtn);
    this.soloBtn.style.display = 'none';

    this.frames.className = 'party-frames';
    this.prompt.className = 'revive-prompt';
    this.promptFill.className = 'revive-fill';
    const track = document.createElement('div');
    track.className = 'revive-track';
    track.appendChild(this.promptFill);
    this.prompt.append(this.promptText, track);

    this.endedBanner.className = 'party-ended';
    topLeftColumn().appendChild(this.frames);
    document.body.append(this.prompt, this.endedBanner);
  }

  /** A line where the invite link goes, while the invite waits (Solo first 3: waking the server, the next ring). */
  notice(text: string): void {
    this.link.innerHTML = text ? `<div class="party-note">${esc(text)}</div>` : '';
  }

  /** Back to a game of one's own (Solo first 3): the old link is gone, and Invite can be pressed again. */
  reset(): void {
    this.link.innerHTML = '';
    this.inviteBtn.disabled = false;
    this.inviteBtn.style.display = '';
  }

  /** Start hosting now (the title screen's "Host a party"). */
  inviteNow(): void {
    void this.invite();
  }

  private async invite(): Promise<void> {
    this.inviteBtn.disabled = true;
    try {
      const code = await this.actions.invite();
      const url = `${location.origin}${location.pathname}?join=${code}`;
      // A localhost link only works on this computer (fine for a two-tab test).
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
      const note = local
        ? '<div class="party-note">This link only works on this computer. For a friend, invite from the hosted build.</div>'
        : '';
      this.link.innerHTML = `<div>Send this link to a friend:</div><input readonly value="${esc(url)}"><button class="party-btn small">Copy</button>${note}`;
      const field = this.link.querySelector('input')!;
      const copy = this.link.querySelector('button')!;
      field.addEventListener('focus', () => field.select());
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url);
          copy.textContent = 'Copied';
        } catch {
          field.select();
        }
      });
      this.inviteBtn.style.display = 'none';
    } catch {
      this.inviteBtn.disabled = false;
    }
  }

  /** Per frame: status line, party frames, revive prompt. */
  update(statusText: string, sim: SimState, me: PlayerState | null, localId: string, ended: boolean): void {
    this.status.textContent = statusText;
    this.soloBtn.style.display = ended ? 'inline-block' : 'none';
    if (ended) this.inviteBtn.style.display = 'none';
    this.endedBanner.style.display = ended ? 'block' : 'none';
    if (ended) this.endedBanner.textContent = `${statusText}. "Play solo instead" is in the menu.`;

    // Everyone else in the party: name, health, down. A Necromancer's skeletons come and go too fast for a frame.
    const others = sim.players.filter((p) => p.id !== localId && !p.summon);
    const inRun = sim.run.phase === 'intro' || sim.run.phase === 'wave' || sim.run.phase === 'rest';
    const html = others
      .map((p) => {
        const bars = frameBars(p);
        const down = p.mode === 'down';
        const state = downWords(p, inRun);
        const level = levelFor(p.xp[p.style]);
        return `<div class="party-frame ${down ? 'down' : ''}">
            <div class="party-frame-face"><img class="party-frame-head pixel-art" src="${headFor(p)}" alt="">${classBadgeHtml(frameClass(p))}</div>
            <div class="party-frame-body">
              <div class="party-frame-name">${esc(p.name || 'Player')} <b>Lv ${level}</b>${state}</div>
              <div class="party-frame-line">${esc(frameLine(p))}</div>
              <div class="party-frame-hp"><div style="width:${bars.hp}%"></div></div>
              <div class="party-frame-hp magicka"><div style="width:${bars.magicka}%"></div></div>
              <div class="party-frame-hp stamina${p.staminaOut ? ' out' : ''}"><div style="width:${bars.stamina}%"></div></div>
              <div class="party-frame-hpnum">${Math.ceil(Math.max(0, p.hp))} / ${p.maxHp}</div>
            </div>
          </div>`;
      })
      .join('');
    if (html !== this.shownFrames) {
      this.frames.innerHTML = html;
      this.shownFrames = html;
    }

    // Revive prompt: helping someone, or being helped.
    const c = tuning.coop;
    let text = '';
    let progress = 0;
    if (me && me.mode === 'down' && others.some((p) => p.mode !== 'down')) {
      const out = me.bleed !== undefined && me.bleed <= 0;
      text =
        me.reviveProgress > 0
          ? 'Being revived…'
          : out
            ? 'You are out until the room is cleared. An ally with a Revive Draught can bring you back (hold F next to you).'
            : 'You are down. An ally can revive you (hold F next to you).';
      progress = me.reviveProgress;
    } else if (me && me.mode !== 'down') {
      const near = others.find((p) => p.mode === 'down' && Math.hypot(p.x - me.x, p.z - me.z) <= c.reviveRadius && Math.abs(p.y - me.y) < 1.2);
      if (near) {
        const who = esc(near.name || 'your ally');
        const out = near.bleed !== undefined && near.bleed <= 0;
        const left = me.draughts ?? 0;
        if (!out) text = `Hold F or Space (or A) to revive ${who}`;
        else if (left > 0) text = `Hold F or Space (or A) to use your Revive Draught on ${who} (${left} left)`;
        else text = `${who} is out until the room is cleared, and you have no Revive Draught`;
        progress = near.reviveProgress;
      }
    }
    this.prompt.style.display = text ? 'block' : 'none';
    if (text) {
      this.promptText.textContent = text;
      this.promptFill.style.width = `${Math.min(100, ((progress * 1000) / c.reviveMs) * 100)}%`;
    }
  }
}
