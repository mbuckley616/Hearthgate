import { tuning } from '../config/tuning';
import type { Collider, CylinderCollider } from '../level/geometry';
import { heroInvulnerable, hurtHero, nextRandom, typed } from './combat';
import type { EnemyState, SimState, ThornRing } from './types';

/**
 * The Briar Heart's bark (towns 6; `docs/bosses.md` 2.6): tanky by rule, as the Mason is Bound. Its
 * bark is closed and every hit lands at `briarHeart.barkTaken`, except while it stands open after a
 * Thorn lash string (`barkOpenUntil`), when it lands at `barkOpenTaken`. 1 for any other enemy.
 */
export function barkMult(state: Pick<SimState, 'time'>, e: Pick<EnemyState, 'kind' | 'barkOpenUntil'>): number {
  if (e.kind !== 'briarHeart') return 1;
  const b = tuning.briarHeart;
  return barkOpen(state, e) ? b.barkOpenTaken : b.barkTaken;
}

/** Is the Heart's bark open now (after a lash string, for `barkOpenMs`)? */
export function barkOpen(state: Pick<SimState, 'time'>, e: Pick<EnemyState, 'barkOpenUntil'>): boolean {
  return e.barkOpenUntil !== undefined && state.time < e.barkOpenUntil;
}

/**
 * Phase 2's bramble wall (towns 6; `docs/bosses.md` 2.6): once a Root ring has rolled out, a ring of
 * thorns stands where it stopped, open in `thornGaps` gaps at angles from the sim's own roll, spread
 * round it. A new wall takes the old one's place. Server-side, in the Heart's brain; prediction meets
 * it as posts in `worldNow`, so walking into it never snaps back.
 */
export function raiseThorns(state: SimState, e: Pick<EnemyState, 'id' | 'x' | 'y' | 'z'>): ThornRing | null {
  const b = tuning.briarHeart;
  if (b.thornLifeMs <= 0) return null;
  const n = Math.max(1, Math.round(b.thornGaps));
  const base = nextRandom(state) * Math.PI * 2;
  const gaps: number[] = [];
  // Spread, not bunched: each gap in its own share of the circle, wandering within the middle half of it.
  for (let i = 0; i < n; i++) gaps.push(wrap(base + ((i + 0.25 + nextRandom(state) * 0.5) * Math.PI * 2) / n));
  const ring: ThornRing = { id: state.nextId++, x: e.x, y: e.y, z: e.z, radius: b.ringRadius, gaps, until: state.time + b.thornLifeMs / 1000, hit: [] };
  state.thorns = [ring];
  state.events.push({ kind: 'thornsRose', enemyId: e.id, x: e.x, z: e.z, radius: ring.radius });
  return ring;
}

function wrap(a: number): number {
  const t = a % (Math.PI * 2);
  return t < 0 ? t + Math.PI * 2 : t;
}

/** The posts of a wall: every `thornSpacingM` round it, none within half a gap (and a post) of a gap's middle. */
export function thornPosts(r: Pick<ThornRing, 'x' | 'z' | 'radius' | 'gaps'>): { x: number; z: number }[] {
  const b = tuning.briarHeart;
  const count = Math.max(6, Math.round((Math.PI * 2 * r.radius) / Math.max(0.2, b.thornSpacingM)));
  const clear = (b.thornGapM / 2 + b.thornPostRadius) / Math.max(r.radius, 0.1);
  const posts: { x: number; z: number }[] = [];
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2;
    if (r.gaps.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < clear)) continue;
    posts.push({ x: r.x + Math.sin(a) * r.radius, z: r.z + Math.cos(a) * r.radius });
  }
  return posts;
}

// A wall's posts are the same every tick it stands; worked out once for each copy of it.
const postCache = new WeakMap<ThornRing, CylinderCollider[]>();

/** A wall as posts: they block movement and arrows; the camera sees past them. */
export function thornColliders(r: ThornRing): CylinderCollider[] {
  let cs = postCache.get(r);
  if (!cs) {
    const b = tuning.briarHeart;
    cs = thornPosts(r).map((p, i) => ({
      kind: 'cylinder' as const,
      id: `thorn-${r.id}-${i}`,
      x: p.x,
      z: p.z,
      radius: b.thornPostRadius,
      yMin: r.y,
      yMax: r.y + b.thornHeightM,
      blocksMovement: true,
      blocksCamera: false,
      fadeable: false,
    }));
    postCache.set(r, cs);
  }
  return cs;
}

/** The colliders with this tick's bramble walls added; the same array when none stand. */
export function withThorns(colliders: Collider[], state: Pick<SimState, 'thorns'>): Collider[] {
  return state.thorns?.length ? [...colliders, ...state.thorns.flatMap(thornColliders)] : colliders;
}

/**
 * Walls past their time wither, and every one does once the Heart has fallen. A hero touching one
 * (on the ground or in the air below its top) is pricked once a wall: blunt, away from the post.
 * The host's alone (prediction never hurts a hero), so it is judged where the server has them.
 */
export function stepThorns(state: SimState): void {
  const heart = state.enemies.find((o) => o.kind === 'briarHeart' && o.ai !== 'dead');
  const live = heart ? state.thorns!.filter((r) => r.until > state.time) : [];
  if (live.length === 0) {
    delete state.thorns;
    return;
  }
  state.thorns = live;
  if (tuning.debug.passiveEnemies) return;
  const b = tuning.briarHeart;
  const reach = b.thornPostRadius + tuning.movement.radius + 0.1;
  for (const r of live) {
    for (const p of state.players) {
      if (p.mode === 'down' || r.hit.includes(p.id) || p.y - r.y >= b.thornHeightM || r.y - p.y >= 1) continue;
      const d = Math.hypot(p.x - r.x, p.z - r.z);
      if (Math.abs(d - r.radius) > reach) continue;
      const post = thornColliders(r).find((c) => Math.hypot(p.x - c.x, p.z - c.z) <= reach);
      if (!post) continue;
      r.hit.push(p.id);
      if (heroInvulnerable(p)) continue;
      hurtHero(state, p, { damage: b.thornDamage * (heart!.hitMult ?? 1), fromX: post.x, fromZ: post.z, enemyId: heart!.id, late: true, ...typed('blunt') });
    }
  }
}
