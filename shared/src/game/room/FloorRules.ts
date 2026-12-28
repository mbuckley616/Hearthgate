import { floorLevel } from '../../level/floor';
import type { SimEvent } from '../../sim/types';
import type { PortalTo } from '../portal';
import { jumpById, jumpFloorOptions } from '../jumps';
import { floorSpecFor, readRunPlan, type RunPlan } from '../runPlan';
import type { VillageSave } from '../villageSave';
import { RoomRules, type RoomLink } from './RoomRules';
import { villageByCode } from './VillageRules';
import { isTown, ROAD_DEFS, type TownId } from '../towns';

/**
 * One floor of a generated dungeon run (T4): made when a village's party takes its ring, or when a
 * rest room's deeper ring takes them on. It carries the run's plan (seed, tier, floors, the party's
 * level) to the next floor; the rest room's other ring, and the ring that opens where a run ends,
 * take the party home to the village they came from. The room closes once the party has left.
 */
export class FloorRules<Seat = unknown> extends RoomRules<Seat> {
  /** The village this run's party came from (on this host; a run carried from the other host makes one, Solo first 3). */
  private homeCode: string;
  readonly plan: RunPlan;
  readonly floor: number;
  /** The town the run left from (towns 4), where its rings home lead: a road's is the town at its gate. */
  readonly homeTown: TownId;

  get kind() {
    return 'floor' as const;
  }

  constructor(link: RoomLink<Seat>, options: Record<string, unknown>) {
    // A jump (docs/jump-ins.md) is built from its id alone: whatever else the options say is ignored.
    const found = jumpById(options.jump);
    const jump = found && !found.village ? found : undefined;
    if (jump) options = { jump: jump.id, ...jumpFloorOptions(jump) };
    const home = typeof options.home === 'string' ? options.home : '';
    const plan = readRunPlan(options);
    // A jump may stand in a dungeon type with no runs open yet (the ember lake's Forge-Depths): only from the table.
    if (jump?.run.type) plan.type = jump.run.type;
    const floor = typeof options.floor === 'number' ? Math.max(1, Math.min(plan.floors, Math.round(options.floor))) : 1;
    const spec = { ...floorSpecFor(plan, floor), ...(jump?.start ? { start: jump.start } : {}), ...(jump?.heights ? { heights: jump.heights } : {}), ...(jump?.bossHp !== undefined ? { bossHp: jump.bossHp } : {}), ...(jump?.road ? { road: true as const } : {}) };
    link.log(`floor ${spec.floor} of ${spec.floors}, seed ${spec.seed}, ${spec.pieces} pieces${jump ? `, jump ${jump.id}` : ''}`);
    super(link, floorLevel(spec), jump ?? null);
    this.homeCode = home;
    this.plan = plan;
    this.floor = floor;
    this.homeTown = plan.road ? ROAD_DEFS[plan.road]!.from : isTown(options.town) ? options.town : 'hearthwick';
  }

  get home(): string {
    return this.homeCode;
  }

  open(options: Record<string, unknown>): void {
    super.open(options);
    // A run carried from the other host (Solo first 3) brings its purse in the options, and the save of
    // the village it belongs to, which is made here as its home: the party's banks go to it and the ring
    // home leads to it, so a friend who came along lands in the inviter's village.
    if (this.carry.purse) this.host.receivePurse(this.carry.purse);
    if (this.carry.village && !this.homeCode) void this.makeHome(this.carry.village);
    const key = `${this.home}:${this.floor}`;
    const purse = this.link.lobby.purses.get(key);
    if (purse && this.home) {
      this.link.lobby.purses.delete(key);
      this.host.receivePurse(purse);
    }
    // The village keeps itself open while any floor of its party's run is.
    villageByCode(this.link, this.home)?.runOpened();
  }

  private shut = false;

  closed(): void {
    this.shut = true;
    villageByCode(this.link, this.home)?.runClosed();
  }

  private async makeHome(save: VillageSave): Promise<void> {
    try {
      const code = await this.link.lobby.create('village', { carry: { village: save } });
      if (this.shut) return;
      this.homeCode = code;
      villageByCode(this.link, code)?.runOpened();
    } catch (err) {
      this.link.error('making the run a home village failed', err);
    }
  }

  protected onPortal(to: PortalTo) {
    const town = this.homeTown;
    if (to === 'deeper' && this.floor < this.plan.floors) {
      const purse = this.host.runPurse();
      // To the other host the purse rides the away seat's carry (Solo first 3); here, the lobby.
      if (this.goesAway()) {
        void this.handOff('floor', 'floor', null, { ...this.plan, floor: this.floor + 1, town, ...(purse ? { carry: { purse } } : {}) });
        return;
      }
      if (purse && this.home) this.link.lobby.purses.set(`${this.home}:${this.floor + 1}`, purse);
      void this.handOff('floor', 'floor', null, { ...this.plan, home: this.home, floor: this.floor + 1, town });
      return;
    }
    if (this.roadWalked()) return;
    const home = villageByCode(this.link, this.home);
    void this.handOff('village', 'village', home ? this.home : null, { town });
  }

  /**
   * The ring at a road's gatehouse, once its band has fallen (towns 4): the party walks on into the town
   * past it, a village room of that town, and the browser whose world the run is opens the road. The
   * camp's ring home and a wipe's still lead back to the town the road left.
   */
  private roadWalked(): boolean {
    const to = this.roadDone();
    if (!to) return false;
    const world = this.runWorld();
    if (world) this.link.send({ k: 'walked', road: this.plan.road!, world });
    void this.handOff('village', 'village', null, { town: to, ...(world ? { owner: world } : {}) });
    return true;
  }

  /**
   * A bank pays the village the run came from (P2). Each player's banked event carries the same
   * lumber and stone, the party's, so one a tick is the village's share.
   */
  onEvents(events: readonly SimEvent[]) {
    const bank = events.find((e) => e.kind === 'banked');
    if (bank?.kind === 'banked') villageByCode(this.link, this.home)?.credit(bank.lumber, bank.stone, bank.hench, bank.graveSilver, bank.heartwood ?? 0);
  }

  /** The end card's button (D10): this player alone goes back to the village the run left from, or on past a won road's gatehouse. */
  protected onHome(peer: string) {
    const on = this.roadDone();
    if (on) {
      const world = this.runWorld();
      if (world) this.link.send({ k: 'walked', road: this.plan.road!, world }, peer);
      void this.handOne(peer, null, on);
      return;
    }
    const home = villageByCode(this.link, this.home);
    void this.handOne(peer, home ? this.home : null, this.homeTown);
  }

  /** The town a won road's last stretch leads into (towns 4), or null. */
  private roadDone(): TownId | null {
    const def = this.plan.road ? ROAD_DEFS[this.plan.road] : undefined;
    return def && this.floor >= this.plan.floors && this.host.sim.run.phase === 'won' ? def.to : null;
  }

  /** Whose world the run is: its home village's owner, or a jump's throwaway world (docs/jump-ins.md). */
  private runWorld(): string | null {
    return villageByCode(this.link, this.home)?.village?.id ?? (this.jump ? `jump-${this.jump.id}` : null);
  }
}
