import { chromium, expect, test, type Page } from "@playwright/test";

/**
 * The browser smoke test: the combat slice's client against Hearthgate's server. Solo and two players
 * in a village (T3), walking through the antechamber gate to start a run (`?dungeon` makes a run
 * straight away), and the village's round trip: talk to the keeper, take the ring onto a generated
 * floor (T4), walk it to the rest room (the dev server's cheats clear the rooms that shut on the way)
 * and take the rest room's gold ring home. `?play` skips the title screen as a join link does; the
 * slice's `window.game` handle reads the state. The dungeon editor (T4b) is built by keys alone and played,
 * and Keeper Wren turns the village's ring to a hand-built dungeon.
 *
 * Each player gets a browser of their own: headless Chromium throttles a second page's timers,
 * which starves its frames and inputs (the lesson of the old two-players test).
 */

interface Seen {
  id: string;
  code: string;
  kind: string;
  playing: boolean;
  snaps: number;
  players: { id: string; x: number; z: number; mode: string }[];
  phase: string;
  wave: number;
  enemies: number;
  stats: { snapshots: number; corrections: number; snaps: number; maxCorrection: number };
}

async function seen(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const s = JSON.parse(g.snapshot());
    const session = g.session;
    return {
      id: session.localId,
      code: session.code,
      kind: session.kind,
      playing: session.playing,
      snaps: session.stats.snapshots,
      players: s.players.map((p: any) => ({ id: p.id, x: p.x, z: p.z, mode: p.mode })),
      phase: s.run.phase,
      wave: s.run.wave,
      enemies: s.enemies.filter((e: any) => e.ai !== "dead").length,
      stats: { ...session.stats },
    };
  });
}

/** The page's own hero as the server last had it. */
const mine = (s: Seen) => s.players.find((p) => p.id === s.id)!;

async function open(page: Page, query: string, errors: string[]) {
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/?${query}`);
  await expect.poll(async () => (await seen(page)).playing, { timeout: 20_000 }).toBe(true);
}

/** Hold a key until `done` says so (polled), then let go: a slow headless frame rate must not decide the distance. */
async function holdUntil(page: Page, key: string, done: () => Promise<boolean>, timeoutMs = 15_000) {
  await page.keyboard.down(key);
  const start = Date.now();
  try {
    while (!(await done())) {
      if (Date.now() - start > timeoutMs) throw new Error(`held ${key} for ${timeoutMs} ms`);
      await page.waitForTimeout(50);
    }
  } finally {
    await page.keyboard.up(key);
  }
}

/** The page's own hero as its browser predicts it, a round trip ahead of the snapshot; null mid hand-off. */
async function predicted(page: Page): Promise<{ x: number; z: number } | null> {
  return page.evaluate(() => {
    const session = (window as unknown as { game: any }).game.session;
    const h = session.hero()?.curr;
    const inSnap = JSON.parse((window as unknown as { game: any }).game.snapshot()).players.some((p: any) => p.id === session.localId);
    return h && inSnap ? { x: h.x, z: h.z } : null;
  });
}

/**
 * Face the camera at (x, z) and hold W until the hero is within `tol` of it: W walks where the camera looks.
 * Steered by the predicted hero: a snapshot is a round trip old, and since a slow page steps a long
 * frame whole, the hero covers that much more between looks and circled a small mark (30 Oct). A hold
 * still within 2 m of the mark 3 s after first reaching it is circling it (the critic, 27 Nov: 25 s
 * round a 0.6 m mark in the shrine on a 12 to 16 fps page), so it lets go and taps the rest of the way.
 */
async function walkTo(page: Page, x: number, z: number, tol = 1.2) {
  let nearSince = 0;
  let circling = false;
  const near = async () => {
    const p = await predicted(page);
    // Mid hand-off (a ring taken) the snapshot has no hero of ours yet: the walk is over.
    if (!p) return true;
    await aim(page, x, z, p);
    const d = Math.hypot(p.x - x, p.z - z);
    if (d <= tol) return true;
    // Never reset: a circling hero leaves the zone and comes back, and a straight walk crosses it in well under a second.
    if (d <= tol + 2 && !nearSince) nearSince = Date.now();
    circling = nearSince > 0 && Date.now() - nearSince > 3_000;
    return circling;
  };
  await holdUntil(page, "KeyW", near, 25_000);
  if (!circling) return;
  const reached = await tapUntil(page, x, z, async (p) => Math.hypot(p.x - x, p.z - z) <= tol, 30);
  if (!reached) throw new Error(`circled (${x}, ${z}) and 30 taps did not bring the hero within ${tol} m`);
}

/** Turn the camera from the hero at `p` toward (x, z). */
async function aim(page: Page, x: number, z: number, p: { x: number; z: number }) {
  await page.evaluate(([tx, tz, px, pz]) => {
    (window as unknown as { game: any }).game.cam.yaw = Math.atan2(-(tx - px), -(tz - pz));
  }, [x, z, p.x, p.z]);
}

/**
 * Short taps of W toward (x, z), each judged where the hero comes to rest (`settled`), until `done`.
 * True when done (or mid hand-off, as `predicted`); false when the taps run out.
 */
async function tapUntil(
  page: Page,
  x: number,
  z: number,
  done: (p: { x: number; z: number }) => Promise<boolean>,
  taps: number,
): Promise<boolean> {
  for (let i = 0; i < taps; i++) {
    const p = await settled(page);
    if (!p || (await done(p))) return true;
    await aim(page, x, z, p);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(60);
    await page.keyboard.up("KeyW");
  }
  const p = await settled(page);
  return !p || (await done(p));
}

/**
 * Into the village's ring and stay there. walkTo steers by a snapshot a round trip old and holds W at
 * full speed, so a short walk in can coast clean through the ring and out the far side (29 Oct: the hero
 * 2.6 m from its middle, the ring 2.4). So: walk to its edge, then short taps of W, each one looked at
 * once the snapshot has caught up, until the hero stands well inside.
 */
async function intoRing(page: Page) {
  await walkTo(page, 0, -10.5, 3);
  for (let taps = 0; taps < 40; taps++) {
    const p = await settled(page);
    if (!p || Math.hypot(p.x, p.z + 10.5) < 1.2) return;
    await page.evaluate(([px, pz]) => {
      (window as unknown as { game: any }).game.cam.yaw = Math.atan2(-(0 - px), -(-10.5 - pz));
    }, [p.x, p.z]);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(60);
    await page.keyboard.up("KeyW");
    await page.waitForTimeout(250);
  }
}

/**
 * Where the hero comes to rest: waits until the snapshot has caught up with the prediction and the
 * prediction has stopped moving. Judging a tap by the snapshot alone let the predicted hero coast on
 * past the far edge of the ring after the snapshot said "inside" (critic, 24 Nov: 2.5 to 3.4 m out).
 * Null mid hand-off, as `predicted`.
 */
async function settled(page: Page): Promise<{ x: number; z: number } | null> {
  let last = await predicted(page);
  const start = Date.now();
  while (last && Date.now() - start < 3_000) {
    await page.waitForTimeout(150);
    const now = await predicted(page);
    if (!now) return null;
    const snap = mine(await seen(page));
    const still = Math.hypot(now.x - last.x, now.z - last.z) < 0.05;
    const caughtUp = !!snap && Math.hypot(now.x - snap.x, now.z - snap.z) < 0.15;
    last = now;
    if (still && caughtUp) break;
  }
  return last;
}

/**
 * Into Keeper Wren's shrine (interiors, Michael 28 Oct): round the ring (two seconds in it would take
 * it), to its front door and through, then up to her table. Its inside lies far north of the square.
 */
async function intoShrine(page: Page) {
  await walkTo(page, 3.2, 2, 1.2);
  await walkTo(page, 3.4, -13.6, 0.6);
  await walkTo(page, 0, -13.6, 0.5);
  await throughDoor(page, 0, -16, (z) => z < -50);
  // Short of her table first: at full speed on a snapshot a round trip old, the one long walk could
  // reach the table at its end and slide round behind it, out of reach of the spot in front (1 in 4, 30 Oct).
  await walkTo(page, 0, -77.6, 0.6);
  await walkTo(page, 0, -78.8, 0.5);
  // Then judged where the hero comes to rest, as intoRing is: walkTo stops on a prediction that can
  // still coast on, and on a 5 fps page F then opened nothing (Sessions 280 to 282, about 1 in 6).
  await tapUntil(page, 0, -78.8, () => page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    return !!g.villagerInReach(g.me());
  }), 20);
}

/** And out again, onto the square before the shrine. */
async function outOfShrine(page: Page) {
  await throughDoor(page, 0, -72, (z) => z > -50);
}

/** Walk at a door, F held (a door takes a press, Michael 29 Oct), until the hero is on its other side. */
async function throughDoor(page: Page, x: number, z: number, there: (z: number) => boolean) {
  const through = async () => {
    const p = mine(await seen(page));
    if (!p) return true;
    // Through already: stop steering, or the held key turns round and walks straight back.
    if (there(p.z)) return true;
    const talking = await page.evaluate(([tx, tz, px, pz]) => {
      const g = (window as unknown as { game: any }).game;
      g.cam.yaw = Math.atan2(-(tx - px), -(tz - pz));
      return !!g.villagerInReach(g.me());
    }, [x, z, p.x, p.z]);
    // F by a keeper opens their card, which holds the hero still: hold it only once out of talk.
    if (!talking && !holdingF) {
      holdingF = true;
      await page.keyboard.down("KeyF");
    }
    return false;
  };
  let holdingF = false;
  try {
    await holdUntil(page, "KeyW", through, 15_000);
  } finally {
    await page.keyboard.up("KeyF");
  }
}

test("solo: a village of our own in the browser's worker, the scene drawn, and the hero runs", async ({ page }) => {
  const errors: string[] = [];
  await open(page, "play", errors);
  const s0 = await seen(page);
  expect(s0.code).toMatch(/^[A-Z2-9]{4}$/);
  expect(s0.kind).toBe("village");
  expect(s0.players.map((p) => p.id)).toEqual(["p1"]);
  expect(s0.phase).toBe("ante");

  // The slice's look drew something: a frame of one flat colour compresses to almost nothing as a PNG.
  // (The WebGL canvas keeps no drawing buffer to read pixels back from, so the screenshot measures it.)
  const shot = await page.screenshot();
  expect(shot.length).toBeGreaterThan(30_000);

  const start = mine(s0);
  await holdUntil(page, "KeyD", async () => {
    const p = mine(await seen(page));
    return Math.hypot(p.x - start.x, p.z - start.z) > 3;
  });
  // Let the last inputs land; standing still, prediction and server agree.
  await page.waitForTimeout(800);
  const s1 = await seen(page);
  expect(s1.stats.snaps).toBe(0);
  expect(errors).toEqual([]);
});

test("two players: a friend joins by the code, and each sees the other move", async ({ page, baseURL }) => {
  const errors: string[] = [];
  // A party's game is the server's (Solo first 2: Play alone runs in the worker).
  await open(page, "play&host=server", errors);
  const code = (await seen(page)).code;

  const other = await chromium.launch(test.info().project.use.launchOptions);
  try {
    const page2 = await (await other.newContext({ baseURL })).newPage();
    await open(page2, `join=${code}`, errors);
    const b0 = await seen(page2);
    expect(b0.id).toBe("p2");
    expect(b0.code).toBe(code);
    await expect.poll(async () => (await seen(page)).players.length).toBe(2);

    // Alpha runs; Bravo's drawn world (the server's snapshots) shows it.
    const a0 = mine(await seen(page));
    await holdUntil(page, "KeyA", async () => {
      const p = mine(await seen(page));
      return Math.hypot(p.x - a0.x, p.z - a0.z) > 3;
    });
    await expect
      .poll(async () => {
        const p1 = (await seen(page2)).players.find((p) => p.id === "p1")!;
        return Math.hypot(p1.x - a0.x, p1.z - a0.z);
      })
      .toBeGreaterThan(2.5);
    expect((await seen(page2)).stats.snaps).toBe(0);
  } finally {
    await other.close();
  }
  expect(errors).toEqual([]);
});

test("the run's gate: walking through it starts the run and wave 1 comes", async ({ page }) => {
  const errors: string[] = [];
  await open(page, "play&dungeon", errors);
  expect((await seen(page)).kind).toBe("arena");
  // The camera starts behind the hero, facing the arena: W walks through the antechamber's gate.
  await holdUntil(page, "KeyW", async () => (await seen(page)).phase !== "ante", 20_000);
  await expect.poll(async () => (await seen(page)).phase, { timeout: 10_000 }).toMatch(/intro|wave/);
  await expect.poll(async () => (await seen(page)).enemies, { timeout: 15_000 }).toBeGreaterThan(0);
  const s = await seen(page);
  expect(s.wave).toBe(1);
  expect(s.stats.snaps).toBe(0);
  expect(errors).toEqual([]);
});

test("the village: talk to the keeper, take the ring onto a generated floor, walk it, and the rest room's ring home", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  await open(page, "play", errors);
  const home = (await seen(page)).code;

  // Keeper Wren keeps her shrine; F in reach opens her card (P11). Esc leaves it, then back out to the ring.
  await intoShrine(page);
  await page.keyboard.press("KeyF");
  await expect(page.locator(".keeper-card")).toBeVisible();
  await expect(page.locator(".keeper-name")).toHaveText("Keeper Wren");
  // Down to Build and F: the shrine's whole path, I to IV, here at I (the upgrade ceremony, Michael 30 Oct, A).
  // A new village has nothing to build with, so Confirm is greyed with what is short. Esc steps back, then leaves.
  await page.keyboard.press("KeyS");
  await page.keyboard.press("KeyF");
  await expect(page.locator(".keeper-tier")).toHaveCount(4);
  await expect(page.locator(".keeper-tier.current")).toContainText("Tier I");
  await expect(page.locator(".keeper-choice.chosen")).toContainText("Build tier II");
  // Menus 4's gate: with no lumber the price is icons, the short ones in ember, a lock and no sentence; F does nothing but say no.
  const confirm = page.locator(".keeper-choice.chosen");
  await expect(confirm.locator(".lock-icon")).toHaveCount(1);
  await expect(confirm.locator('.cost-part.short[data-res="lumber"] .res-icon')).toHaveCount(1);
  await expect(confirm.locator(".why")).toHaveCount(0);
  await expect(page.locator('.keeper-tier.next .cost-part.short[data-res="lumber"]')).toHaveCount(1);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.refusals = 0;
    const was = g.sfx.refuse.bind(g.sfx);
    g.sfx.refuse = () => { g.refusals++; was(); };
  });
  await page.keyboard.press("KeyF");
  await expect.poll(() => page.evaluate(() => (window as unknown as { game: any }).game.refusals)).toBe(1);
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.rite)).toBeFalsy();
  await expect(page.locator(".keeper-path")).toBeVisible();
  await expect(page.locator(".keeper-tier.current")).toContainText("Tier I");
  await page.keyboard.press("Escape");
  await expect(page.locator(".keeper-path")).toBeHidden();
  await expect(page.locator(".keeper-card")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".keeper-card")).toBeHidden();
  await outOfShrine(page);

  // Small floors from one seed (the dev server takes the panel's edits), so the walk is short. This seed's
  // way to the rest room passes no fight room, so the exit lock (Session 71) is off for the walk.
  await tune(page, { "dungeon.pieces": 10, "dungeon.seed": 4242, "dungeon.clearsBeforeExit": 0 });
  try {
    // Into the ring and hold still: two seconds later the party is handed onto a generated floor.
    await intoRing(page);
    await expect.poll(async () => (await seen(page)).kind, { timeout: 10_000 }).toBe("floor");
    const run = await seen(page);
    expect(run.code).not.toBe(home);
    await expect(page.locator(".minimap")).toBeVisible();

    // Along the doorways to the rest room; a room that shuts on the way is cleared by the cheats.
    await steer(page, "exit");
    await expect.poll(async () => page.evaluate(() => (window as unknown as { game: any }).game.session.portals.map((p: any) => p.to).join(",")), { timeout: 5_000 }).toBe("deeper,village");
    await steer(page, "home");
    await expect.poll(async () => (await seen(page)).kind, { timeout: 10_000 }).toBe("village");
    const back = await seen(page);
    expect(back.code).toBe(home);
    expect(back.stats.snaps).toBe(0);
    expect(errors).toEqual([]);
  } finally {
    await tune(page, { "dungeon.pieces": 0, "dungeon.seed": 0, "dungeon.clearsBeforeExit": 1 });
  }
});

test("solo with the network off (Solo first 2): the village, the ring onto a floor, the rest room's ring home, and Esc stops the world", async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  await open(page, "play", errors);
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.session.local)).toBe(true);
  const home = (await seen(page)).code;
  // Everything the page needs is loaded; from here no server and no network.
  await context.setOffline(true);
  try {
    await tune(page, { "dungeon.pieces": 10, "dungeon.seed": 4242, "dungeon.clearsBeforeExit": 0 });
    // Round the ring to the shrine's door first, as every other walk into it starts (straight from the
    // spawn the hero hung on the ring's far side within 25 s in 2 runs of 8).
    await walkTo(page, 3.2, 2, 1.2);
    await walkTo(page, 3.4, -13.6, 0.6);
    await walkTo(page, 0, -13.6, 0.5);
    await intoRing(page);
    await expect.poll(async () => (await seen(page)).kind, { timeout: 10_000 }).toBe("floor");
    expect((await seen(page)).code).not.toBe(home);

    // Esc's pause stops the world: no snapshots and no fight time while the card is up.
    const time = () => page.evaluate(() => (window as unknown as { game: any }).game.session.view().curr.time as number);
    await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.paused = true;
      g.updateOverlay();
    });
    await page.waitForTimeout(300);
    const t0 = await time();
    const n0 = (await seen(page)).snaps;
    await page.waitForTimeout(1000);
    expect((await seen(page)).snaps - n0).toBeLessThanOrEqual(1);
    expect(await time()).toBe(t0);
    await page.evaluate(() => (window as unknown as { game: any }).game.resume());
    await expect.poll(time).toBeGreaterThan(t0);

    await steer(page, "exit");
    await expect.poll(async () => page.evaluate(() => (window as unknown as { game: any }).game.session.portals.map((p: any) => p.to).join(",")), { timeout: 5_000 }).toBe("deeper,village");
    await steer(page, "home");
    await expect.poll(async () => (await seen(page)).kind, { timeout: 10_000 }).toBe("village");
    const back = await seen(page);
    expect(back.code).toBe(home);
    expect(back.stats.snaps).toBe(0);
    // The village the run came home to is still this browser's own save.
    expect(await page.evaluate(() => !!localStorage.getItem("hearthgate.village.v1"))).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

test("the ring's words fade when the camera comes up to them, as it does at the shrine door", async ({ page }) => {
  const errors: string[] = [];
  await open(page, "play", errors);
  const words = () => page.evaluate(() => (window as unknown as { game: any }).game.portals[0].label.material.opacity as number);
  // From the square, the camera well back from the ring: the words read in full.
  await walkTo(page, 3.2, 2, 1.2);
  await page.waitForTimeout(300);
  expect(await words()).toBeGreaterThan(0.95);
  // At the shrine door, facing it: the camera behind the hero stands in the ring, under the words.
  await walkTo(page, 3.4, -13.6, 0.6);
  await walkTo(page, 0, -13.6, 0.5);
  await page.evaluate(() => { (window as unknown as { game: any }).game.cam.yaw = 0; });
  await expect.poll(words, { timeout: 5_000 }).toBeLessThan(0.3);
  expect(errors).toEqual([]);
});

test("a building raised: Confirm plays the ceremony at the shrine, and a key cuts the next one short", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  await open(page, "play", errors);
  // Free building (the dev server takes the panel's edits), so a new village can raise its shrine twice.
  await tune(page, { "village.upgradeLumber": 0, "village.upgradeStone": 0, "village.upgradeCoin": 0 });
  try {
    const rite = () => page.evaluate(() => (window as unknown as { game: any }).game.rite as string | null);
    await intoShrine(page);
    await page.keyboard.press("KeyF");
    await expect(page.locator(".keeper-card")).toBeVisible();
    await page.keyboard.press("KeyS");
    await page.keyboard.press("KeyF");
    await expect(page.locator(".keeper-choice.chosen")).toContainText("Build tier II");
    await expect(page.locator(".keeper-choice.chosen.blocked")).toHaveCount(0, { timeout: 5_000 });
    await page.keyboard.press("KeyF");
    // The ceremony: the card stands aside and the camera leaves the shrine's inside for its front.
    await expect.poll(rite, { timeout: 5_000 }).toBe("shrine");
    await expect(page.locator(".keeper-card")).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => {
        const g = (window as unknown as { game: any }).game;
        const c = g.cam.camera.position;
        const b = g.world.level.village.buildings.find((x: any) => x.id === "shrine");
        return c.x < b.minX - 1 || c.x > b.maxX + 1 || c.z < b.minZ - 1 || c.z > b.maxZ + 1 ? "outside" : "elsewhere";
      }))
      .toBe("outside");
    // Over by itself after its seconds: the card back, tier II here.
    await expect.poll(rite, { timeout: 8_000 }).toBe(null);
    await expect(page.locator(".keeper-card")).toBeVisible();
    await expect(page.locator(".keeper-tier.current")).toContainText("Tier II");

    // Tier III, and Esc cuts the ceremony short: the building at its new tier at once, the card still up.
    await expect(page.locator(".keeper-choice.chosen")).toContainText("Build tier III");
    await page.keyboard.press("KeyF");
    await expect.poll(rite, { timeout: 5_000 }).toBe("shrine");
    await page.keyboard.press("Escape");
    await expect.poll(rite, { timeout: 2_000 }).toBe(null);
    await expect(page.locator(".keeper-card")).toBeVisible();
    await expect(page.locator(".keeper-tier.current")).toContainText("Tier III");
    expect(errors).toEqual([]);
  } finally {
    await tune(page, { "village.upgradeLumber": 40, "village.upgradeStone": 30, "village.upgradeCoin": 80 });
  }
});

test("the dungeon editor: a dungeon of two floors laid out by keys alone, saved and played", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/editor.html");
  await page.evaluate(() => localStorage.removeItem("hearthgate.editor.draft"));
  await page.reload();
  const status = page.locator(".editor-status");
  // A new draft is an entrance alone, the cursor on the cell north of it, a hall chosen.
  await expect(status).toContainText("rest room");
  await page.keyboard.press("Space");
  // Three steps back through the palette is the rest room; its one doorway is in the middle of its south side.
  for (const key of ["KeyQ", "KeyQ", "KeyQ", "ArrowLeft", "ArrowUp", "ArrowUp", "ArrowUp", "Space"]) await page.keyboard.press(key);
  await expect(status).toContainText("Ready to play: 1 floor, 3 pieces");
  // A second floor (N): an entrance alone, the Warden's hall north of it ends the run.
  await page.keyboard.press("KeyN");
  await expect(page.locator(".editor-tab")).toHaveCount(2);
  await expect(status).toContainText("Floor 2 of 2");
  for (const key of ["KeyE", "ArrowLeft", "ArrowLeft", "ArrowUp", "ArrowUp", "ArrowUp", "ArrowUp", "Space"]) await page.keyboard.press(key);
  await expect(status).toContainText("Ready to play: 2 floors, 5 pieces");
  // [ goes back to the first floor and ] forward again.
  await page.keyboard.press("BracketLeft");
  await expect(status).toContainText("Floor 1 of 2");
  await page.keyboard.press("BracketRight");
  await page.locator(".editor-name").fill("Keys Only");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+KeyS");
  await expect(page.locator(".editor-saved")).toContainText("Keys Only");
  await page.keyboard.press("KeyP");
  await page.waitForURL(/hand=Keys%20Only/);
  await expect.poll(async () => (await seen(page)).kind, { timeout: 20_000 }).toBe("floor");
  // Play starts on the floor being edited: the second, the Warden's.
  const spec = await page.evaluate(() => (window as unknown as { game: any }).game.session.world.level.dungeon.def.spec);
  expect(spec.hand.name).toBe("Keys Only");
  expect([spec.floor, spec.floors]).toEqual([2, 2]);
  expect(spec.hand.pieces).toHaveLength(2);
  expect(errors).toEqual([]);
});

test("Keeper Wren's menu turns the village's ring to the first story dungeon, a hand-built one", async ({ page }) => {
  // The settled walk into the ring (Session 281) takes longer on a 5 fps page; the village case's budget.
  test.setTimeout(120_000);
  const errors: string[] = [];
  await open(page, "play", errors);
  await intoShrine(page);
  // Her card says where it opens; its first button, chosen as it opens, is her menu, on the first story dungeon (P7), which ships hand-built.
  await page.keyboard.press("KeyF");
  await expect(page.locator(".keeper-choice.chosen")).toContainText("a new dungeon");
  await page.keyboard.press("KeyF");
  await expect(page.locator(".portal-menu")).toBeVisible();
  await expect(page.locator(".portal-detail h3")).toContainText("The Old Cellar");
  await page.keyboard.press("KeyF");
  await expect(page.locator(".portal-menu")).toBeHidden();
  await expect(page.locator(".talk-line")).toContainText("The Old Cellar");
  await expect.poll(async () => page.evaluate(() => (window as unknown as { game: any }).game.session.portals[0]?.label), { timeout: 3_000 }).toBe("The Old Cellar, a Haunted Crypt");
  await outOfShrine(page);
  await intoRing(page);
  await expect.poll(async () => (await seen(page)).kind, { timeout: 10_000 }).toBe("floor");
  const hand = await page.evaluate(() => (window as unknown as { game: any }).game.session.world.level.dungeon.def.spec.hand?.name);
  expect(hand).toBe("The Old Cellar");
  expect(errors).toEqual([]);
});

test("the bag and the body: wear a bow from the bag by keys alone, and 1 is an ability, not a swap", async ({ page }) => {
  const errors: string[] = [];
  await page.goto("/?play");
  await page.evaluate(() => localStorage.clear());
  await open(page, "play", errors);
  const style = () => page.evaluate(() => (window as unknown as { game: any }).game.me()?.style as string);
  await expect.poll(style).toBe("sword");
  await page.keyboard.press("Tab");
  await expect(page.locator(".gear-grid")).toBeVisible();
  // Every item has its icon, the hero is drawn beside the bag, and the levels wait on the Talents tab.
  await expect(page.locator(".gear-cell.bag .gear-icon")).toHaveCount(2);
  await expect(page.locator(".gear-detail canvas.hero-preview")).toBeVisible();
  await expect(page.locator(".equip-heroes")).toHaveCount(0);
  // A new hero carries a shortbow and a staff in the bag; from the head, D goes across to its first space.
  // Held, as a player holds it: a slow headless frame can miss a tap shorter than itself.
  const detail = page.locator(".gear-detail .item-name");
  await holdUntil(page, "KeyD", async () => (await detail.count()) > 0 && (await detail.textContent()) === "Ash shortbow", 5_000);
  // J (X on a pad) wears it at once; F picks it up to put down elsewhere (Michael, 30 Oct).
  await page.keyboard.press("KeyJ");
  await expect.poll(style).toBe("bow");
  // The hero is drawn in what they wear (T5c): the server has the look, and the view holds the ash bow.
  // With no armour worn the hero is the ranger's figure, not a dressed body (look 3, `look.classFigures`).
  const drawn = () =>
    page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      return { look: (g.me()?.look ?? []).join(), dressed: !!g.hero.dressed, bow: g.hero.bow.group.visible, sword: g.hero.sword.visible };
    });
  await expect.poll(drawn).toEqual({ look: "ash-shortbow", dressed: false, bow: true, sword: false });
  await page.keyboard.press("Digit3"); // the Talents tab: 2 is the Abilities tab (the cards item)
  await expect(page.locator(".equip-heroes .equip-hero")).toHaveCount(3);
  await page.keyboard.press("Tab");
  await expect(page.locator(".gear-grid")).toBeHidden();
  // 1 is an ability now (C3): it no longer takes the sword back mid-outing.
  await page.keyboard.press("Digit1");
  await page.waitForTimeout(500);
  expect(await style()).toBe("bow");
  expect(errors).toEqual([]);
});

/** Debug-panel edits through the server (a dev build takes them). */
async function tune(page: Page, edits: Record<string, number>) {
  await page.evaluate((e) => {
    const g = (window as unknown as { game: any }).game;
    for (const [path, value] of Object.entries(e)) g.session.request({ k: "tune", edit: { path, value } });
  }, edits);
}

/**
 * Walk the hero on a generated floor: to its exit along the doorways ("exit"), or onto the open ring
 * home ("home"). Steering goes through the game's own commands (each frame's move points at the next
 * waypoint), so prediction, the server and the views all run as they do for a player.
 */
async function steer(page: Page, to: "exit" | "home") {
  await page.evaluate((dest) => {
    const g = (window as unknown as { game: any }).game;
    const w = window as unknown as { route: { x: number; z: number }[]; wp: number; orig?: (a: unknown) => any };
    const L = g.session.world.level.dungeon;
    const P = L.def.pieces;
    const me = g.session.hero().curr;
    if (dest === "home") {
      const ring = g.session.portals.find((p: any) => p.to === "village");
      w.route = [{ x: ring.x, z: ring.z }];
    } else {
      const from = L.pieces.find((p: any) => me.x >= p.bounds.minX && me.x < p.bounds.maxX && me.z >= p.bounds.minZ && me.z < p.bounds.maxZ).id;
      const prev = new Map<number, number>([[from, -1]]);
      const queue = [from];
      while (queue.length) {
        const at = queue.shift()!;
        for (const sk of P[at].sockets) if (sk.link >= 0 && !prev.has(sk.link)) prev.set(sk.link, at), queue.push(sk.link);
      }
      const chain: number[] = [];
      for (let at = L.def.exit; at !== -1; at = prev.get(at)!) chain.unshift(at);
      const D: Record<string, number[]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
      w.route = [];
      chain.forEach((id, i) => {
        const info = L.pieces[id];
        // The middle of each piece on the way, or the open spot nearest it when a pillar or a fire stands there.
        const c = { x: (info.inner.minX + info.inner.maxX) / 2, z: (info.inner.minZ + info.inner.maxZ) / 2 };
        const blocked = [...info.pillars, ...info.braziers.map((b: any) => ({ ...b, radius: 0.45 }))].some((o: any) => Math.hypot(o.x - c.x, o.z - c.z) < o.radius + 1.2);
        const mid = blocked ? [...info.spots].sort((p: any, q: any) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z))[0] : c;
        if (i > 0) w.route.push(mid);
        const next = chain[i + 1];
        if (next === undefined) return;
        const door = info.doors[P[id].sockets.findIndex((sk: any) => sk.link === next)];
        const d = D[door.side];
        w.route.push({ x: door.x - d[0] * 1.2, z: door.z - d[1] * 1.2 }, { x: door.x + d[0] * 1.8, z: door.z + d[1] * 1.8 });
      });
    }
    w.wp = 0;
    if (!w.orig) {
      w.orig = g.buildCommand.bind(g);
      g.buildCommand = (a: unknown) => {
        const c = w.orig!(a);
        const p = g.session.hero()?.curr;
        const t = w.route[w.wp];
        if (!p || !t) return c;
        const dx = t.x - p.x;
        const dz = t.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.7) {
          w.wp++;
          return c;
        }
        return { ...c, moveX: dx / dist, moveZ: dz / dist };
      };
    }
  }, to);
  const start = Date.now();
  for (;;) {
    const state = await page.evaluate(() => {
      const w = window as unknown as { route: unknown[]; wp: number; game: any };
      return { done: w.wp >= w.route.length, phase: JSON.parse(w.game.snapshot()).run.phase as string, kind: w.game.session.kind as string };
    });
    if (state.done || state.kind !== "floor") return;
    if (state.phase === "wave") await page.evaluate(() => (window as unknown as { game: any }).game.session.request({ k: "cheat", cheat: "killAll" }));
    if (Date.now() - start > 90_000) throw new Error(`never reached the ${to}`);
    await page.waitForTimeout(250);
  }
}

test("the controls (Michael, 15 Nov, A): X takes the next weapon, B opens the bag, Space jumps, and talks at a prompt", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  await page.goto("/?play");
  await page.evaluate(() => localStorage.clear());
  await open(page, "play", errors);
  const me = () => page.evaluate(() => (window as unknown as { game: any }).game.me() as { style: string; y: number; mode: string });
  await expect.poll(async () => (await me()).style).toBe("sword");
  // A new hero's bag holds a shortbow and a staff: X goes bow, then staff, then sword.
  await page.keyboard.press("KeyX");
  await expect.poll(async () => (await me()).style).toBe("bow");
  await page.keyboard.press("KeyX");
  await expect.poll(async () => (await me()).style).toBe("staff");
  // Closing the bag asks for the pointer lock, as it should on a desktop. Headless software GL runs a
  // locked page at half its frame rate (a blank page too, 23 Nov), and at 2 to 3 fps the jump and the
  // walk to Wren's door below fail on frames, not the game: the page stays unlocked, as it was before B.
  await page.evaluate(() => { HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.keyboard.press("KeyB");
  await expect(page.locator(".gear-grid")).toBeVisible();
  await page.keyboard.press("KeyB");
  await expect(page.locator(".gear-grid")).toBeHidden();
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false);
  // On the open square Space jumps.
  let top = 0;
  await expect
    .poll(async () => {
      await page.keyboard.press("Space");
      for (let i = 0; i < 6; i++) top = Math.max(top, (await me()).y);
      return top;
    }, { timeout: 10_000 })
    .toBeGreaterThan(0.2);
  // At Wren's table the hint shows F's glyph (menus 1), and Space opens her card instead of jumping.
  await intoShrine(page);
  await expect(page.locator(".talk-hint .glyph")).toHaveText("F");
  await page.keyboard.press("Space");
  await expect(page.locator(".keeper-card")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a new village is Wren's portal and three plots: the keeper waits outside and offers only the build", async ({ page }) => {
  const errors: string[] = [];
  await page.goto("/?play");
  await page.evaluate(() => localStorage.clear());
  await open(page, "play", errors);
  await expect.poll(() => page.evaluate(() => (window as unknown as { game: any }).game.session.village?.view.tiers)).toEqual({ shrine: 1, store: 0, storehouse: 0, tavern: 0 });
  const plot = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const aldous = g.world.level.village.villagers.find((n: any) => n.building === "store");
    const at = g.room.keeperSpot(aldous);
    return { inside: [aldous.x, aldous.z], at: [at.x, at.z], choices: g.keeperChoices(aldous).map((c: any) => c.id), line: g.keeperLine(aldous) };
  });
  // Out on the square by the store's door (x 11), not at the counter inside (x 80).
  expect(Math.abs(plot.at[0])).toBeLessThan(15);
  expect(Math.abs(plot.inside[0])).toBeGreaterThan(50);
  expect(plot.choices).toEqual(["path", "leave"]);
  expect(plot.line).toMatch(/will stand/);
  expect(errors).toEqual([]);
});
