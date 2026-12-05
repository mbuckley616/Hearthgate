import { enemyStats, tuning, type ComboHit } from '../config/tuning';
import type { PropInfo } from '../level/floor';
import { sphereCast, type Collider } from '../level/geometry';
import { comboWindow, damageEnemy, heroInvulnerable, hurtHero, isTargetable, payCombo, typed, type HitSpec } from './combat';
import { attuneAfter, attuneHit, bloomHeal, bloomRoot, bloomSelfHeal, deadeye, isBloomBolt, scoutMark, stormChain, thornshot, venomVolley } from './specs';
import { propOnPath, smashCircle, smashProp } from './smash';
import { masteryPayoffMult } from './mastery';
import { abilityRank } from './talents';
import type { EnemyState, PlayerState, ProjectileState, SimState } from './types';

const PROJECTILE_RADIUS = 0.04;
/** Where projectiles leave the hero, relative to its feet and facing. */
const ARROW_ORIGIN = { forward: 0.5, up: 1.45 };
const BOLT_ORIGIN = { forward: 0.75, up: 1.5 };

const blocksProjectiles = (c: Collider) => c.blocksMovement || c.blocksCamera;

type Payload = Pick<ComboHit, 'damage' | 'poise' | 'knockback' | 'heavy'>;

function spawn(
  state: SimState,
  p: PlayerState,
  payload: Payload,
  partial: Partial<ProjectileState> & Pick<ProjectileState, 'kind'>,
): void {
  state.projectiles.push({
    id: state.nextId++,
    owner: p.id,
    x: p.x,
    y: p.y,
    z: p.z,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 1,
    stuck: false,
    charged: false,
    radius: 0,
    damage: payload.damage,
    poise: payload.poise,
    knockback: payload.knockback,
    heavy: payload.heavy,
    pierce: 1,
    hitIds: [],
    slowTime: 0,
    resolved: false,
    targetId: -1,
    homingLeft: 0,
    crit: false,
    hostile: false,
    style: p.style,
    chained: false,
    marks: false,
    comboed: false,
    ...partial,
  });
}

/** A remote player's late parry of an arrow that's already gone: send a fresh one back from them. */
export function reflectFromHero(state: SimState, p: PlayerState, damage: number, shooterId: number): void {
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  const speed = tuning.archer.arrowSpeed;
  spawn(state, p, { damage, poise: 0, knockback: 0, heavy: false }, {
    kind: 'arrow',
    x: p.x + fx * 0.6,
    y: p.y + 1.3,
    z: p.z + fz * 0.6,
    vx: -fx * speed,
    vz: -fz * speed,
    life: 2,
    hostile: true,
    owner: `e${shooterId}`,
  });
  reflectArrow(state, state.projectiles[state.projectiles.length - 1], p, shooterId);
}

/** A parried enemy arrow turns around and flies back at its archer, as the hero's own shot. */
function reflectArrow(state: SimState, pr: ProjectileState, p: PlayerState, shooterId: number): void {
  const speed = Math.hypot(pr.vx, pr.vy, pr.vz);
  const archer = state.enemies.find((e) => e.id === shooterId && isTargetable(e));
  let dx = -pr.vx;
  let dy = -pr.vy;
  let dz = -pr.vz;
  if (archer) {
    dx = archer.x - pr.x;
    dy = archer.y + 1.2 - pr.y;
    dz = archer.z - pr.z;
  }
  const len = Math.hypot(dx, dy, dz) || 1;
  pr.vx = (dx / len) * speed;
  pr.vy = (dy / len) * speed;
  pr.vz = (dz / len) * speed;
  pr.hostile = false;
  pr.owner = p.id;
  pr.style = p.style;
  pr.damage *= tuning.guard.reflectDamageMult;
  pr.poise = 2;
  pr.charged = true;
  pr.hitIds = [];
  pr.pierce = 1;
  pr.age = 0;
  pr.life = 2;
  // A Crypt Cultist's hex sent back flies home as a bolt, but it is no sorcerer's: it does not chain.
  if (pr.kind === 'bolt') pr.chained = true;
}

/** Arrow along the hero's facing, turned by yawOffset (radians). */
export function spawnArrow(
  state: SimState,
  p: PlayerState,
  payload: Payload,
  yawOffset: number,
  speed: number,
  charged: boolean,
  slowTime = 0,
): void {
  const r = tuning.rangedCombo;
  const yaw = p.yaw + yawOffset;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const pitch = aimPitch(state, p, p.y + ARROW_ORIGIN.up);
  spawn(state, p, payload, {
    kind: 'arrow',
    x: p.x + fx * ARROW_ORIGIN.forward,
    y: p.y + ARROW_ORIGIN.up,
    z: p.z + fz * ARROW_ORIGIN.forward,
    vx: fx * speed * Math.cos(pitch),
    vy: speed * Math.sin(pitch),
    vz: fz * speed * Math.cos(pitch),
    life: r.arrowLifeMs / 1000,
    charged,
    pierce: charged ? Math.max(1, Math.round(r.powerPierce)) : 1,
    // Hunter perk: power and piercing shots slow.
    slowTime: slowTime || (charged && p.mods.perks.includes('hunter') ? tuning.gear.hunterSlowMs / 1000 : 0),
  });
}

/** Frost bolt along the hero's facing, turned by yawOffset (radians), curving toward targetId if given. */
export function spawnBolt(state: SimState, p: PlayerState, payload: Payload, yawOffset: number, targetId = -1, crit = false): void {
  const m = tuning.magicCombo;
  const yaw = p.yaw + yawOffset;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const pitch = aimPitch(state, p, p.y + BOLT_ORIGIN.up);
  spawn(state, p, payload, {
    kind: 'bolt',
    x: p.x + fx * BOLT_ORIGIN.forward,
    y: p.y + BOLT_ORIGIN.up,
    z: p.z + fz * BOLT_ORIGIN.forward,
    vx: fx * m.boltSpeed * Math.cos(pitch),
    vy: m.boltSpeed * Math.sin(pitch),
    vz: fz * m.boltSpeed * Math.cos(pitch),
    life: m.boltLifeMs / 1000,
    targetId,
    homingLeft: targetId >= 0 ? tuning.targeting.boltHomingDeg * (Math.PI / 180) : 0,
    crit,
    damage: crit ? payload.damage * (tuning.abilities.blinkCritMultiplier + abilityRank(p, 'blink') * tuning.talents.blinkCritPerRank) : payload.damage,
  });
}

/**
 * Rune of Blades (the builds pass): a sword's light finisher looses `runes.blades` spectral blades,
 * fanned `runes.bladesSpreadDeg` apart about the hero's facing, flying level and straight for
 * `runes.bladesRangeM`, each through `runes.bladesPierce` enemies for `runes.bladesDamage` of the
 * finisher's hit. Sword damage, so the style's talents and the mismatch rule hold.
 */
export function spawnRuneBlades(state: SimState, p: PlayerState, payload: Payload): void {
  const r = tuning.runes;
  const n = Math.max(1, Math.round(r.blades));
  const spread = r.bladesSpreadDeg * (Math.PI / 180);
  for (let i = 0; i < n; i++) {
    const yaw = p.yaw + (n > 1 ? (i / (n - 1) - 0.5) * spread * (n - 1) : 0);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    spawn(state, p, { damage: payload.damage * r.bladesDamage, poise: payload.poise * r.bladesDamage, knockback: 0, heavy: false }, {
      kind: 'blade',
      x: p.x + fx * 0.6,
      y: p.y + 1.0,
      z: p.z + fz * 0.6,
      vx: fx * r.bladesSpeed,
      vy: 0,
      vz: fz * r.bladesSpeed,
      life: r.bladesRangeM / Math.max(1, r.bladesSpeed),
      pierce: Math.max(1, Math.round(r.bladesPierce)),
      style: 'sword',
    });
  }
  state.events.push({ kind: 'fire', playerId: p.id, projectile: 'blade', heavy: false });
}

/**
 * Vertical aim toward the soft target's chest, so shots reach archers on the
 * ledge (or heroes on it can shoot down). Level when there's no target, or
 * through the reticle with free aim (D12).
 */
function aimPitch(state: SimState, p: PlayerState, originY: number): number {
  const t = state.enemies.find((e) => e.id === p.attackTarget && isTargetable(e));
  if (!t) return p.aimPitch ?? 0;
  const dy = t.y + enemyStats(t.kind).height * 0.6 - originY;
  const d = Math.max(0.5, Math.hypot(t.x - p.x, t.z - p.z));
  return Math.atan2(dy, d);
}

/** Burst lands `range` ahead, or just short of the first wall or pillar in the way. */
export function spawnBurst(
  state: SimState,
  p: PlayerState,
  payload: Payload,
  colliders: readonly Collider[],
  range: number,
  radius: number,
): void {
  const m = tuning.magicCombo;
  const dir = { x: Math.sin(p.yaw), y: 0, z: Math.cos(p.yaw) };
  const origin = { x: p.x, y: p.y + 1, z: p.z };
  const d = range > 0 ? sphereCast(origin, dir, range, 0.2, colliders, (c) => c.blocksMovement) : 0;
  const reach = Math.max(0, d - 0.3);
  spawn(state, p, payload, {
    kind: 'burst',
    x: p.x + dir.x * reach,
    y: p.y,
    z: p.z + dir.z * reach,
    life: m.burstLifeMs / 1000,
    radius,
    slowTime: m.burstSlowMs / 1000,
  });
}

/**
 * Distance along the segment (origin + dir * t, t in [0, len]) where it first
 * comes within reach of a standing enemy's body, or Infinity.
 */
function segmentHitsEnemy(pr: ProjectileState, dir: { x: number; y: number; z: number }, len: number, e: EnemyState): number {
  const s = enemyStats(e.kind);
  return segmentHitsCapsule(pr, dir, len, e.x, e.y, e.z, s.radius, s.height);
}

/** Distance along the segment where it first enters a standing body (vertical cylinder), or Infinity. */
function segmentHitsCapsule(
  pr: ProjectileState,
  dir: { x: number; y: number; z: number },
  len: number,
  bx: number,
  by: number,
  bz: number,
  radius: number,
  height: number,
): number {
  const e = { x: bx, y: by, z: bz };
  const s = { radius, height };
  const r = s.radius + PROJECTILE_RADIUS;
  // Closest approach in the ground plane, then check height at that point.
  const ox = pr.x - e.x;
  const oz = pr.z - e.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-8) return Infinity;
  const b = 2 * (ox * dir.x + oz * dir.z);
  const c = ox * ox + oz * oz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const t = Math.max(0, (-b - Math.sqrt(disc)) / (2 * a));
  if (t > len) return Infinity;
  const y = pr.y + dir.y * t;
  return y >= e.y && y <= e.y + s.height ? t : Infinity;
}

/**
 * Rune of Echoes (the builds pass, Michael's A, 12 Nov): each arrow a bow light finisher loosed
 * (from `from` on in the list) gets a ghost that waits `runes.echoDelayMs` where the arrow was
 * loosed and then flies its line, for `runes.echoDamage` of its hit. It hits what the arrow hit
 * again: a second arrow, not a piece of the first.
 */
export function echoArrows(state: SimState, from: number): void {
  const r = tuning.runes;
  const n = state.projectiles.length;
  for (let i = from; i < n; i++) {
    const pr = state.projectiles[i];
    if (pr.kind !== 'arrow' || pr.echo) continue;
    state.projectiles.push({
      ...pr,
      id: state.nextId++,
      damage: pr.damage * r.echoDamage,
      poise: pr.poise * r.echoDamage,
      hitIds: [],
      echo: true,
      waits: Math.max(0, r.echoDelayMs / 1000),
    });
  }
}

/**
 * Rune of Splitting (the builds pass, Michael's A, 11 Nov): an orb a staff light finisher loosed
 * breaks where it is spent (a burst as it lands, a bolt at the first enemy it strikes) into
 * `runes.splitBolts` bolts fanned `runes.splitSpreadDeg` across the way it was going, each for
 * `runes.splitDamage` of its hit. They start just past the point and do not split again.
 */
function splitOrb(state: SimState, pr: ProjectileState, x: number, y: number, z: number, yaw: number): void {
  if (!pr.splits) return;
  pr.splits = false;
  const owner = state.players.find((p) => p.id === pr.owner);
  if (!owner) return;
  const r = tuning.runes;
  const m = tuning.magicCombo;
  const n = Math.max(1, Math.round(r.splitBolts));
  const spread = r.splitSpreadDeg * (Math.PI / 180);
  for (let i = 0; i < n; i++) {
    const a = yaw + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
    const fx = Math.sin(a);
    const fz = Math.cos(a);
    spawn(state, owner, { damage: pr.damage * r.splitDamage, poise: pr.poise * r.splitDamage, knockback: 0, heavy: false }, {
      kind: 'bolt',
      x: x + fx * 0.6,
      y,
      z: z + fz * 0.6,
      vx: fx * m.boltSpeed,
      vy: 0,
      vz: fz * m.boltSpeed,
      life: (m.boltLifeMs / 1000) * 0.5,
      style: pr.style,
      // The enemy the orb struck is not hit again by its own pieces.
      hitIds: [...pr.hitIds],
    });
  }
  state.events.push({ kind: 'fire', playerId: owner.id, projectile: 'bolt', heavy: false });
}

/**
 * Rune of Draining (the builds pass, Michael's A, 11 Nov): an orb loosed by a staff heavy gives its
 * caster back `runes.drainShare` of the damage it dealt (a burst's over everything it caught, one
 * heal), never past full and never to a downed hero. A blocked or shielded hit deals nothing back.
 */
function drainBack(state: SimState, pr: ProjectileState, dealt: number, x: number, y: number, z: number): void {
  if (!pr.drains || dealt <= 0) return;
  const hero = state.players.find((p) => p.id === pr.owner);
  if (!hero || hero.mode === 'down') return;
  const heal = Math.min(hero.maxHp - hero.hp, dealt * tuning.runes.drainShare);
  if (heal <= 0) return;
  hero.hp += heal;
  state.events.push({ kind: 'runeDrain', playerId: hero.id, x, y: y + 1, z, amount: heal });
}

function hitWithProjectile(state: SimState, pr: ProjectileState, e: EnemyState, dir: { x: number; z: number }): void {
  const len = Math.hypot(dir.x, dir.z) || 1;
  // Skewer payoff: a charged shot through melee-staggered enemies hits harder and doesn't stop.
  const skewer = pr.kind === 'arrow' && pr.charged && e.skewerUntil >= state.time;
  // The ammo slot (C4): frost arrows slow, a barbed charged shot opens a bleed.
  const ammo = pr.kind === 'arrow' && pr.owner[0] !== 'e' ? state.players.find((p) => p.id === pr.owner)?.mods.ammo : undefined;
  // Deadeye (the Assassin's signature): a charged shot in the back crits.
  const backshot = pr.kind === 'arrow' && pr.owner[0] !== 'e' ? deadeye(state.players.find((p) => p.id === pr.owner), pr, e, dir.x, dir.z) : 1;
  // Combo mastery (Michael's A, 10 Nov): the shooter's Skewer rank, read before this payoff counts.
  const skewerMult = skewer ? (1 + tuning.combos.skewerDamageBonus) * masteryPayoffMult(state.players.find((p) => p.id === pr.owner), 'skewer') : 1;
  if (skewer && !pr.comboed) {
    pr.comboed = true;
    payCombo(state, 'skewer', pr.owner, e.x, e.y + 1.2, e.z);
  }
  const hit: HitSpec = {
    projectile: true,
    attackerId: pr.owner,
    damage: pr.damage * skewerMult * backshot,
    poise: pr.poise,
    knockback: pr.knockback,
    heavy: pr.heavy,
    dirX: dir.x / len,
    dirZ: dir.z / len,
    x: pr.x,
    y: pr.y,
    z: pr.z,
    slowTime: ammo === 'frost' ? Math.max(pr.slowTime ?? 0, tuning.gear.frostArrowSlowS) : pr.slowTime,
    crit: pr.crit || backshot > 1,
    style: pr.style,
    combo: skewer || undefined,
  };
  // Attunement (the Sorcerer's signature): the bolt's element reshapes the hit.
  const sorcerer = pr.kind === 'bolt' && pr.owner[0] !== 'e' ? state.players.find((p) => p.id === pr.owner) : undefined;
  attuneHit(state, sorcerer, pr, e, hit);
  const before = e.hp;
  damageEnemy(state, e, hit);
  drainBack(state, pr, before - Math.max(0, e.hp), e.x, e.y, e.z);
  pr.hitIds.push(e.id);
  splitOrb(state, pr, pr.x, pr.y, pr.z, Math.atan2(dir.x, dir.z));
  attuneAfter(state, sorcerer, pr, e);
  if (pr.kind === 'arrow' && pr.style === 'bow' && pr.owner[0] !== 'e') {
    const owner = state.players.find((p) => p.id === pr.owner);
    if (pr.charged) thornshot(state, owner, e);
    scoutMark(state, owner, e, pr.charged);
    if (pr.marks) stormChain(state, owner, pr, e);
    if (pr.marks) venomVolley(state, owner, pr, e);
  }
  if (ammo === 'barbed' && pr.charged && isTargetable(e)) {
    e.bleedTicks = tuning.gear.bleedTicks;
    e.bleedTimer = tuning.gear.bleedTickMs / 1000;
    e.bleedOwner = pr.owner;
  }
  // Detonate setup: volley arrows mark.
  if (pr.marks) {
    const hero = state.players.find((p) => p.id === pr.owner);
    e.detonateUntil = state.time + comboWindow(hero);
    if (hero?.champion) e.detonateBy = hero.id;
  }
  if (!skewer) pr.pierce--;
  if (pr.kind === 'bolt') {
    const druid = state.players.find((p) => p.id === pr.owner);
    bloomRoot(state, druid, pr, e);
    bloomSelfHeal(state, druid, pr);
  }
  if (pr.kind === 'bolt' && !pr.chained) chainBolt(state, pr, e);
}

/** Two pieces of a shatter flick's shard (H3), fanned from where it stopped, flying a short way on. */
function shatterShard(state: SimState, pr: ProjectileState, dir: { x: number; z: number }): void {
  const g = tuning.gravehand;
  const speed = Math.max(1, Math.hypot(pr.vx, pr.vz));
  const yaw = Math.atan2(dir.x, dir.z);
  for (const side of [-1, 1]) {
    const a = yaw + side * g.shatterSplitDeg * (Math.PI / 180);
    // Back off the wall a little, so the piece does not start inside it.
    state.projectiles.push({ ...pr, id: state.nextId++, x: pr.x - dir.x * 0.3, z: pr.z - dir.z * 0.3, vx: Math.sin(a) * speed, vy: 0, vz: Math.cos(a) * speed, age: 0, life: g.shatterFlightS, hitIds: [], shatters: undefined });
  }
  const last = state.projectiles[state.projectiles.length - 1];
  delete last.shatters;
  delete state.projectiles[state.projectiles.length - 2].shatters;
}

export function stepProjectiles(state: SimState, dt: number, colliders: readonly Collider[], props?: readonly PropInfo[]): void {
  for (const pr of state.projectiles) {
    // An echo waiting to fly is nowhere yet; it sounds as it goes.
    if (pr.waits !== undefined) {
      pr.waits -= dt;
      if (pr.waits > 1e-6) continue;
      delete pr.waits;
      state.events.push({ kind: 'fire', playerId: pr.owner, projectile: 'arrow', heavy: false });
    }
    pr.age += dt;
    pr.life -= dt;

    if (pr.kind === 'burst') {
      // Bursts hit everything inside the radius once, as they land.
      if (!pr.resolved) {
        pr.resolved = true;
        // Detonate payoff: a burst that catches a marked enemy grows and hits harder.
        const marked = state.enemies.some(
          (e) => isTargetable(e) && e.detonateUntil >= state.time && Math.abs(e.y - pr.y) <= 1.2 && Math.hypot(e.x - pr.x, e.z - pr.z) <= pr.radius + enemyStats(e.kind).radius,
        );
        const cb = tuning.combos;
        if (marked && pr.owner[0] !== 'e') {
          pr.radius *= 1 + cb.detonateRadiusBonus;
          pr.damage *= (1 + cb.detonateDamageBonus) * masteryPayoffMult(state.players.find((p) => p.id === pr.owner), 'detonate');
          payCombo(state, 'detonate', pr.owner, pr.x, pr.y + 1, pr.z);
        }
        if (pr.owner[0] !== 'e') smashCircle(state, props, pr.owner, pr.x, pr.y, pr.z, pr.radius);
        let dealt = 0;
        for (const e of state.enemies) {
          if (!isTargetable(e) || Math.abs(e.y - pr.y) > 1.2) continue;
          const dx = e.x - pr.x;
          const dz = e.z - pr.z;
          const d = Math.hypot(dx, dz);
          if (d > pr.radius + enemyStats(e.kind).radius) continue;
          if (marked) e.detonateUntil = -1;
          const before = e.hp;
          damageEnemy(state, e, {
            projectile: true,
            attackerId: pr.owner,
            damage: pr.damage,
            poise: pr.poise,
            knockback: pr.knockback,
            heavy: pr.heavy,
            dirX: d > 1e-3 ? dx / d : 0,
            dirZ: d > 1e-3 ? dz / d : 1,
            x: e.x,
            y: e.y + 1,
            z: e.z,
            slowTime: pr.slowTime,
            style: pr.style,
            combo: marked || undefined,
            area: true,
          });
          dealt += before - Math.max(0, e.hp);
        }
        drainBack(state, pr, dealt, pr.x, pr.y, pr.z);
        // Pieces of a split burst fly on the way it was cast, from where it landed.
        const caster = state.players.find((p) => p.id === pr.owner);
        if (caster) splitOrb(state, pr, pr.x, pr.y + 1, pr.z, Math.atan2(pr.x - caster.x, pr.z - caster.z));
      }
      continue;
    }
    if (pr.stuck) continue;

    if (pr.kind === 'arrow') pr.vy -= (tuning.rangedCombo.arrowGravity + (pr.stone ? tuning.slinger.lobGravity : 0)) * dt;
    if (pr.kind === 'bolt' && pr.homingLeft > 0) steerBolt(state, pr, dt);
    const speed = Math.hypot(pr.vx, pr.vy, pr.vz);
    let dist = speed * dt;
    if (dist < 1e-6) continue;
    const dir = { x: pr.vx / speed, y: pr.vy / speed, z: pr.vz / speed };
    const wall = sphereCast(pr, dir, dist, PROJECTILE_RADIUS, colliders, blocksProjectiles);

    // Enemy arrows hit heroes (dodge i-frames let them pass), and nothing else.
    if (pr.hostile) {
      const hit = Math.min(dist, wall);
      let struck = false;
      for (const p of state.players) {
        if (heroInvulnerable(p)) continue;
        const t = segmentHitsCapsule(pr, dir, hit, p.x, p.y, p.z, tuning.movement.radius, tuning.movement.height);
        if (t < Infinity) {
          struck = true;
          const shooter = Number(pr.owner.slice(1));
          const result = hurtHero(state, p, { damage: pr.damage, fromX: pr.x - dir.x * 3, fromZ: pr.z - dir.z * 3, enemyId: shooter, arrow: true, ...typed(pr.kind === 'bolt' ? 'magic' : pr.stone ? 'blunt' : 'pierce') });
          if (result === 'parried') reflectArrow(state, pr, p, shooter);
          else pr.life = 0;
          break;
        }
      }
      if (!pr.hostile) continue;
      if (!struck && pr.life > 0) {
        pr.x += dir.x * hit;
        pr.y += dir.y * hit;
        pr.z += dir.z * hit;
        if (wall < dist) pr.life = 0;
      }
      // The shatter flick (H3): a shard that met a wall or ran its flight out splits in two there.
      if (!struck && pr.life <= 0 && pr.shatters) shatterShard(state, pr, dir);
      continue;
    }

    // Bloom (the Druid's signature): a Druid's bolt heals the allies it flies through, before any enemy stops it.
    if (isBloomBolt(state, pr)) {
      for (const p of state.players) {
        if (segmentHitsCapsule(pr, dir, Math.min(dist, wall), p.x, p.y, p.z, tuning.movement.radius, tuning.movement.height) < Infinity) bloomHeal(state, pr, p);
      }
    }

    // Enemies in the way, nearest first, up to the projectile's pierce.
    const hits = state.enemies
      .filter((e) => isTargetable(e) && !pr.hitIds.includes(e.id))
      .map((e) => ({ e, t: segmentHitsEnemy(pr, dir, Math.min(dist, wall), e) }))
      .filter((h) => h.t < Infinity)
      .sort((a, b) => a.t - b.t);
    // A crate or urn nearer than the first enemy stops the shot and breaks (D4).
    const prop = props ? propOnPath(state, props, pr, dir, Math.min(dist, wall)) : null;
    if (prop && (hits.length === 0 || prop.t < hits[0].t)) {
      smashProp(state, prop.prop, pr.owner);
      pr.x += dir.x * prop.t;
      pr.y += dir.y * prop.t;
      pr.z += dir.z * prop.t;
      pr.life = 0;
      continue;
    }
    let travelled = 0;
    for (const h of hits) {
      if (pr.pierce <= 0) break;
      pr.x += dir.x * (h.t - travelled);
      pr.y += dir.y * (h.t - travelled);
      pr.z += dir.z * (h.t - travelled);
      travelled = h.t;
      hitWithProjectile(state, pr, h.e, dir);
    }
    if (pr.pierce <= 0) {
      pr.life = 0;
      continue;
    }
    dist -= travelled;

    const hit = Math.max(0, Math.min(dist, wall - travelled));
    pr.x += dir.x * hit;
    pr.y += dir.y * hit;
    pr.z += dir.z * hit;
    if (wall - travelled < dist) {
      if (pr.kind === 'arrow') {
        // Embed a little and stay for a while; velocity is kept so the view knows its angle.
        pr.x += dir.x * 0.12;
        pr.y += dir.y * 0.12;
        pr.z += dir.z * 0.12;
        pr.stuck = true;
        pr.life = tuning.rangedCombo.stuckArrowLifeMs / 1000;
      } else {
        pr.life = 0;
      }
    }
  }
  // Rune of Embers: a charged shot that has stopped (spent in an enemy, in a crate, in a wall or the floor, or out of flight) bursts.
  for (const pr of state.projectiles) if (pr.embers && (pr.stuck || pr.life <= 0)) emberBurst(state, pr);
  state.projectiles = state.projectiles.filter((pr) => pr.life > 0);
}

/**
 * Rune of Embers (the builds pass, Michael's A, 12 Nov): where a charged shot from a bow-style weapon
 * with the rune stops, a ring of fire `runes.embersRadiusM` wide hits every enemy in it for
 * `runes.embersDamage` of the shot's hit, as bow damage, and with the element states on leaves it
 * Burning, ready for a Detonate. Fire, whatever the hero's element, as the Whip's is. Once a shot.
 */
function emberBurst(state: SimState, pr: ProjectileState): void {
  pr.embers = false;
  const r = tuning.runes;
  const radius = r.embersRadiusM;
  const hero = state.players.find((p) => p.id === pr.owner);
  // The ring lies on the floor the shooter stands on (an arrow flies about chest high).
  state.events.push({ kind: 'embers', playerId: pr.owner, x: pr.x, y: Math.min(pr.y, hero ? hero.y : pr.y), z: pr.z, radius });
  for (const e of state.enemies) {
    if (!isTargetable(e) || Math.abs(e.y - pr.y) > 1.6) continue;
    const dx = e.x - pr.x;
    const dz = e.z - pr.z;
    const d = Math.hypot(dx, dz);
    if (d > radius + enemyStats(e.kind).radius) continue;
    damageEnemy(state, e, {
      projectile: true,
      attackerId: pr.owner,
      damage: pr.damage * r.embersDamage,
      poise: pr.poise * r.embersDamage,
      knockback: 0,
      heavy: false,
      dirX: d > 1e-3 ? dx / d : 0,
      dirZ: d > 1e-3 ? dz / d : 1,
      x: e.x,
      y: e.y + 1,
      z: e.z,
      style: pr.style,
      area: true,
    });
    if (tuning.combos.elementStates && isTargetable(e)) e.detonateUntil = state.time + comboWindow(hero);
  }
}

/** Bolts curve toward their target, a limited total amount (brief: "Homes up to 15 degrees"). */
function steerBolt(state: SimState, pr: ProjectileState, dt: number): void {
  const target = state.enemies.find((e) => e.id === pr.targetId);
  if (!target || !isTargetable(target)) {
    pr.homingLeft = 0;
    return;
  }
  const heading = Math.atan2(pr.vx, pr.vz);
  const desired = Math.atan2(target.x - pr.x, target.z - pr.z);
  const diff = Math.atan2(Math.sin(desired - heading), Math.cos(desired - heading));
  const step = Math.min(Math.abs(diff), tuning.targeting.boltHomingRateDeg * (Math.PI / 180) * dt, pr.homingLeft);
  pr.homingLeft -= step;
  const yaw = heading + Math.sign(diff) * step;
  const speed = Math.hypot(pr.vx, pr.vz);
  pr.vx = Math.sin(yaw) * speed;
  pr.vz = Math.cos(yaw) * speed;
}

/** Chain perk: a bolt that hits jumps to the nearest other enemy nearby, weaker. */
function chainBolt(state: SimState, pr: ProjectileState, from: EnemyState): void {
  const owner = state.players.find((p) => p.id === pr.owner);
  if (!owner || !owner.mods.perks.includes('chainBolt')) return;
  const g = tuning.gear;
  const next = state.enemies
    .filter((e) => e !== from && isTargetable(e) && !pr.hitIds.includes(e.id))
    .map((e) => ({ e, d: Math.hypot(e.x - from.x, e.z - from.z) }))
    .filter((c) => c.d <= g.chainBoltRange)
    .sort((a, b) => a.d - b.d)[0];
  if (!next) return;
  const t = next.e;
  const from3 = { x: from.x, y: from.y + enemyStats(from.kind).height * 0.6, z: from.z };
  const to = { x: t.x, y: t.y + enemyStats(t.kind).height * 0.6, z: t.z };
  const dx = to.x - from3.x;
  const dy = to.y - from3.y;
  const dz = to.z - from3.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const speed = tuning.magicCombo.boltSpeed;
  // Start just outside the first target so it doesn't hit it again.
  const start = enemyStats(from.kind).radius + 0.15;
  state.projectiles.push({
    ...pr,
    id: state.nextId++,
    x: from3.x + (dx / len) * start,
    y: from3.y + (dy / len) * start,
    z: from3.z + (dz / len) * start,
    vx: (dx / len) * speed,
    vy: (dy / len) * speed,
    vz: (dz / len) * speed,
    age: 0,
    life: tuning.magicCombo.boltLifeMs / 1000,
    damage: pr.damage * g.chainBoltDamageFrac,
    pierce: 1,
    hitIds: [from.id],
    targetId: t.id,
    homingLeft: 0.5,
    crit: false,
    chained: true,
  });
  state.events.push({ kind: 'perk', playerId: owner.id, perk: 'chainBolt', x: from.x, z: from.z });
}
