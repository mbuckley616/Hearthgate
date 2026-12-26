import { tuning } from '../../config/tuning';
import { village } from '../../level/village';
import { buildWorld } from '../../level/arena';
import { townLevel } from '../../level/townLevel';
import { PROTOCOL_VERSION, type ToHost, type ToPeer } from '../../net/protocol';
import type { GearItem } from '../../sim/catalogue';
import { KIT_CLASS, kitOf, type HenchKit, type HeroClass } from '../../sim/classes';
import type { HenchmanCard } from '../../sim/henchman';
import { jumpVillage } from '../jumps';
import { choiceDifficulty, maxDifficulty, randomOpen } from '../portalChoice';
import { planChoice, planRoad, planRun } from '../runPlan';
import { isTown, ROAD_DEFS, roadFrom, townsOpened, type TownId } from '../towns';
import { buyPrice, dailyStock, sellPrice, storeDay } from '../store';
import { applyUpgrade, bankHenchmen, companionTier, henchmanCap, materialOf, plotsOf, tavernHenchmen, tierOf, upgradeProblem, villageView, type VillageSave } from '../villageSave';
import { RoomRules, type RoomLink } from './RoomRules';

/** How long an empty village waits for its party after their run closes (their seats are on the way). */
export const RETURN_WAIT_MS = 30_000;

/**
 * The host's village (T3): where Play and an invite code put you, with its buildings, their
 * villagers and the portal. When the party takes the portal, a generated run's first floor is made
 * (T4) and everyone is handed to it. The village stays open while its party is away, so a ring home
 * brings them back to this same village (and its code), and closes once it is empty and no floor of
 * a run it sent out is still open.
 */
export class VillageRules<Seat = unknown> extends RoomRules<Seat> {
  /** Floor rooms of this village's runs that are still open. */
  private away = 0;
  /**
   * The village itself (P2): the first save a hello brings, kept here from then on, so the party's
   * banks add to it while they are away. Null until someone with a save has joined.
   */
  private save: VillageSave | null = null;
  /** Henchmen home before the village's save has come (a lone player sent home to a fresh village): banked when it does. */
  private readonly unbankedHench: HenchmanCard[] = [];
  /** The owner's name as their hello last gave it. */
  private ownerName = '';
  /** The owner's hires have been welcomed back in this room (once, on their first hello). */
  private hiresWelcomed = false;
  /** Who here is the village's owner, by session. */
  private readonly owners = new Set<string>();
  /** The General Store's shelves (P5): the day they were rolled for, at which tier, and what is left. */
  private stockDay = -1;
  private stockTier = 0;
  /** The classes the stock was rolled for: the owner's and their hires', as a key. */
  private stockFor = '';
  /** The owner's class as their hello last gave it; the store leans to it. */
  private ownerClass: HeroClass | undefined;
  private stock: GearItem[] = [];
  /** Today's items bought already, by uid, so raising the store's tier does not put them back. */
  private readonly boughtToday = new Set<string>();
  /**
   * Which town this village is (towns 4): named by the create options when a hand-off makes it (a road's
   * gatehouse, the road map, a ring home), or else by the first save a hello brings (Play, a reload).
   * Once named, only a save of this town is taken as the room's: a friend's Hearthwick never stands in
   * for the owner's Mossford.
   */
  private townId: TownId = 'hearthwick';
  private townNamed = false;
  /**
   * Whose world a room made by travel or a road's gatehouse is (`VillageSave.id`): only that save is the
   * room's, so a friend's hello landing first never owns the town the owner arrives in (the critic, 10 Dec).
   */
  private ownerWorld: string | null = null;

  get kind() {
    return 'village' as const;
  }

  constructor(link: RoomLink<Seat>) {
    super(link, village);
  }

  /**
   * A village made as the home of a run carried from the other host (Solo first 3) is made from its
   * owner's save, so the party's banks have somewhere to go before the owner walks in. If nobody comes
   * (the run closed first), it closes after the wait a run's village gives its party.
   */
  open(options: Record<string, unknown>): void {
    // Named before any hire is placed, so the room can still take the town's own square.
    if (isTown(options.town)) this.nameTown(options.town);
    if (typeof options.owner === 'string' && /^[\w-]{1,32}$/.test(options.owner)) this.ownerWorld = options.owner;
    super.open(options);
    if (!this.save && this.carry.village && this.fits(this.carry.village)) {
      this.nameTown(this.carry.village.town ?? 'hearthwick');
      this.save = this.carry.village;
      this.settlePlots();
      this.link.log(`the village carried with a run: ${this.save.lumber} lumber, ${this.save.stone} stone`);
      this.link.after(RETURN_WAIT_MS, () => {
        if (this.away === 0 && this.link.peers().length === 0) this.link.close();
      });
    }
  }

  get town(): TownId {
    return this.townId;
  }

  private nameTown(town: TownId) {
    this.townId = town;
    this.townNamed = true;
    // Its own square (towns 5), if nobody stands in the room yet; Hearthwick's is the one it was made with.
    const level = townLevel(town);
    if (level !== village && this.host.playTown(town, buildWorld(level))) this.link.log(`playing ${town}'s square`);
  }

  /** Whether a save is of this town (any, until the room's town is named) and, when it was made for one, its owner's world. */
  private fits(save: VillageSave): boolean {
    if (this.ownerWorld && save.id !== this.ownerWorld) return false;
    return !this.townNamed || (save.town ?? 'hearthwick') === this.townId;
  }

  /** The village's save as it stands (null until a hello brought one): for tests and the worker's saving. */
  get village(): Readonly<VillageSave> | null {
    return this.save;
  }

  protected onPeerMessage(peer: string, msg: ToHost) {
    if (msg.k === 'hello') this.onHello(peer, msg);
    if (msg.k === 'upgrade') this.onUpgrade(peer, msg);
    if (msg.k === 'buy') this.onBuy(peer, msg);
    if (msg.k === 'portal') this.onPortalChoice(msg);
    if (msg.k === 'hire') this.onHire(peer, msg);
    if (msg.k === 'dismiss') this.onDismiss(peer, msg.kit);
    if (msg.k === 'sell') this.onSell(peer, msg);
    if (msg.k === 'road') this.onRoad(peer, msg);
    if (msg.k === 'travel') this.onTravel(peer, msg);
  }

  /**
   * The owner walks the road out of this town's gate (towns 4): a run of its stretches, the party handed
   * to its first as through Wren's ring. The gate opens with the shrine at the road's tier (towns.md,
   * "The road onward"); whether the town's last boss has fallen is the browser's to say, as which story
   * dungeons are open is (P7), so the page greys the road until it has.
   */
  private onRoad(peer: string, msg: Extract<ToHost, { k: 'road' }>) {
    if (!this.save || !this.owners.has(peer)) return;
    const road = roadFrom(this.townId);
    const def = road ? ROAD_DEFS[road] : undefined;
    if (!def || road !== msg.road || this.save.tiers.shrine < def.shrine) return;
    const seed = Math.floor(this.link.random() * 0xffffffff);
    void this.handOff('floor', 'floor', null, { ...planRoad(this.host.sim.players, seed, road), home: this.link.code, floor: 1, town: this.townId });
  }

  /**
   * The gate's road map (towns 4, towns.md "Moving between towns"): the owner takes the party to another
   * town their world has opened, at once and for nothing, as a ring takes them; their henchmen go too.
   */
  private onTravel(peer: string, msg: Extract<ToHost, { k: 'travel' }>) {
    if (!this.save || !this.owners.has(peer) || msg.town === this.townId) return;
    if (!townsOpened(this.save.roads ?? []).includes(msg.town)) return;
    void this.handOff('village', 'village', null, { town: msg.town, owner: this.save.id });
  }

  /**
   * Anyone may ask Keeper Wren (as with the ring's destination); a difficulty past what the shrine's
   * tier opens is refused (P7; Michael, 28 Oct). Whether a story dungeon is open is the browser's
   * to say: progress lives in its save until Phase 3.
   */
  private onPortalChoice(msg: Extract<ToHost, { k: 'portal' }>) {
    const shrine = this.save?.tiers.shrine ?? 1;
    if (choiceDifficulty(msg.choice) > maxDifficulty(shrine)) return;
    // A random dungeon waits for the Portal's third tier (Michael, 31 Oct, A).
    if (msg.choice.kind === 'random' && !randomOpen(shrine)) return;
    this.host.choice = msg.choice;
    this.host.destination = null;
  }

  /**
   * Old Fenn hires a henchman out (P10): as many at once as the Tavern's tier allows, one of each
   * kit, within the party's four, for the coin the player says they hold. A top-tier Tavern's are quick.
   */
  private onHire(peer: string, msg: Extract<ToHost, { k: 'hire' }>) {
    const tier = this.save ? companionTier(this.save) : 1;
    const hench = this.host.sim.players.filter((p) => p.henchman && !p.summon);
    if (hench.length >= tavernHenchmen(tier) || hench.some((p) => kitOf(p) === msg.kit)) return;
    if (msg.coin < tuning.village.hireCoin) return;
    // In what the player's save has them wear (Michael, 4 Dec), checked with the message.
    const h = this.host.addHenchman(this.host.playerOf(peer), msg.kit, { quick: tier >= 4, xp: 0, ...(msg.worn ? { worn: msg.worn } : {}) });
    if (!h) return;
    this.settleHenchmen();
    const done: ToPeer = { k: 'hired', kit: msg.kit, coin: tuning.village.hireCoin };
    this.link.send(done, peer);
    // The owner's hires stay hired (3 Dec playtest): the save remembers them until they are dismissed.
    if (this.save && this.owners.has(peer) && !this.save.hired?.includes(msg.kit)) {
      this.save.hired = [...(this.save.hired ?? []), msg.kit];
      this.sendVillageToAll();
    }
  }

  /** Dismissed at the Tavern: gone from the party and, when the owner sends them off, from the save. */
  private onDismiss(peer: string, kit: HenchKit) {
    this.host.dismissHenchman(kit);
    if (!this.save?.hired?.includes(kit) || !this.owners.has(peer)) return;
    this.save.hired = this.save.hired.filter((k) => k !== kit);
    this.sendVillageToAll();
  }

  /**
   * A fresh village room (a reload, a restart, the room closed) welcomes back the owner's hires at
   * what they banked, for no coin, beside the owner, within the Tavern's count and the party's four,
   * in what the owner's save has them wear (Michael, 4 Dec).
   */
  private welcomeHires(peer: string) {
    if (!this.save?.hired?.length) return;
    const tier = companionTier(this.save);
    const owner = this.host.playerOf(peer);
    for (const kit of this.save.hired) {
      const hench = this.host.sim.players.filter((p) => p.henchman && !p.summon);
      if (hench.length >= tavernHenchmen(tier) || hench.some((p) => p.style === kit)) continue;
      const worn = this.save.gear?.[kit];
      this.host.addHenchman(owner, kit, { quick: tier >= 4, xp: this.save.hench?.[kit] ?? 0, ...(worn ? { worn } : {}) });
    }
    this.settleHenchmen();
  }

  /** Today's shelves at the store's tier, rolled afresh when the day or the tier changes. */
  private shelves(): GearItem[] {
    const day = storeDay(this.link.now());
    const tier = this.save?.tiers.store ?? 1;
    if (day !== this.stockDay) this.boughtToday.clear();
    // The owner's class and their hires' (the progression cut's store item): mostly what the village can wear.
    const classes = [...new Set([...(this.ownerClass ? [this.ownerClass] : []), ...(this.save?.hired ?? []).map((k) => KIT_CLASS[k])])];
    const key = classes.join(',');
    if (day !== this.stockDay || tier !== this.stockTier || key !== this.stockFor) {
      this.stockDay = day;
      this.stockTier = tier;
      this.stockFor = key;
      this.stock = dailyStock(day, tier, classes).filter((i) => !this.boughtToday.has(i.uid));
    }
    return this.stock;
  }

  /** Anyone in the village may buy (the design doc: visitors use everything); the room says the price. */
  private onBuy(peer: string, msg: Extract<ToHost, { k: 'buy' }>) {
    if ((this.save?.tiers.store ?? 1) < 1) return;
    const shelves = this.shelves();
    const item = shelves.find((i) => i.uid === msg.uid);
    if (!item || msg.coin < buyPrice(item)) return;
    this.stock = shelves.filter((i) => i !== item);
    this.boughtToday.add(item.uid);
    const done: ToPeer = { k: 'bought', item, coin: buyPrice(item) };
    this.link.send(done, peer);
    this.sendVillageToAll();
  }

  /** Aldous buys anything from a bag at his price; the browser takes it out of the bag on the answer. */
  private onSell(peer: string, msg: Extract<ToHost, { k: 'sell' }>) {
    // An empty plot has no Aldous behind a counter yet (Michael, 31 Oct, A).
    if ((this.save?.tiers.store ?? 1) < 1) return;
    const done: ToPeer = { k: 'sold', uid: msg.item.uid, coin: sellPrice(msg.item) };
    this.link.send(done, peer);
  }

  /**
   * The owner raises a building (P4): only they may spend the village, and only what it holds and
   * what their coin covers. Everyone sees the new tier; the owner's browser pays the coin.
   */
  private onUpgrade(peer: string, msg: Extract<ToHost, { k: 'upgrade' }>) {
    if (!this.save || !this.owners.has(peer)) return;
    if (upgradeProblem(villageView(this.save), msg.building, msg.coin)) return;
    const cost = applyUpgrade(this.save, msg.building);
    // A higher Tavern lifts its hires' cap at once (P12), and its top tier quickens them.
    if (msg.building === 'tavern') this.settleHenchmen();
    this.settlePlots();
    this.link.log(`${msg.building} raised to tier ${tierOf(this.save.tiers, msg.building)}`);
    const done: ToPeer = { k: 'upgraded', building: msg.building, tier: tierOf(this.save.tiers, msg.building), coin: cost.coin };
    this.link.send(done, peer);
    this.sendVillageToAll();
  }

  /**
   * The first save a hello brings names the town before the host welcomes its sender (towns 5), so the
   * welcome can name the square the room plays; `onHello` takes the rest after.
   */
  onMessage(peer: string, msg: ToHost): void {
    if (msg.k === 'hello' && msg.version === PROTOCOL_VERSION && !this.townNamed && !this.save) {
      const save = this.jump ? (jumpVillage(this.jump) ?? msg.village) : msg.village;
      if (save) this.nameTown(save.town ?? 'hearthwick');
    }
    super.onMessage(peer, msg);
  }

  private onHello(peer: string, msg: Extract<ToHost, { k: 'hello' }>) {
    if (msg.version !== PROTOCOL_VERSION) return;
    const first = !this.save && !!msg.village && this.fits(msg.village);
    if (first && msg.village) {
      this.save = msg.village;
      this.nameTown(msg.village.town ?? 'hearthwick');
      bankHenchmen(this.save, this.unbankedHench.splice(0));
      this.settlePlots();
      this.link.log(`the village of ${msg.loadout.name || 'a player'}: ${this.save.lumber} lumber, ${this.save.stone} stone`);
    }
    if (this.save && msg.village?.id === this.save.id) {
      this.owners.add(peer);
      this.ownerName = msg.loadout.name;
      this.ownerClass = msg.loadout.heroClass;
      // The owner's first hello in this room brings their hires back (a carried village's too).
      if (!this.hiresWelcomed) {
        this.hiresWelcomed = true;
        this.welcomeHires(peer);
      }
    }
    // The save's first word goes to anyone already here too: a friend who arrived ahead of the owner was told nothing.
    if (first) this.sendVillageToAll();
    else this.sendVillage(peer);
  }

  onLeave(peer: string) {
    this.owners.delete(peer);
    super.onLeave(peer);
  }

  /**
   * A floor of this village's run banked (P1, P2): its lumber and stone are the village's, and the XP
   * its henchmen have earned is theirs to keep (P12).
   */
  credit(lumber: number, stone: number, hench: readonly { style: HenchKit; xp: number }[] = [], graveSilver = 0, heartwood = 0) {
    if (!this.save) return;
    const kept = bankHenchmen(this.save, hench);
    if (lumber <= 0 && stone <= 0 && graveSilver <= 0 && heartwood <= 0 && !kept) return;
    this.save.lumber += lumber;
    this.save.stone += stone;
    if (graveSilver > 0) this.save.materials = { ...this.save.materials, graveSilver: materialOf(this.save, 'graveSilver') + graveSilver };
    if (heartwood > 0) this.save.materials = { ...this.save.materials, heartwood: materialOf(this.save, 'heartwood') + heartwood };
    this.sendVillageToAll();
  }

  /**
   * Henchmen home from a run keep every point they earned, a wipe's too (Michael, 4 Dec: "exp should be
   * 'sacred' and never taken back"): their XP is banked before the Tavern's rules settle them. A
   * village with no save yet holds the cards until one arrives.
   */
  welcomeHenchmen(cards: readonly HenchmanCard[]): void {
    const kept = this.save ? bankHenchmen(this.save, cards) : (this.unbankedHench.push(...cards), false);
    super.welcomeHenchmen(cards);
    this.settleHenchmen();
    if (kept) this.sendVillageToAll();
  }

  /** The Tavern's rules on the hires here (P12): its cap, their banked XP, its top tier's quickness. */
  private settleHenchmen() {
    if (!this.save) return;
    const tier = companionTier(this.save);
    this.host.settleHenchmen(henchmanCap(tier), this.save.hench ?? {}, tier >= 4);
  }

  /** The buildings still a plot keep their doors shut (Michael, 31 Oct, A): the sim reads it in stepDoors. */
  private settlePlots() {
    if (!this.save) return;
    const plots = plotsOf(this.save.tiers);
    if (plots.length > 0) this.host.sim.plots = plots;
    else delete this.host.sim.plots;
  }

  private sendVillageToAll() {
    for (const p of this.link.peers()) this.sendVillage(p);
  }

  private sendVillage(peer: string) {
    if (!this.save) return;
    const msg: ToPeer = { k: 'village', village: { ...villageView(this.save), stock: this.shelves() }, host: this.ownerName, yours: this.owners.has(peer) };
    this.link.send(msg, peer);
  }

  /** The ring leads into a generated dungeon (T4): a run planned for this party, its first floor a room of its own. */
  protected onPortal() {
    const seed = Math.floor(this.link.random() * 0xffffffff);
    const plan = this.host.choice ? planChoice(this.host.sim.players, seed, this.host.choice) : planRun(this.host.sim.players, seed, this.host.destination);
    void this.handOff('floor', 'floor', null, { ...plan, home: this.link.code, floor: 1, town: this.townId });
  }

  /** A floor of a run this village sent out has opened (FloorRules): stay open until the party is home. */
  runOpened() {
    this.away++;
    this.link.keepOpen(true);
  }

  /**
   * A dungeon this village sent a party into has closed. That happens as the party leaves it, before
   * they have taken their seats here, so an empty village waits a while for them before it closes.
   */
  runClosed() {
    this.away = Math.max(0, this.away - 1);
    if (this.away > 0) return;
    this.link.keepOpen(false);
    this.link.after(RETURN_WAIT_MS, () => {
      if (this.away === 0 && this.link.peers().length === 0) this.link.close();
    });
  }
}

/** The open village with this code in the lobby, if it is still there. */
export function villageByCode<Seat>(link: RoomLink<Seat>, code: unknown): VillageRules<Seat> | undefined {
  if (typeof code !== 'string') return undefined;
  const rules = link.lobby.find(code);
  return rules instanceof VillageRules ? rules : undefined;
}
