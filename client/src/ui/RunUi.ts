import { promptDevice, promptGlyph } from './prompts';
import { masonBound } from '@hearthgate/shared/sim/mason';
import { bossPhaseMarks, wardstonesStanding } from './bossBar';
import { fallRowsHtml, type FallCost } from './fallCost';
import { gearIconUrl } from './gearIcons';
import { entryOf } from '@hearthgate/shared/sim/catalogue';
import { MODIFIERS } from '@hearthgate/shared/game/portalChoice';
import { tuning } from '@hearthgate/shared/config/tuning';
import { DUNGEON_TYPES, dungeonTypeOf } from '@hearthgate/shared/level/dungeonTypes';
import { bossOf } from '@hearthgate/shared/sim/floorRun';
import { dressing } from '@hearthgate/shared/sim/roles';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import { FINAL_WAVE } from '@hearthgate/shared/sim/run';
import type { SimEvent, SimState } from '@hearthgate/shared/sim/types';

const BANNER_MS = 2600;

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

/**
 * Run UI: wave banners, the Warden's health bar, the run timer, the
 * antechamber prompt and the victory / defeat card. On a generated floor (T4)
 * the same pieces speak of rooms and floors instead of waves.
 */
/** How long "Dungeon cleared" stays once the ring home has opened. */
const CLEARED_AFTER_S = 4;

export class RunUi {
  private banner = document.createElement('div');
  private bannerTitle = document.createElement('div');
  private bannerSub = document.createElement('div');
  private bannerUntil = 0;
  private boss = document.createElement('div');
  private bossFill = document.createElement('div');
  private bossName = document.createElement('div');
  /** A notch for each phase still to come (menus 8), rebuilt when the boss changes. */
  private bossNotches = document.createElement('div');
  private notchesFor = '';
  /** The Wardstones' icon and how many stand, beside the bar while the Mason is Bound (menus 8). */
  private bossWards = document.createElement('div');
  private bossWardCount = document.createElement('span');
  private timer = document.createElement('div');
  private prompt = document.createElement('div');
  /** "Dungeon cleared" in the corner after the Warden's fall on a floor, with the ring's count (Michael, 31 Oct). */
  private cleared = document.createElement('div');
  private end = document.createElement('div');
  private endTitle = document.createElement('div');
  private endBody = document.createElement('div');
  /** The death card's lost and kept rows (menus 9). */
  private fallRows = document.createElement('div');
  private again = document.createElement('div');
  /** The end card's way home on a generated floor (D10): a button, F or A. */
  private home = document.createElement('button');
  /** What the home button (and F, A) asks for; Game sends the server a 'home' message. */
  onHome: () => void = () => {};
  private now = 0;
  /** The generated floor this run is on, or null in the arena; and when it was entered (the prompt shows a while). */
  private floor: FloorSpec | null = null;
  private floorSince = 0;

  constructor() {
    this.banner.className = 'run-banner';
    this.bannerTitle.className = 'run-banner-title';
    this.bannerSub.className = 'run-banner-sub';
    this.banner.append(this.bannerSub, this.bannerTitle);

    this.boss.className = 'boss-bar';
    this.bossName.className = 'boss-name';
    this.bossName.textContent = 'The Warden';
    const track = document.createElement('div');
    track.className = 'boss-track';
    this.bossFill.className = 'boss-fill';
    this.bossNotches.className = 'boss-notches';
    track.append(this.bossFill, this.bossNotches);
    this.bossWards.className = 'boss-wards';
    const stone = document.createElement('span');
    stone.className = 'boss-ward-icon';
    stone.setAttribute('aria-hidden', 'true');
    this.bossWardCount.className = 'boss-ward-count';
    this.bossWards.append(stone, this.bossWardCount);
    this.bossWards.setAttribute('aria-label', 'Wardstones standing');
    const row = document.createElement('div');
    row.className = 'boss-row';
    row.append(track, this.bossWards);
    this.boss.append(this.bossName, row);

    this.timer.className = 'run-timer';
    this.prompt.className = 'run-prompt';
    this.prompt.textContent = 'Step through the gate when you are ready  ·  I for gear';

    this.end.className = 'run-end';
    const card = document.createElement('div');
    card.className = 'run-end-card';
    this.endTitle.className = 'run-end-title';
    this.endBody.className = 'run-end-body';
    this.again.className = 'run-end-again';
    this.home.className = 'run-end-home';
    this.home.type = 'button';
    this.home.innerHTML = 'Return to the village <kbd>F</kbd>';
    this.home.addEventListener('click', () => this.onHome());
    this.fallRows.className = 'run-end-fall';
    card.append(this.endTitle, this.fallRows, this.endBody, this.again, this.home);
    this.end.appendChild(card);

    this.cleared.className = 'run-cleared';
    document.body.append(this.banner, this.boss, this.timer, this.prompt, this.end, this.cleared);
  }

  /** What a wipe took and kept (menus 9), drawn on the death card; empty on a floor with no wipe. */
  setFall(cost: FallCost): void {
    this.fallRows.innerHTML = fallRowsHtml(cost, (item) => gearIconUrl(entryOf(item)));
  }

  /** The phase notches, each lit until the bar passes it, and the Wardstones standing (menus 8). */
  private drawBossMarks(sim: SimState, boss: SimState['enemies'][number]): void {
    const marks = bossPhaseMarks(boss.kind);
    const key = `${boss.id}:${marks.join(',')}`;
    if (key !== this.notchesFor) {
      this.notchesFor = key;
      this.bossNotches.replaceChildren(
        ...marks.map((at) => {
          const n = document.createElement('div');
          n.className = 'boss-notch';
          n.style.left = `${at * 100}%`;
          n.dataset.at = String(at);
          return n;
        }),
      );
    }
    const frac = boss.hp / boss.maxHp;
    for (const n of this.bossNotches.children as HTMLCollectionOf<HTMLElement>) n.classList.toggle('passed', frac <= Number(n.dataset.at));
    const wards = boss.kind === 'mason' ? wardstonesStanding(sim) : 0;
    this.bossWards.style.display = wards > 0 ? '' : 'none';
    this.bossWardCount.textContent = `×${wards}`;
  }

  /** In the village (T3) there is no run: no banner, timer, prompt or end card. */
  hide(): void {
    this.banner.style.opacity = '0';
    for (const el of [this.boss, this.timer, this.prompt, this.end, this.cleared]) el.style.display = 'none';
  }

  setFloor(spec: FloorSpec | null): void {
    this.floor = spec;
    this.floorSince = this.now;
  }

  handle(events: SimEvent[]): void {
    if (this.floor) return this.handleFloor(events);
    for (const ev of events) {
      if (ev.kind === 'waveStart') this.showBanner(ev.boss ? 'Final wave' : `Wave ${ev.wave} of ${FINAL_WAVE}`, ev.title);
      else if (ev.kind === 'waveCleared' && ev.wave < FINAL_WAVE) this.showBanner('Wave cleared', `Catch your breath  +${Math.round(tuning.run.healOnWaveClear * 100)}% health`);
      else if (ev.kind === 'roar') this.showBanner(...roarBanner(ev.phase, ev.king, ev.hand, ev.mason, ev.chief, ev.heart));
      else if (ev.kind === 'reinforcements') this.showBanner('More are coming', 'Reinforcements');
    }
  }

  private handleFloor(events: SimEvent[]): void {
    if (this.floor) for (const [sub, title] of floorBanners(events, this.floor)) this.showBanner(sub, title);
  }

  update(sim: SimState, dt: number, role: 'host' | 'client', carried = 0, bagFull: 'lumber' | 'stone' | null = null): void {
    this.now += dt;
    if (this.floor) return this.updateFloor(sim, this.floor, carried, bagFull);
    const r = sim.run;
    this.banner.style.opacity = this.now < this.bannerUntil ? '1' : '0';

    const boss = sim.enemies.find((e) => e.id === r.bossId && e.ai !== 'dead');
    this.boss.style.display = boss && r.phase === 'wave' ? 'block' : 'none';
    if (boss) {
      this.bossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      this.bossFill.classList.toggle('staggered', boss.ai === 'stagger');
      this.bossName.textContent = boss.phase >= 2 ? 'The Warden — enraged' : 'The Warden';
      this.drawBossMarks(sim, boss);
    }

    const running = r.phase === 'intro' || r.phase === 'wave' || r.phase === 'rest';
    this.timer.style.display = running ? 'block' : 'none';
    if (running) this.timer.textContent = `${formatTime(r.elapsed)}  ·  wave ${Math.max(1, r.wave)}/${FINAL_WAVE}`;

    this.prompt.style.display = r.phase === 'ante' ? 'block' : 'none';
    if (r.phase === 'ante') {
      // Co-op: someone's gone in and the gate is waiting for the rest.
      this.prompt.textContent =
        r.gateWait >= 0
          ? `Waiting for the party  ·  the gate closes in ${Math.max(0, Math.ceil(tuning.run.gateWaitMs / 1000 - r.gateWait))}`
          : 'Step through the gate when you are ready  ·  I for gear';
    }
    this.again.textContent =
      role === 'host' ? 'Step into the ring by the gate to go home  ·  F (or A) to run again  ·  I for gear' : 'Waiting for the host to start again  ·  I for gear';

    const over = r.phase === 'won' || r.phase === 'lost';
    this.end.style.display = over ? 'flex' : 'none';
    this.home.style.display = 'none';
    if (over) {
      this.endTitle.textContent = r.phase === 'won' ? 'Victory' : 'Defeated';
      this.endTitle.className = `run-end-title ${r.phase}`;
      this.endBody.textContent =
        r.phase === 'won' ? `The Warden falls. Run time ${formatTime(r.elapsed)}.` : `Fell on wave ${r.wave} of ${FINAL_WAVE} after ${formatTime(r.elapsed)}.`;
    }
  }

  private updateFloor(sim: SimState, spec: FloorSpec, carried: number, bagFull: 'lumber' | 'stone' | null): void {
    const r = sim.run;
    this.banner.style.opacity = this.now < this.bannerUntil ? '1' : '0';
    const boss = sim.enemies.find((e) => e.id === r.bossId && e.ai !== 'dead');
    this.boss.style.display = boss && r.phase === 'wave' ? 'block' : 'none';
    if (boss) {
      this.bossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      this.bossFill.classList.toggle('staggered', boss.ai === 'stagger');
      // Bound, the Mason's bar shows the stones' icon and count in place of the words (menus 8).
      const boundWords = masonBound(sim) && !tuning.look.bossBarIcons;
      this.bossName.textContent = boss.named ?? (boss.kind === 'king' ? 'The Hollow King' : boss.kind === 'gravehand' ? 'The Gravehand' : boss.kind === 'grubnose' ? 'Chief Grubnose and his Pig' : boss.kind === 'mason' ? (boundWords ? 'The Ossuary Mason — Bound: break the Wardstones' : 'The Ossuary Mason') : boss.phase >= 2 ? 'The Warden — enraged' : 'The Warden');
      this.drawBossMarks(sim, boss);
    }
    const where = `${legOf(spec)}${spec.modifier ? `  ·  ${MODIFIERS[spec.modifier].name}` : ''}`;
    this.timer.style.display = 'block';
    // What a wipe would cost (P1): finds carried since the run left the village (Michael, 31 Oct),
    // and the party's picked-up lumber, stone and coin with the floors before's, lost the same way.
    // Coin is safe while loop.coinSafe is on (Michael, 4 Dec), so it is not at risk.
    const fl = sim.floor;
    const f = fl ? { coin: tuning.loop.coinSafe ? 0 : fl.found.coin + (fl.purse?.coin ?? 0), lumber: fl.found.lumber + (fl.purse?.lumber ?? 0), stone: fl.found.stone + (fl.purse?.stone ?? 0) } : null;
    const found = f ? [f.coin ? `${f.coin} coin` : '', f.lumber ? `${f.lumber} lumber` : '', f.stone ? `${f.stone} stone` : ''].filter(Boolean).join(', ') : '';
    const risk = [carried > 0 ? `${carried} unbanked` : '', found].filter(Boolean).join(', ');
    this.timer.textContent = `${formatTime(r.elapsed)}  ·  ${where}${risk ? `  ·  carrying ${risk}` : ''}`;
    // The way on, for a while after arriving; the doors' wait whenever one is holding for the party.
    const waiting = r.phase === 'ante' && r.gateWait >= 0;
    const arriving = r.phase === 'ante' && this.now - this.floorSince < 8;
    this.prompt.style.display = waiting || arriving || bagFull ? 'block' : 'none';
    // Standing on lumber or stone a full bag cannot take (Michael's A on materials in the bag).
    if (bagFull) this.prompt.textContent = `Your bag is full: the ${bagFull} stays on the floor  ·  I to drop a stack or a find`;
    else if (waiting) this.prompt.textContent = `Waiting for the party  ·  the doors close in ${Math.max(0, Math.ceil(tuning.run.gateWaitMs / 1000 - r.gateWait))}`;
    else if (arriving) this.prompt.textContent = arrivalLine(spec, where);
    // A win is a line in the corner, not a card over the hall (Michael, 31 Oct): the drops are there
    // to pick up, the gold ring opens after a count, and the run's summary waits for the village.
    const won = r.phase === 'won';
    const ringIn = won ? Math.max(0, tuning.loop.homeRingDelayS - r.timer) : 0;
    const showCleared = won && (ringIn > 0 || r.timer - tuning.loop.homeRingDelayS < CLEARED_AFTER_S);
    this.cleared.style.display = showCleared ? 'block' : 'none';
    const clearedWord = spec.road ? 'Road cleared' : 'Dungeon cleared';
    if (showCleared) this.cleared.textContent = ringIn > 0 ? `${clearedWord}  ·  ${formatTime(r.elapsed)}  ·  the way home opens in ${Math.ceil(ringIn)}` : `${clearedWord}  ·  the gold ring home is open`;
    const over = r.phase === 'lost';
    this.end.style.display = over ? 'flex' : 'none';
    this.home.style.display = over ? '' : 'none';
    if (over) {
      // A wipe (D10): the party lies where it fell, and each player goes home from here.
      const solo = sim.players.length <= 1;
      this.endTitle.textContent = r.phase === 'won' ? 'Victory' : solo ? 'You died' : 'Your party was defeated';
      this.endTitle.className = `run-end-title ${r.phase}`;
      this.endBody.textContent = r.phase === 'won' ? `${spec.road ? 'The gatehouse is taken' : 'The Warden falls'}. Run time ${formatTime(r.elapsed)}.` : `Fell on ${where} after ${formatTime(r.elapsed)}.`;
      this.again.textContent = r.phase === 'won' ? 'Step into the gold ring to go home together, or' : '';
      // Its glyph is the prompt strip's (menus 1): F on keys, A or ✕ on a pad, whichever was pressed last.
      const home = `Return to the village <kbd>${promptGlyph('interact', promptDevice())}</kbd>`;
      if (this.home.innerHTML !== home) this.home.innerHTML = home;
    }
  }

  private showBanner(sub: string, title: string): void {
    this.bannerSub.textContent = sub;
    this.bannerTitle.textContent = title;
    this.bannerUntil = this.now + BANNER_MS / 1000;
  }
}

/**
 * The banners a floor's events would show, heading then title; none unless `look.floorBanners` is on
 * (Michael, 4 Dec: the players figure it out).
 */
export function floorBanners(events: readonly SimEvent[], spec: FloorSpec): [string, string][] {
  if (!tuning.look.floorBanners) return [];
  const out: [string, string][] = [];
  for (const ev of events) {
    // The boss piece's own title is the Warden's whoever waits there, so the hall names the floor's boss.
    // On a road (towns 3) a fight is an ambush and the last is the gatehouse's band, not a boss.
    if (ev.kind === 'waveStart' && spec.road) out.push(ev.boss ? ['The gatehouse', 'Its guards bar the road'] : [`Ambush ${ev.wave}  ·  the road is blocked`, ev.title]);
    else if (ev.kind === 'waveStart') out.push([ev.boss ? 'The last hall' : tuning.dungeon.shutDoors ? `Room ${ev.wave}  ·  the doors are shut` : `Room ${ev.wave}`, ev.boss ? bossTitle(spec) : ev.title]);
    else if (ev.kind === 'waveCleared') {
      // No heal after a room since D7, so the banner names none unless the panel turns it back on.
      const heal = Math.round(tuning.dungeon.healOnClear * 100);
      out.push(['Room cleared', heal > 0 ? `+${heal}% health` : 'Potions and revives are the only heal']);
    }
    else if (ev.kind === 'rested') {
      // Michael, 31 Oct: the rest room is the way out; what the run carries banks only at home.
      const heal = Math.round(tuning.dungeon.restHeal * 100);
      const head = tuning.loop.bankAtRest ? 'Your finds are banked' : heal > 0 ? `+${heal}% health  ·  nothing is banked yet` : 'A way out  ·  nothing is banked yet';
      out.push([head, `Gold ring home banks the run  ·  violet ring deeper, for ${Math.round(tuning.loop.depthBonus * 100)}% more, all of it at stake`]);
    }
    else if (ev.kind === 'roar') out.push(roarBanner(ev.phase, ev.king, ev.hand, ev.mason, ev.chief, ev.heart));
    else if (ev.kind === 'reinforcements') out.push(['More are coming', 'Reinforcements']);
  }
  return out;
}

/** Each roar names what the Warden's next phase brings (E1g); the slice's one roar calls for help. */
function roarBanner(phase: number | undefined, king?: true, hand?: true, mason?: true, chief?: true, heart?: true): [string, string] {
  // The Briar Heart's (towns 6): the stones wake and a Stone-singer mends it.
  // Uprooted (phase 3): it tears free and walks; the stones go dark.
  if (heart && phase === 3) return ['The Heart tears free', 'It walks on its roots now; the stones are dark and the singers flee'];
  if (heart) return ['The stones wake', 'A Stone-singer mends the Heart and holds its bark shut: shoot it'];
  // Chief Grubnose's horn (G2b): the Pig is down, his Nests and Crew come, his loot pile pays them.
  if (chief && phase === 3) return ['The Pig gets up enraged', 'Grubnose remounts: charges in threes, and the rimmed third breaks a guard'];
  if (chief) return ['Grubnose blows his horn', 'His goblins come, and his loot pile pays them: smash it'];
  // The Ossuary Mason's (M3).
  if (mason && phase === 3) return ['The Mason enrages', 'The stones go out; its last swing rolls a shockwave: jump it'];
  if (mason) return ['The Mason calls its Guards', 'Grout pools under every hero: step out of the violet'];
  // The Gravehand's (H2): its rings come off, each weak to one style.
  if (hand && phase === 3) return ['The Gravehand clenches', 'Its knuckles roll toward you: jump them'];
  if (hand) return ['The Gravehand twists off its rings', 'Iron shrugs off blades, Silver wards the hand: shoot it'];
  // The Hollow King's (G4b): each phase's banner names what is new in it.
  if (king && phase === 2) return ['The King calls his knights', 'Barrow Knights rise, and violet circles find every hero'];
  if (king) return ['The hall goes dark', 'The King is faster, and his crown sweeps wide'];
  if (phase === 2) return ['The Warden calls the dead', 'They rise from the edges of the hall'];
  if (phase === 3) return ['The Warden rages', 'Faster sweeps, and slams that roll toward you'];
  return ['The Warden roars', 'It calls for help'];
}

/**
 * The name a road's banner gives it (towns 3): the first road, Hearthwick's to Mossford, is the only one
 * until towns 4 says which road a run is on; a dungeon's is its type's ("Haunted Crypt").
 */
export function runTitle(spec: FloorSpec): string {
  return spec.road ? 'The road to Mossford' : DUNGEON_TYPES[dungeonTypeOf(spec)].name;
}

/** Where in the run a floor is: a dungeon's floors, a road's stretches. */
export function legOf(spec: FloorSpec): string {
  return `${spec.road ? 'stretch' : 'floor'} ${spec.floor} of ${spec.floors}`;
}

/** The line on arriving: the run's name, where in it, and what waits at the far end (a camp or the gatehouse on a road). */
export function arrivalLine(spec: FloorSpec, where = legOf(spec)): string {
  const last = spec.floor >= spec.floors;
  const end = spec.road ? (last ? 'the gatehouse at the far end' : 'a camp at the far end') : last ? `${bossName(spec)} waits at the far end` : 'a place to rest at the far end';
  return `${runTitle(spec)}, ${where}  ·  ${end}  ·  M for the map`;
}

/** Who waits in a floor's boss hall, by its story and type (a Warrens run's is Chief Grubnose, not the Warden). */
export function bossName(spec: FloorSpec): string {
  return bossTitle(spec).replace(/^The /, 'the ');
}

/** The same name as a banner's heading: "The Warden", "Chief Grubnose". */
export function bossTitle(spec: FloorSpec): string {
  return dressing(bossOf(spec.story, spec.type), dungeonTypeOf(spec)).name;
}
