import { arena } from '../../level/arena';
import { RoomRules, type RoomLink } from './RoomRules';
import { villageByCode } from './VillageRules';

/**
 * The combat slice's antechamber, waves and Warden (T3), kept for the tests, the lab and the
 * side-by-side. When the run is won or lost a portal opens in the antechamber; taking it hands the
 * party back to the village they came from (or a new one, if that village has closed).
 */
export class ArenaRules<Seat = unknown> extends RoomRules<Seat> {
  /** The village this run's party came from. */
  readonly home: string;

  get kind() {
    return 'arena' as const;
  }

  constructor(link: RoomLink<Seat>, options: Record<string, unknown>) {
    super(link, arena);
    this.home = typeof options.home === 'string' ? options.home : '';
  }

  closed(): void {
    villageByCode(this.link, this.home)?.runClosed();
  }

  protected onPortal() {
    const home = villageByCode(this.link, this.home);
    void this.handOff('village', 'village', home ? this.home : null, {});
  }
}
