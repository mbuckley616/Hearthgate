// The critic: watch a jump's &demo in one real page on a local server; log the party's health, mode and burn each second.
// `node --import tsx tests/lab/demo-watch.mts <jump> [seconds]`; screenshots go to tests/tmp/.
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const root = "/home/user/Hearthgate/";
const JUMP = process.argv[2] ?? "ember-lake";
const SECS = Number(process.argv[3] ?? 60);
const SP = 2611, VP = 5211;
const tsx = `${root}node_modules/tsx/dist/cli.mjs`;
const server = spawn(process.execPath, [tsx, "src/index.ts"], { cwd: `${root}server`, env: { ...process.env, PORT: String(SP) }, stdio: "ignore" });
const vite = spawn(process.execPath, [`${root}node_modules/vite/bin/vite.js`, "--port", String(VP), "--strictPort", "--host", "127.0.0.1"], { cwd: `${root}client`, stdio: "ignore" });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function up(u: string) { for (let i = 0; i < 120; i++) { try { if ((await fetch(u)).ok) return; } catch {} await sleep(250); } throw new Error(u); }
try {
  await up(`http://127.0.0.1:${SP}/health`); await up(`http://127.0.0.1:${VP}/`);
  const b = await chromium.launch({ args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${VP}/?server=ws://127.0.0.1:${SP}&jump=${JUMP}&demo&name=Critic`);
  for (let i = 0; i < 120; i++) { if (await p.evaluate("!!(window.game && window.game.session && window.game.session.playing)").catch(() => false)) break; await sleep(250); }
  const t0 = Date.now(); let shots = 0;
  while (Date.now() - t0 < SECS * 1000) {
    const r = await p.evaluate(`(() => { const s = window.game.session, c = s.view().curr; return { t: +c.time.toFixed(1), phase: c.run && c.run.phase, en: c.enemies.filter(e => e.hp > 0).length, ps: c.players.map(q => ({ h: !!q.henchman, st: q.style, hp: Math.round(q.hp ?? q.health ?? -1), mode: q.mode, burn: q.burn != null, x: +q.x.toFixed(1), z: +q.z.toFixed(1) })) }; })()`);
    console.log(JSON.stringify(r));
    if (shots < 2 && (Date.now() - t0 > (shots ? 40000 : 15000))) { await p.screenshot({ path: `${root}tests/tmp/${JUMP}-${shots}.png` }); shots++; }
    await sleep(1000);
  }
  console.log("pageerrors", errs.length, errs.slice(0, 3));
  await b.close();
} finally { server.kill(); vite.kill(); }
