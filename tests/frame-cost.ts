// Frame cost of the look (the backlog's "regular graphics cost too much frame rate"): opens a
// generated Crypt floor in the machine's own Chrome on its real GPU, with vsync and the frame
// cap off so a frame's length is its cost, fills the room (three henchmen and a summoned crowd,
// god mode on), then times frames under each look: retro, regular, and regular with one cost
// taken away at a time (pixel ratio, torches, the moon's shadow, bloom).
//
// Needs `npm run dev` running (the cheats are dev-only). Headless Chromium draws in software GL
// and says nothing about a GPU (Session 200), so this is headed and meant for a desktop.
//
//   npx tsx tests/frame-cost.ts [--dpr 1|2] [--enemies 20] [--seconds 4] [--out file.json]
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const dpr = Number(arg("dpr", "1"));
const enemies = Number(arg("enemies", "20"));
const seconds = Number(arg("seconds", "4"));
const out = arg("out", "");
const base = arg("client", "http://localhost:5173");
const shared = resolve("shared/src").replace(/\\/g, "/");

type Look = {
  name: string;
  retro: boolean;
  pixelSize: number;
  maxPixelRatio?: number;
  torches?: boolean;
  shadow?: boolean;
  bloom?: boolean;
  /** false: the enemies' figures cast no shadow. */
  enemyShadows?: boolean;
  /** false: the enemies are built apart, as before Sessions 285 and 286 (look.mergeFigures). */
  merge?: boolean;
  /** false: the enemies are not drawn at all (what the crowd costs). */
  enemies?: boolean;
};
const LOOKS: Look[] = [
  { name: "retro (pixel 3)", retro: true, pixelSize: 3 },
  { name: "regular", retro: false, pixelSize: 1 },
  { name: "regular, pixel ratio 1", retro: false, pixelSize: 1, maxPixelRatio: 1 },
  { name: "regular, no torches", retro: false, pixelSize: 1, torches: false },
  { name: "regular, no shadow", retro: false, pixelSize: 1, shadow: false },
  { name: "regular, no bloom", retro: false, pixelSize: 1, bloom: false },
  { name: "regular, figures unmerged", retro: false, pixelSize: 1, merge: false },
  { name: "regular, no enemy shadow", retro: false, pixelSize: 1, enemyShadows: false },
  { name: "regular, enemies hidden", retro: false, pixelSize: 1, enemies: false },
  { name: "regular, all four off", retro: false, pixelSize: 1, maxPixelRatio: 1, torches: false, shadow: false, bloom: false },
];

async function main(): Promise<void> {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--disable-gpu-vsync", "--disable-frame-rate-limit", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: dpr });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // tsx names the page functions' inner arrows with a helper the page does not have.
  await page.addInitScript("window.__name = (f) => f");
  await page.goto(`${base}/?floor&seed=11&pieces=24`);
  await page.waitForFunction(() => (window as any).game?.session?.playing === true, null, { timeout: 30_000 });

  const gpu = await page.evaluate(() => {
    const gl = (window as any).game.gfx.renderer.getContext() as WebGL2RenderingContext;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "unknown";
  });
  console.log(`GPU: ${gpu}; viewport 1920x1080 at device pixel ratio ${dpr}`);

  // God mode and three henchmen once; the crowd is raised fresh for each look so every look sees about the same room.
  await page.evaluate(() => {
    const s = (window as any).game.session;
    s.request({ k: "tune", edit: { path: "debug.godMode", value: true } });
    for (let i = 0; i < 3; i++) s.request({ k: "cheat", cheat: "henchman" });
    // The henchmen barely hurt the crowd, so every look is timed against the same 20 enemies, not the survivors.
    // Dev-server tuning only: a restart of `npm run dev` puts it back.
    s.request({ k: "tune", edit: { path: "combat.baseDamage", value: 1 } });
    s.request({ k: "tune", edit: { path: "hirelings.attackEveryTicks", value: 60 } });
  });

  const results: Record<string, unknown>[] = [];
  // Each look twice, the second pass in reverse, so a warming GPU or a crowd that thins shows as a gap between passes.
  const order = [...LOOKS, ...[...LOOKS].reverse()];
  for (const look of order) {
    await page.evaluate(
      async ([look, shared, enemies]) => {
        const { tuning } = await import(`/@fs/${shared}/config/tuning.ts`);
        const g = (window as any).game;
        tuning.look.retro = look.retro;
        tuning.look.crt = look.retro;
        tuning.look.pixelSize = look.pixelSize;
        tuning.look.maxPixelRatio = look.maxPixelRatio ?? 2;
        // Read as each figure is built, and the crowd below is raised fresh, so this look is the whole room built apart.
        tuning.look.mergeFigures = look.merge !== false;
        for (const l of g.room.lights ?? []) l.light.visible = look.torches !== false;
        g.gfx.moon.castShadow = look.shadow !== false;
        g.gfx.bloom.enabled = look.bloom !== false;
        const s = g.session;
        s.request({ k: "cheat", cheat: "killAll" });
        await new Promise((r) => setTimeout(r, 800));
        for (let i = 0; i < enemies; i++) s.request({ k: "cheat", cheat: i % 2 ? "spawnArcher" : "spawnBrute" });
      },
      [look, shared, enemies] as const,
    );
    // Let the crowd close in and any shader a toggle changed compile before timing.
    await page.waitForTimeout(2500);
    const r = await page.evaluate(async ([seconds, look]) => {
      const g = (window as any).game;
      // Applied once the crowd stands, since each figure is built as its enemy arrives.
      g.enemies.group.visible = look.enemies !== false;
      g.enemies.group.traverse((o: any) => {
        if (o.isMesh && look.enemyShadows === false) o.castShadow = false;
      });
      const renderer = g.gfx.renderer;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      // GPU time per frame from timer queries around the whole composer (shadow pass, scene, bloom, retro);
      // CPU time is the same call's length on the main thread, i.e. three.js walking and submitting the scene.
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
      const gaps: number[] = [];
      let calls = 0;
      let tris = 0;
      let frames = 0;
      let crowd = 0;
      await new Promise<void>((done) => {
        let last = performance.now();
        const end = last + seconds * 1000;
        const step = (t: number) => {
          gaps.push(t - last);
          last = t;
          calls += renderer.info.render.calls;
          tris += renderer.info.render.triangles;
          renderer.info.reset();
          crowd += g.session.view().curr.enemies.filter((e: any) => e.ai !== "dead").length;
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
      gaps.sort((a, b) => a - b);
      const q = (p: number) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))];
      return {
        fps: Math.round((frames / seconds) * 10) / 10,
        medianMs: Math.round(q(0.5) * 100) / 100,
        p95Ms: Math.round(q(0.95) * 100) / 100,
        gpuMs: med(gpu),
        renderCpuMs: med(cpu),
        drawCalls: Math.round(calls / frames),
        triangles: Math.round(tris / frames),
        enemies: Math.round(crowd / frames),
        buffer: `${renderer.domElement.width}x${renderer.domElement.height}`,
      };
    }, [seconds, look] as const);
    console.log(
      `${look.name.padEnd(24)} ${String(r.fps).padStart(5)} fps  frame ${String(r.medianMs).padStart(5)} ms (p95 ${String(r.p95Ms).padStart(5)})  gpu ${String(r.gpuMs).padStart(5)} ms  render cpu ${String(r.renderCpuMs).padStart(5)} ms  ${r.drawCalls} calls  ${Math.round(r.triangles / 1000)}k tris  ${r.enemies} enemies  ${r.buffer}`,
    );
    results.push({ look: look.name, ...r });
  }
  if (errors.length) console.log("page errors:", errors.slice(0, 5));
  if (out) writeFileSync(out, JSON.stringify({ gpu, dpr, enemies, seconds, results }, null, 2));
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
