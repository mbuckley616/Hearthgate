import type { RoomLink } from "@hearthgate/shared/game/room/RoomRules";
import { ArenaRules } from "@hearthgate/shared/game/room/ArenaRules";
import { HostRoom, type Seat } from "./HostRoom.js";

/** One run of the slice's arena (T3), kept for the tests and the lab: its rules are ArenaRules (shared/src/game/room/). */
export class DungeonRoom extends HostRoom {
  protected get kind() {
    return "arena" as const;
  }

  protected makeRules(link: RoomLink<Seat>, options: Record<string, unknown>) {
    return new ArenaRules(link, options);
  }
}
