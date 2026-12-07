import { expect, test } from "@playwright/test";

/**
 * Menus with an Xbox pad (Michael, 30 Oct): B closes the hero screen without the hero dodging,
 * RB resets the champion board only on a second press inside the window, and A picks a bag item up and
 * puts it down elsewhere.
 */
test("B closes the hero screen without a dodge, and RB resets a board only on a second press, and A moves bag items", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A stand-in pad: B (button 1) is down while window.__padB is true.
  await page.addInitScript(() => {
    const w = window as unknown as { __padB: boolean };
    w.__padB = false;
    const buttons = () => Array.from({ length: 17 }, (_, i) => ({ pressed: i === 1 && w.__padB, touched: false, value: i === 1 && w.__padB ? 1 : 0 }));
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [{ id: "stand-in", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: buttons(), timestamp: 0 }],
    });
  });
  await page.goto("/?play");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?play");
  await expect.poll(() => page.evaluate(() => (window as unknown as { game: any }).game.session.playing), { timeout: 20_000 }).toBe(true);

  // RB on the champion board (the talent board is gone), driven straight through the screen's handler
  // so no frame is missed; as if at the shrine, where points are taken back.
  const resets = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    let n = 0;
    const reset = g.profile.resetChampion.bind(g.profile);
    g.profile.resetChampion = () => {
      n++;
      return reset();
    };
    g.equip.atShrine = () => true;
    g.equip.setVisible(true);
    g.equip.setTab("champion");
    const press = (a: string) => g.equip.handle({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set([a]), pressed: new Set([a]) }, 0.016);
    const idle = (dt: number) => g.equip.handle({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set(), pressed: new Set() }, dt);
    const counts: number[] = [];
    press("ability2");
    counts.push(n); // armed, not reset
    const armed = !!document.querySelector(".talent-armed");
    press("ability2");
    counts.push(n); // reset
    press("ability2");
    idle(3);
    press("ability2");
    counts.push(n); // the window ran out: armed again, not reset
    idle(0.016);
    g.equip.handle({ move: { x: 1, y: 0 }, look: { x: 0, y: 0 }, held: new Set(), pressed: new Set() }, 0.016);
    press("ability2");
    counts.push(n); // moving disarmed it
    return { counts, armed };
  });
  expect(resets).toEqual({ counts: [0, 1, 1, 1], armed: true });

  // A picks a bag item up and puts it down: in another bag space, on the slot it fits, never on another;
  // B puts a held item back. Driven straight through the screen's handler, as above.
  const moves = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.equip.setVisible(true);
    g.equip.setTab("gear");
    const bag = () => g.profile.data.bag.map((i: { id: string } | null) => i?.id ?? null);
    const cellOf = (area: string, key: string | number) => g.equip.grid.findIndex((c: any) => c.area === area && (area === "bag" ? c.space === key : c.slot === key));
    const press = (a: string) => g.equip.handle({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set([a]), pressed: new Set([a]) }, 0.016);
    const at = (i: number) => (g.equip.cursor = i);
    const bowSpace = bag().indexOf("ash-shortbow");
    const out: Record<string, unknown> = {};
    // Bow from its space to the last bag space.
    at(cellOf("bag", bowSpace));
    press("interact");
    out.held = !!document.querySelector(".gear-cell.held");
    at(cellOf("bag", 27));
    press("interact");
    out.moved = bag()[27] === "ash-shortbow" && bag()[bowSpace] === null;
    // Onto the head: refused, still held; B puts it back.
    at(cellOf("bag", 27));
    press("interact");
    at(cellOf("worn", "head"));
    press("interact");
    out.refused = g.equip.holding !== null && !!document.querySelector(".gear-detail .gear-warn");
    out.backKeepsOpen = g.equip.back() === false && g.equip.holding === null && bag()[27] === "ash-shortbow";
    // Onto the weapon slot: worn, and the sword takes its bag space.
    at(cellOf("bag", 27));
    press("interact");
    at(cellOf("worn", "weapon"));
    press("interact");
    out.worn = g.profile.data.worn.weapon?.id === "ash-shortbow" && bag()[27] !== null && bag()[27] !== "ash-shortbow";
    g.equip.setVisible(false);
    return out;
  });
  expect(moves).toEqual({ held: true, moved: true, refused: true, backKeepsOpen: true, worn: true });

  // B with the hero screen up closes it, and the hero does not dodge on that press.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.equip.setTab("gear");
    g.equip.setVisible(true);
    const w = window as unknown as { __modes: string[] };
    w.__modes = [];
    const start = performance.now();
    const tick = () => {
      const me = g.me();
      if (me) w.__modes.push(me.mode);
      if (performance.now() - start < 1500) requestAnimationFrame(tick);
      else (window as unknown as { __done: boolean }).__done = true;
    };
    requestAnimationFrame(tick);
    (window as unknown as { __padB: boolean }).__padB = true;
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { game: any }).game.equip.visible), { timeout: 5_000 }).toBe(false);
  await page.evaluate(() => ((window as unknown as { __padB: boolean }).__padB = false));
  await expect.poll(() => page.evaluate(() => (window as unknown as { __done?: boolean }).__done), { timeout: 15_000 }).toBe(true);
  const modes = await page.evaluate(() => (window as unknown as { __modes: string[] }).__modes);
  expect(modes).not.toContain("dodge");
  expect(errors).toEqual([]);
});

test("Michael's pad layout: Start pauses and resumes, d-pad right opens the village map, RT is the attack", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A stand-in pad: the buttons in window.__pad are down.
  await page.addInitScript(() => {
    const w = window as unknown as { __pad: number[] };
    w.__pad = [];
    const buttons = () => Array.from({ length: 17 }, (_, i) => ({ pressed: w.__pad.includes(i), touched: false, value: w.__pad.includes(i) ? 1 : 0 }));
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [{ id: "stand-in", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: buttons(), timestamp: 0 }],
    });
  });
  await page.goto("/?play");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?play");
  await expect.poll(() => page.evaluate(() => (window as unknown as { game: any }).game.session.playing), { timeout: 20_000 }).toBe(true);
  /** Hold a pad button until `done`, then let go and wait for the release to be seen. */
  const tap = async (button: number, done: () => Promise<boolean>) => {
    await page.evaluate((b) => ((window as unknown as { __pad: number[] }).__pad = [b]), button);
    await expect.poll(done, { timeout: 5_000 }).toBe(true);
    await page.evaluate(() => ((window as unknown as { __pad: number[] }).__pad = []));
    await page.waitForTimeout(300);
  };
  const paused = () => page.evaluate(() => (window as unknown as { game: any }).game.paused as boolean);
  await tap(9, paused);
  await tap(9, async () => !(await paused()));
  const mapUp = () => page.evaluate(() => (window as unknown as { game: any }).game.villageMap.visible as boolean);
  await tap(15, mapUp);
  await tap(1, async () => !(await mapUp()));
  // RT swings: the hero's attack starts.
  const swinging = () => page.evaluate(() => (window as unknown as { game: any }).game.me()?.mode === "attack");
  await tap(7, swinging);
  expect(errors).toEqual([]);
});

test("the hero screen on a pad: the d-pad moves the cursor, LB and RB change tab, X drops, Y twice resets (Michael, 2 Nov)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?play");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?play");
  await expect.poll(() => page.evaluate(() => (window as unknown as { game: any }).game.session.playing), { timeout: 20_000 }).toBe(true);
  const out = await page.evaluate(async () => {
    // The pad's buttons as GamepadSource reads them: every action bound to the button, held and pressed.
    const { gamepadBindings } = await import("/src/input/bindings.ts");
    const actionsOf = (button: number) => Object.entries(gamepadBindings as Record<string, number[]>).filter(([, b]) => b.includes(button)).map(([a]) => a);
    const g = (window as unknown as { game: any }).game;
    let resets = 0;
    const reset = g.profile.resetChampion.bind(g.profile);
    g.profile.resetChampion = () => {
      resets++;
      return reset();
    };
    g.equip.atShrine = () => true;
    const press = (button: number) => {
      const a = actionsOf(button);
      g.equip.handle({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set(a), pressed: new Set(a) }, 0.016);
      g.equip.handle({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set(), pressed: new Set() }, 0.5);
    };
    const bag = () => JSON.stringify(g.profile.data.bag);
    g.equip.setVisible(true);
    g.equip.setTab("gear");
    const first = g.equip.grid.findIndex((c: any) => c.area === "bag" && c.space === 0);
    g.equip.cursor = first;
    const r: Record<string, unknown> = {};
    const bag0 = bag();
    press(15); // d-pad right
    r.right = g.equip.cursor !== first && g.equip.tab === "gear";
    const atRight = g.equip.cursor;
    press(13); // d-pad down
    r.down = g.equip.cursor !== atRight;
    press(14); // d-pad left
    press(12); // d-pad up
    r.back = g.equip.cursor === first && g.equip.tab === "gear";
    press(4); // LB: round to the last tab, dropping nothing
    r.lb = g.equip.tab === "champion" && bag() === bag0;
    press(5); // RB: round to the bag, then the Abilities tab, then the talents
    press(5);
    press(5);
    r.rb = g.equip.tab === "talents" && resets === 0;
    press(5);
    r.noReset = g.equip.tab === "champion" && resets === 0;
    press(3); // Y arms
    r.armed = resets === 0 && !!document.querySelector(".talent-armed");
    g.equip.handle({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set(actionsOf(3)), pressed: new Set(actionsOf(3)) }, 0.016);
    r.reset = resets === 1;
    // X drops the bag item under the cursor.
    g.equip.setTab("gear");
    g.equip.cursor = first;
    press(2);
    r.drop = bag() !== bag0;
    g.equip.setVisible(false);
    return r;
  });
  expect(out).toEqual({ right: true, down: true, back: true, lb: true, rb: true, noReset: true, armed: true, reset: true, drop: true });
  expect(errors).toEqual([]);
});
