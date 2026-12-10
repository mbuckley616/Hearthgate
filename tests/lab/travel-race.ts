// Travel race (critic, 10 Dec): Alpha (owner, slow link through the lab proxy) uses the gate-warden to travel Mossford -> Hearthwick with Bravo (direct) along; reports who owns the new room. Env: AQ (Alpha query, default jump=mossford), OW (one-way ms, 150), TRIALS (3), PRE (give Bravo a hero first). Run: npx tsx tests/lab/travel-race.ts
import { spawn } from "node:child_process";
import { chromium, type Page } from "@playwright/test";
import { startProxy } from "./proxy";
const SP = 2667, VP = 5199, PP = 2690;
const ONE_WAY = Number(process.env.OW ?? 150), TRIALS = Number(process.env.TRIALS ?? 3);
const root = new URL("../../", import.meta.url).pathname;
const tsx = `${root}node_modules/tsx/dist/cli.mjs`;
const srv = spawn(process.execPath, [tsx, "src/index.ts"], { cwd: `${root}server`, env: { ...process.env, PORT: String(SP) }, stdio: ["ignore", "pipe", "pipe"] });
const logs: string[] = []; srv.stdout!.on("data", d => logs.push(String(d))); srv.stderr!.on("data", d => logs.push(String(d)));
const vite = spawn(process.execPath, [`${root}node_modules/vite/bin/vite.js`, "--port", String(VP), "--strictPort", "--host", "127.0.0.1"], { cwd: `${root}client`, stdio: "ignore" });
const waitFor = async (u: string) => { for (let i = 0; i < 120; i++) { try { if ((await fetch(u)).ok) return; } catch {} await new Promise(r => setTimeout(r, 500)); } throw new Error("no " + u); };
await waitFor(`http://127.0.0.1:${SP}/health`); await waitFor(`http://127.0.0.1:${VP}/`);
const proxy = await startProxy(PP, SP, { oneWayMs: ONE_WAY, jitterMs: 0, loss: 0 });
const ba = await chromium.launch(), bb = await chromium.launch();
const vp = { viewport: { width: 640, height: 400 } };
const errs: string[] = [];
const st = (p: Page) => p.evaluate(() => { const s = (window as any).game.session; return { kind: s.kind, code: s.code, playing: s.playing, yours: s.village?.yours, town: s.village?.view?.town ?? "hearthwick", lumber: s.village?.view?.lumber, host: s.village?.host, n: s.view?.().curr?.players?.length }; });
const pa = await (await ba.newContext(vp)).newPage(); const pb = await (await bb.newContext(vp)).newPage();
pa.on("pageerror", e => errs.push("A " + e.message)); pb.on("pageerror", e => errs.push("B " + e.message)); 
let bad = 0;
for (let t = 0; t < TRIALS; t++) {
  await pa.goto(`http://127.0.0.1:${VP}/?${process.env.AQ ?? "jump=mossford"}&server=ws://127.0.0.1:${PP}&name=Alpha`);
  await pa.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30000 });
  const a0 = await st(pa);
  if (process.env.PRE && t === 0) { await pb.goto(`http://127.0.0.1:${VP}/`); for (let i = 0; i < 10; i++) { if (await pb.evaluate(() => !!(window as any).game?.session?.playing)) break; await pb.keyboard.press("Enter"); await pb.waitForTimeout(800); } await pb.waitForTimeout(2000); console.log("  B pre-made hero", await pb.evaluate(() => (window as any).game?.session?.playing)); }
  await pb.goto(`http://127.0.0.1:${VP}/?join=${a0.code}&server=ws://127.0.0.1:${SP}&name=Bravo`);
  for (let i = 0; i < 20; i++) {
    if (await pb.evaluate(() => !!(window as any).game?.session?.playing && (window as any).game.session.code)) break;
    console.log("  B pre", i, JSON.stringify(await pb.evaluate(() => ({ c: (window as any).game?.session?.code, p: (window as any).game?.session?.playing, txt: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) }))));
    await pb.keyboard.press("Enter"); await pb.waitForTimeout(800);
  }
  try { await pb.waitForFunction((c) => (window as any).game?.session?.code === c && (window as any).game.session.playing, a0.code, { timeout: 30000 }); }
  catch (e) { await pb.screenshot({ path: `${root}tests/tmp/race-bravo-stuck.png` }); console.log("B stuck:", a0.code, await pb.evaluate(() => ({ t: document.body.innerText.slice(0, 500), c: (window as any).game?.session?.code, p: (window as any).game?.session?.playing }))); console.log(logs.join("").slice(-3000)); throw e; }
  for (let i = 0; i < 12; i++) { console.log("  B t+" + i * 0.5, JSON.stringify(await pb.evaluate(() => { const s = (window as any).game?.session; return { c: s?.code, p: s?.playing, k: s?.kind, y: s?.village?.yours, txt: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) }; }))); await pb.waitForTimeout(500); }
  const b0 = await st(pb);
  await pa.evaluate(() => (window as any).game.session.request({ k: "travel", town: "hearthwick" }));
  await pa.waitForFunction((c) => { const s = (window as any).game.session; return s.playing && s.code !== c && s.village; }, a0.code, { timeout: 20000 });
  await pa.waitForTimeout(2500);
  const a1 = await st(pa), b1 = await st(pb);
  const wrong = a1.yours !== true || b1.yours !== false;
  if (wrong) bad++;
  console.log(`trial ${t + 1}: before A ${JSON.stringify(a0)} B ${JSON.stringify(b0)}\n   after A ${JSON.stringify(a1)}\n         B ${JSON.stringify(b1)}  ${wrong ? "WRONG OWNER" : "ok"}`);
  if (wrong && t === 0) await pa.screenshot({ path: `${root}tests/tmp/race-alpha.png` });
  if (wrong) {
    const r = await pa.evaluate(() => { const s = (window as any).game.session; s.request({ k: "travel", town: "mossford" }); return s.code; });
    await pa.waitForTimeout(4000); console.log("   Alpha asks to travel back:", JSON.stringify(await st(pa)), "was", r);
  }
}
console.log(`${bad}/${TRIALS} wrong owner at ${ONE_WAY} ms for Alpha; errors ${JSON.stringify(errs)}`);
console.log(logs.join("").split("\n").filter(l => /village of|travel|hand/i.test(l)).slice(-30).join("\n"));
await ba.close(); await bb.close(); proxy.close?.(); srv.kill(); vite.kill(); process.exit(0);
