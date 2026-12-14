import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import http from "node:http";
import { DungeonRoom } from "./rooms/DungeonRoom.js";
import { FloorRoom } from "./rooms/FloorRoom.js";
import { VillageRoom } from "./rooms/VillageRoom.js";

const PORT = Number(process.env.PORT ?? 2567);

const app = express();
app.get("/health", (_req, res) => {
  res.json({ ok: true, game: "hearthgate", phase: 1 });
});

const httpServer = http.createServer(app);
// Colyseus cuts a client that misses two pings 3 s apart. A browser that is not running its page reads
// nothing from its socket, pong included, so one long frame (a slow machine building Mossford's square on
// the welcome, the critic's 10 Dec friend) was a disconnect and a village of their own. Five misses lets a
// page stall about 15 s; a closed tab still says so at once, and only a vanished network waits that long.
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer, pingInterval: 3000, pingMaxRetries: 5 })
});

// Play makes a village (solo is a village of one) and a code joins any room by id. A village's ring starts a
// generated run, a floor room each, its rest rooms' rings leading deeper or home (T4). The slice's arena
// stays as a room of its own for the tests, the lab and the side-by-side (T3's `?dungeon`).
gameServer.define("village", VillageRoom);
gameServer.define("floor", FloorRoom);
gameServer.define("dungeon", DungeonRoom);

gameServer.listen(PORT).then(() => {
  console.log(`Hearthgate server listening on ws://localhost:${PORT}`);
  console.log(`Health check:                http://localhost:${PORT}/health`);
});
