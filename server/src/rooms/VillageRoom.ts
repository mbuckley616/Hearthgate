import type { Client } from "@colyseus/core";
import { planChoice, planRun } from "@hearthgate/shared/game/runPlan";
import { choiceDifficulty, maxDifficulty, randomOpen } from "@hearthgate/shared/game/portalChoice";
import { applyUpgrade, bankHenchmen, henchmanCap, tavernHenchmen, plotsOf, upgradeProblem, villageView, type VillageSave } from "@hearthgate/shared/game/villageSave";
import type { HenchmanCard } from "@hearthgate/shared/sim/henchman";
import type { Style } from "@hearthgate/shared/config/tuning";
import { tuning } from "@hearthgate/shared/config/tuning";
import { buyPrice, dailyStock, sellPrice, storeDay } from "@hearthgate/shared/game/store";
import type { GearItem } from "@hearthgate/shared/sim/catalogue";
import { PROTOCOL_VERSION, type ToHost, type ToPeer } from "@hearthgate/shared/net/protocol";
import type { LevelDef } from "@hearthgate/shared/level/arena";
import { village } from "@hearthgate/shared/level/village";
import { HostRoom, MSG } from "./HostRoom.js";

/** Open villages by code, so a dungeon run can bring its party home to the one it left (T3). */
const villages = new Map<string, VillageRoom>();
/** How long an empty village waits for its party after their run closes (their seats are on the way). */
const RETURN_WAIT_MS = 30_000;

/**
 * The host's village (T3): where Play and an invite code put you, with the four starting buildings,
 * their villagers and the portal. When the party takes the portal, a generated run's first floor
 * is made (T4) and everyone is handed to it. The village stays open while its party is away, so a
 * ring home brings them back to this same village (and its code), and closes once it is empty and
 * no floor of a run it sent out is still open.
 */
export class VillageRoom extends HostRoom {
  /** Floor rooms of this village's runs that are still open. */
  private away = 0;
  /**
   * The village itself (P2): the first save a hello brings, kept here from then on, so the party's
   * banks add to it while they are away. Null until someone with a save has joined.
   */
  private save: VillageSave | null = null;
  /** Henchmen home before the village's save has come (a lone player sent home to a fresh village): banked when it does. */
  private unbankedHench: HenchmanCard[] = [];
  /** The owner's name as their hello last gave it. */
  private ownerName = "";
  /** Who here is the village's owner, by session. */
  private owners = new Set<string>();
  /** The General Store's shelves (P5): the day they were rolled for, at which tier, and what is left. */
  private stockDay = -1;
  private stockTier = 0;
  private stock: GearItem[] = [];
  /** Today's items bought already, by uid, so raising the store's tier does not put them back. */
  private boughtToday = new Set<string>();

  protected get kind() {
    return "village" as const;
  }

  protected levelFor(): LevelDef {
    return village;
  }

  onCreate(options: Record<string, unknown> = {}) {
    super.onCreate(options);
    villages.set(this.roomId, this);
  }

  onDispose() {
    villages.delete(this.roomId);
    super.onDispose();
  }

  protected onPeerMessage(client: Client, msg: ToHost) {
    if (msg.k === "hello") this.onHello(client, msg);
    if (msg.k === "upgrade") this.onUpgrade(client, msg);
    if (msg.k === "buy") this.onBuy(client, msg);
    if (msg.k === "portal") this.onPortalChoice(msg);
    if (msg.k === "hire") this.onHire(client, msg);
    if (msg.k === "dismiss") this.onDismiss(client, msg.kit);
    if (msg.k === "sell") this.onSell(client, msg);
  }

  /**
   * Anyone may ask Keeper Wren (as with the ring's destination); a difficulty past what the shrine's
   * tier opens is refused (P7; Michael, 28 Oct). Whether a story dungeon is open is the browser's
   * to say: progress lives in its save until Phase 3.
   */
  private onPortalChoice(msg: Extract<ToHost, { k: "portal" }>) {
    const shrine = this.save?.tiers.shrine ?? 1;
    if (choiceDifficulty(msg.choice) > maxDifficulty(shrine)) return;
    // A random dungeon waits for the Portal's third tier (Michael, 31 Oct, A).
    if (msg.choice.kind === "random" && !randomOpen(shrine)) return;
    this.host.choice = msg.choice;
    this.host.destination = null;
  }

  /**
   * Old Fenn hires a henchman out (P10): as many at once as the Tavern's tier allows, one of each
   * kit, within the party's four, for the coin the player says they hold. A top-tier Tavern's are quick.
   */
  private onHire(client: Client, msg: Extract<ToHost, { k: "hire" }>) {
    const tier = this.save?.tiers.tavern ?? 1;
    const hench = this.host.sim.players.filter((p) => p.henchman && !p.summon);
    if (hench.length >= tavernHenchmen(tier) || hench.some((p) => p.style === msg.kit)) return;
    if (msg.coin < tuning.village.hireCoin) return;
    // In what the player's save has them wear (Michael, 4 Dec), checked with the message.
    const h = this.host.addHenchman(this.host.playerOf(client.sessionId), msg.kit, { quick: tier >= 4, xp: 0, ...(msg.worn ? { worn: msg.worn } : {}) });
    if (!h) return;
    this.settleHenchmen();
    const done: ToPeer = { k: "hired", kit: msg.kit, coin: tuning.village.hireCoin };
    client.send(MSG, done);
    // The owner's hires stay hired (3 Dec playtest): the save remembers them until they are dismissed.
    if (this.save && this.owners.has(client.sessionId) && !this.save.hired?.includes(msg.kit)) {
      this.save.hired = [...(this.save.hired ?? []), msg.kit];
      for (const c of this.clients) this.sendVillage(c);
    }
  }

  /** Dismissed at the Tavern: gone from the party and, when the owner sends them off, from the save. */
  private onDismiss(client: Client, kit: Style) {
    this.host.dismissHenchman(kit);
    if (!this.save?.hired?.includes(kit) || !this.owners.has(client.sessionId)) return;
    this.save.hired = this.save.hired.filter((k) => k !== kit);
    for (const c of this.clients) this.sendVillage(c);
  }

  /**
   * A fresh village room (a reload, a restart, the room closed) welcomes back the owner's hires at
   * what they banked, for no coin, beside the owner, within the Tavern's count and the party's four,
   * in what the owner's save has them wear (Michael, 4 Dec).
   */
  private welcomeHires(client: Client) {
    if (!this.save?.hired?.length) return;
    const tier = this.save.tiers.tavern;
    const owner = this.host.playerOf(client.sessionId);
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
    const day = storeDay(Date.now());
    const tier = this.save?.tiers.store ?? 1;
    if (day !== this.stockDay) this.boughtToday.clear();
    if (day !== this.stockDay || tier !== this.stockTier) {
      this.stockDay = day;
      this.stockTier = tier;
      this.stock = dailyStock(day, tier).filter((i) => !this.boughtToday.has(i.uid));
    }
    return this.stock;
  }

  /** Anyone in the village may buy (the design doc: visitors use everything); the room says the price. */
  private onBuy(client: Client, msg: Extract<ToHost, { k: "buy" }>) {
    if ((this.save?.tiers.store ?? 1) < 1) return;
    const shelves = this.shelves();
    const item = shelves.find((i) => i.uid === msg.uid);
    if (!item || msg.coin < buyPrice(item)) return;
    this.stock = shelves.filter((i) => i !== item);
    this.boughtToday.add(item.uid);
    const done: ToPeer = { k: "bought", item, coin: buyPrice(item) };
    client.send(MSG, done);
    for (const c of this.clients) this.sendVillage(c);
  }

  /** Aldous buys anything from a bag at his price; the browser takes it out of the bag on the answer. */
  private onSell(client: Client, msg: Extract<ToHost, { k: "sell" }>) {
    // An empty plot has no Aldous behind a counter yet (Michael, 31 Oct, A).
    if ((this.save?.tiers.store ?? 1) < 1) return;
    const done: ToPeer = { k: "sold", uid: msg.item.uid, coin: sellPrice(msg.item) };
    client.send(MSG, done);
  }

  /**
   * The owner raises a building (P4): only they may spend the village, and only what it holds and
   * what their coin covers. Everyone sees the new tier; the owner's browser pays the coin.
   */
  private onUpgrade(client: Client, msg: Extract<ToHost, { k: "upgrade" }>) {
    if (!this.save || !this.owners.has(client.sessionId)) return;
    if (upgradeProblem(villageView(this.save), msg.building, msg.coin)) return;
    const cost = applyUpgrade(this.save, msg.building);
    // A higher Tavern lifts its hires' cap at once (P12), and its top tier quickens them.
    if (msg.building === "tavern") this.settleHenchmen();
    this.settlePlots();
    this.log(`${msg.building} raised to tier ${this.save.tiers[msg.building]}`);
    const done: ToPeer = { k: "upgraded", building: msg.building, tier: this.save.tiers[msg.building], coin: cost.coin };
    client.send(MSG, done);
    for (const c of this.clients) this.sendVillage(c);
  }

  private onHello(client: Client, msg: Extract<ToHost, { k: "hello" }>) {
    if (msg.version !== PROTOCOL_VERSION) return;
    let fresh = false;
    if (!this.save && msg.village) {
      this.save = msg.village;
      fresh = true;
      bankHenchmen(this.save, this.unbankedHench.splice(0));
      this.settlePlots();
      this.log(`the village of ${msg.loadout.name || "a player"}: ${this.save.lumber} lumber, ${this.save.stone} stone`);
    }
    if (this.save && msg.village?.id === this.save.id) {
      this.owners.add(client.sessionId);
      this.ownerName = msg.loadout.name;
      if (fresh) this.welcomeHires(client);
    }
    this.sendVillage(client);
  }

  onLeave(client: Client) {
    this.owners.delete(client.sessionId);
    super.onLeave(client);
  }

  /**
   * A floor of this village's run banked (P1, P2): its lumber and stone are the village's, and the XP
   * its henchmen have earned is theirs to keep (P12).
   */
  credit(lumber: number, stone: number, hench: readonly { style: Style; xp: number }[] = []) {
    if (!this.save) return;
    const kept = bankHenchmen(this.save, hench);
    if (lumber <= 0 && stone <= 0 && !kept) return;
    this.save.lumber += lumber;
    this.save.stone += stone;
    for (const c of this.clients) this.sendVillage(c);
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
    if (kept) for (const c of this.clients) this.sendVillage(c);
  }

  /** The Tavern's rules on the hires here (P12): its cap, their banked XP, its top tier's quickness. */
  private settleHenchmen() {
    if (!this.save) return;
    const tier = this.save.tiers.tavern;
    this.host.settleHenchmen(henchmanCap(tier), this.save.hench ?? {}, tier >= 4);
  }

  /** The buildings still a plot keep their doors shut (Michael, 31 Oct, A): the sim reads it in stepDoors. */
  private settlePlots() {
    if (!this.save) return;
    const plots = plotsOf(this.save.tiers);
    if (plots.length > 0) this.host.sim.plots = plots;
    else delete this.host.sim.plots;
  }

  private sendVillage(client: Client) {
    if (!this.save) return;
    const msg: ToPeer = { k: "village", village: { ...villageView(this.save), stock: this.shelves() }, host: this.ownerName, yours: this.owners.has(client.sessionId) };
    client.send(MSG, msg);
  }

  /** The ring leads into a generated dungeon (T4): a run planned for this party, its first floor a room of its own. */
  protected onPortal() {
    const seed = Math.floor(Math.random() * 0xffffffff);
    const plan = this.host.choice ? planChoice(this.host.sim.players, seed, this.host.choice) : planRun(this.host.sim.players, seed, this.host.destination);
    void this.handOff("floor", "floor", null, { ...plan, home: this.roomId, floor: 1 });
  }

  /** A floor of a run this village sent out has opened (FloorRoom): stay open until the party is home. */
  runOpened() {
    this.away++;
    this.autoDispose = false;
  }

  /**
   * A dungeon this village sent a party into has closed. That happens as the party leaves it, before
   * they have taken their seats here, so an empty village waits a while for them before it closes.
   */
  runClosed() {
    this.away = Math.max(0, this.away - 1);
    if (this.away > 0) return;
    this.autoDispose = true;
    this.clock.setTimeout(() => {
      if (this.away === 0 && this.clients.length === 0) void this.disconnect();
    }, RETURN_WAIT_MS);
  }

  /** The open village with this code, if it is still there. */
  static byCode(code: unknown): VillageRoom | undefined {
    return typeof code === "string" ? villages.get(code) : undefined;
  }
}
