import { STYLES, type Style } from '../../config/tuning';
import { readHenchGear } from '../../net/validate';
import type { Purse } from '../../sim/floorRun';
import { readVillageSave, type VillageSave } from '../villageSave';
import type { RoomKind } from './RoomRules';

/*
 * A party moving between hosts (Solo first 3, docs/solo-first.md "How a solo game becomes a party"):
 * a solo game's worker hands its player to the server at the next ring once they have invited, and
 * the server hands a player who is alone again after a party back to their own browser's worker. Two
 * hosts share no lobby, so the hand-off cannot reserve a seat in a room the other has made: it sends
 * the page an away seat instead, the room to make on the other host and the create options to make it
 * with, and the page makes it there. What a hand-off inside one host keeps beside the room (the run's
 * purse, a player's health and focus, the henchmen's hirer) rides those options as a `carry`.
 *
 * A carry comes from a browser, so it is trusted as the hello's save and loadout are: checked for
 * shape and bounds only. A player who edits one makes their own run easier, which is the risk the
 * note accepted for parties among friends; nothing in it reaches another player's save.
 */

/** What a hand-off carries to a room on the other host, besides the run plan and the henchmen. */
export interface Carry {
  /** The run's unbanked pay (Michael, 31 Oct): the deeper ring's purse. */
  purse?: Purse;
  /** The player's health and focus (B7) from the floor before; the room gives them to its first hello. */
  hp?: number;
  focus?: { style: Style; floors: number };
  /** The session the party's henchmen follow on the host they left: renamed to the first hello here. */
  leader?: string;
  /** The village the run belongs to, made on this host as the run's home (the page adds it). */
  village?: VillageSave;
}

/** A room to make on the other host: the `handoff` message's reservation when the party leaves this one. */
export interface AwaySeat {
  away: { kind: RoomKind; options: Record<string, unknown> };
}

/** The away seat in a hand-off's reservation, or null for an ordinary seat on this host. */
export function awaySeat(reservation: unknown): AwaySeat['away'] | null {
  if (typeof reservation !== 'object' || reservation === null) return null;
  const away = (reservation as Partial<AwaySeat>).away;
  if (typeof away !== 'object' || away === null) return null;
  if (away.kind !== 'village' && away.kind !== 'floor') return null;
  const options = typeof away.options === 'object' && away.options !== null ? away.options : {};
  return { kind: away.kind, options };
}

/** The most a carried purse may hold of each: far past any run's, short of anything absurd. */
const MAX_PURSE = 1_000_000;

/** A create option's carry, checked for shape and bounds; anything wrong in it is left out. */
export function readCarry(v: unknown): Carry {
  if (typeof v !== 'object' || v === null) return {};
  const o = v as Record<string, unknown>;
  const out: Carry = {};
  const count = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_PURSE ? x : null);
  if (typeof o.purse === 'object' && o.purse !== null) {
    const p = o.purse as Record<string, unknown>;
    const coin = count(p.coin);
    const lumber = count(p.lumber);
    const stone = count(p.stone);
    if (coin !== null && lumber !== null && stone !== null) out.purse = { coin, lumber, stone };
  }
  if (typeof o.hp === 'number' && Number.isFinite(o.hp) && o.hp > 0) out.hp = o.hp;
  if (typeof o.focus === 'object' && o.focus !== null) {
    const f = o.focus as Record<string, unknown>;
    if (STYLES.includes(f.style as Style) && typeof f.floors === 'number' && Number.isInteger(f.floors) && f.floors >= 0 && f.floors <= 100) out.focus = { style: f.style as Style, floors: f.floors };
  }
  if (typeof o.leader === 'string' && o.leader.length > 0 && o.leader.length <= 64) out.leader = o.leader;
  const village = readVillageSave(o.village);
  if (village) {
    // The henchmen's gear is checked apart, as in a hello: a bad piece costs that kit its gear.
    const gear = readHenchGear((o.village as Record<string, unknown>).gear);
    if (gear) village.gear = gear;
    out.village = village;
  }
  return out;
}
