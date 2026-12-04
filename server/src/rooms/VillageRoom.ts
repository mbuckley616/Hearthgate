import type { RoomLink } from "@hearthgate/shared/game/room/RoomRules";
import { VillageRules } from "@hearthgate/shared/game/room/VillageRules";
import { HostRoom, type Seat } from "./HostRoom.js";

/** The host's village (T3): its rules are VillageRules (shared/src/game/room/), this is their Colyseus room. */
export class VillageRoom extends HostRoom {
  protected get kind() {
    return "village" as const;
  }

  protected makeRules(link: RoomLink<Seat>) {
    return new VillageRules(link);
  }
}
