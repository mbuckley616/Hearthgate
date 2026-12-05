import type { RoomLink } from "@hearthgate/shared/game/room/RoomRules";
import { FloorRules } from "@hearthgate/shared/game/room/FloorRules";
import { HostRoom, type Seat } from "./HostRoom.js";

/** One floor of a generated dungeon run (T4): its rules are FloorRules (shared/src/game/room/), this is their Colyseus room. */
export class FloorRoom extends HostRoom {
  protected get kind() {
    return "floor" as const;
  }

  protected makeRules(link: RoomLink<Seat>, options: Record<string, unknown>) {
    return new FloorRules(link, options);
  }
}
