// What the look note's changes (`docs/look.md`) would cost a frame, tried cheaply in the page before anything is built:
// the frame-cost room (seed 11, 20 enemies, three henchmen, god mode) timed as `tests/frame-cost.ts` times it, with
// more of what the concept art asks for added by hand: more point lights, a room's worth of candles built apart and
// merged, and more figures standing about (clones of the party's own, as villagers would be). Then the built village
// with its party, bare and with a crowd of twelve.
//
// Needs `npm run dev` running, and leaves its tuning changed (god mode, weak blows): restart it after. Headed, in the machine's own Chrome, vsync and the frame cap off, as frame-cost.
//
//   npx tsx tests/look-cost.ts [--seconds 4] [--client http://localhost:5173] [--server ws://localhost:2567] [--out file.json]
import { chromium, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const seconds = Number(arg("seconds", "4"));
const base = arg("client", "http://localhost:5173");
const server = arg("server", "");
const out = arg("out", "");
const shared = resolve("shared/src").replace(/\\/g, "/");
const withServer = (q: string) => (server ? `${q}&server=${encodeURIComponent(server)}` : q);

type Extra = { name: string; retro?: boolean; lights?: number; candles?: number; merged?: boolean; figures?: number };

/** Sets the look and adds the extras (removing the last test's first). Runs in the page. */
async function setUp(page: Page, x: Extra): Promise<void> {
  await page.evaluate(
    async ([x, shared]) => {
      const { tuning } = await import(`/@fs/${shared}/config/tuning.ts`);
      // The game's own copy of three, so the added objects are its kind (Vite serves one pre-bundled file).
      const url = performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .find((n) => /\.vite\/deps\/three\.js/.test(n));
      const THREE = await import(/* @vite-ignore */ url!);
      const { mergeGeometries } = await import(/* @vite-ignore */ url!.replace("three.js", "three_examples_jsm_utils_BufferGeometryUtils__js.js")).catch(() => ({ mergeGeometries: null }));
      const g = (window as any).game;
      tuning.look.retro = !!x.retro;
      tuning.look.crt = !!x.retro;
      tuning.look.pixelSize = x.retro ? 3 : 1;
      const scene = g.gfx.scene;
      for (const o of g.__extras ?? []) scene.remove(o);
      g.__extras = [];
      const add = (o: any) => {
        scene.add(o);
        g.__extras.push(o);
      };
      const m = g.me();
      // Point lights beyond the floor's own ten that follow the hero, warm, round the hero at hand height.
      for (let i = 0; i < (x.lights ?? 0); i++) {
        const l = new THREE.PointLight(0xffa040, 6, 9, 2);
        const a = (i / (x.lights ?? 1)) * Math.PI * 2;
        l.position.set(m.x + Math.cos(a) * 6, 1.6, m.z + Math.sin(a) * 6);
        add(l);
      }
      // Candles on the room's ledges: a stick and an emissive flame each, in a ring of rings round the hero.
      const n = x.candles ?? 0;
      if (n) {
        const wax = new THREE.CylinderGeometry(0.04, 0.05, 0.25, 6);
        const flame = new THREE.ConeGeometry(0.035, 0.09, 5);
        flame.translate(0, 0.17, 0);
        const waxMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.8 });
        const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc060 });
        const spots: [number, number, number][] = [];
        for (let i = 0; i < n; i++) {
          const ring = 4 + (i % 8) * 1.5;
          const a = i * 2.399;
          spots.push([m.x + Math.cos(a) * ring, 0.9 + (i % 3) * 0.6, m.z + Math.sin(a) * ring]);
        }
        if (x.merged && mergeGeometries) {
          const ws: any[] = [];
          const fs: any[] = [];
          for (const [px, py, pz] of spots) {
            ws.push(wax.clone().translate(px, py, pz));
            fs.push(flame.clone().translate(px, py, pz));
          }
          add(new THREE.Mesh(mergeGeometries(ws), waxMat));
          add(new THREE.Mesh(mergeGeometries(fs), flameMat));
        } else {
          for (const [px, py, pz] of spots) {
            const w = new THREE.Mesh(wax, waxMat);
            w.position.set(px, py, pz);
            const f = new THREE.Mesh(flame, flameMat);
            f.position.set(px, py, pz);
            add(w);
            add(f);
          }
        }
      }
      // More figures: the party's own drawn figures cloned, as villagers or a fuller party would be.
      const k = x.figures ?? 0;
      if (k) {
        const party: any[] = [...g.remoteHeroes.values()].map((r: any) => r.view.root);
        for (let i = 0; i < k && party.length; i++) {
          const c = party[i % party.length].clone(true);
          c.position.x += 3 + (i % 4) * 1.5;
          c.position.z += 2 + Math.floor(i / 4) * 1.5;
          add(c);
        }
      }
    },
    [x, shared] as const,
  );
  await page.waitForTimeout(2000);
}

/** Frames a second and the renderer's numbers over `seconds`, as frame-cost measures them. */
async function time(page: Page): Promise<Record<string, number | null>> {
  return page.evaluate(async (seconds) => {
    const g = (window as any).game;
    const renderer = g.gfx.renderer;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
    const pending: WebGLQuery[] = [];
    const gpu: number[] = [];
    const cpu: number[] = [];
    const real = g.gfx.render.bind(g.gfx);
    g.gfx.render = () => {
      const q = timer ? gl.createQuery() : null;
      if (q && timer) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
      const t0 = performance.now();
      real();
      cpu.push(performance.now() - t0);
      if (q && timer) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        pending.push(q);
      }
      while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const done = pending.shift()!;
        if (!gl.getParameter(timer!.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(done, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(done);
      }
    };
    renderer.info.autoReset = false;
    renderer.info.reset();
    let calls = 0;
    let frames = 0;
    await new Promise<void>((done) => {
      const end = performance.now() + seconds * 1000;
      const step = (t: number) => {
        calls += renderer.info.render.calls;
        renderer.info.reset();
        frames++;
        if (t < end) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
    g.gfx.render = real;
    renderer.info.autoReset = true;
    const med = (xs: number[]) => {
      const s = [...xs].sort((a, b) => a - b);
      return s.length ? Math.round(s[Math.floor(s.length / 2)] * 100) / 100 : null;
    };
    const enemies = g.session.view().curr.enemies.filter((e: any) => e.ai !== "dead").length;
    return { fps: Math.round((frames / seconds) * 10) / 10, gpuMs: med(gpu), renderCpuMs: med(cpu), drawCalls: Math.round(calls / frames), enemies };
  }, seconds);
}

async function run(page: Page, place: string, extras: Extra[], results: Record<string, unknown>[]): Promise<void> {
  // Each twice, the second pass reversed, as frame-cost does: a warming GPU shows as a gap between passes.
  for (const x of [...extras, ...[...extras].reverse()]) {
    await setUp(page, x);
    const r = await time(page);
    console.log(`${place.padEnd(8)} ${x.name.padEnd(34)} ${String(r.fps).padStart(6)} fps  gpu ${String(r.gpuMs).padStart(5)} ms  cpu ${String(r.renderCpuMs).padStart(5)} ms  ${r.drawCalls} calls  ${r.enemies} enemies`);
    results.push({ place, ...x, ...r });
  }
}

async function main(): Promise<void> {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--disable-gpu-vsync", "--disable-frame-rate-limit", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.addInitScript("window.__name = (f) => f");
  page.on("pageerror", (e) => console.log("page error:", e.message));
  const results: Record<string, unknown>[] = [];

  await page.goto(`${base}/${withServer("?floor&seed=11&pieces=24")}`);
  await page.waitForFunction(() => (window as any).game?.session?.playing === true, null, { timeout: 45_000 });
  await page.evaluate(() => {
    const s = (window as any).game.session;
    s.request({ k: "tune", edit: { path: "debug.godMode", value: true } });
    for (let i = 0; i < 3; i++) s.request({ k: "cheat", cheat: "henchman" });
    s.request({ k: "tune", edit: { path: "combat.baseDamage", value: 1 } });
    s.request({ k: "tune", edit: { path: "hirelings.attackEveryTicks", value: 60 } });
    for (let i = 0; i < 20; i++) s.request({ k: "cheat", cheat: i % 2 ? "spawnArcher" : "spawnBrute" });
  });
  await page.waitForTimeout(3000);
  await run(
    page,
    "floor",
    [
      { name: "regular" },
      { name: "retro (the default)", retro: true },
      { name: "regular, +6 point lights", lights: 6 },
      { name: "regular, 300 candles apart", candles: 300 },
      { name: "regular, 300 candles merged", candles: 300, merged: true },
      { name: "regular, +8 figures", figures: 8 },
    ],
    results,
  );

  // The built village with its party (the save says so; the village refuses cheats).
  await page.evaluate(async (shared) => {
    const { tuning } = await import(`/@fs/${shared}/config/tuning.ts`);
    const g = (window as any).game;
    const v = g.profile.village;
    for (const b of Object.keys(v.tiers)) v.tiers[b] = tuning.village.maxTier;
    v.hired = ["sword", "bow", "staff"];
    g.profile.save();
  }, shared);
  await page.goto(`${base}/${withServer("?play")}`);
  await page.waitForFunction(() => (window as any).game?.session?.playing === true, null, { timeout: 45_000 });
  await page.waitForTimeout(3000);
  await run(
    page,
    "village",
    [
      { name: "regular" },
      { name: "retro (the default)", retro: true },
      { name: "regular, +12 figures", figures: 12 },
      { name: "regular, +6 point lights", lights: 6 },
    ],
    results,
  );

  if (out) writeFileSync(out, JSON.stringify(results, null, 2));
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
