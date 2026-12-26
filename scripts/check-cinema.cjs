// Browser-only regression test. No test globals or time controls enter dist.
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");

// Drive the real frame loop deterministically. Drop intermediate draws,
// not updates. Move the player to a door or a near-terminal encounter.
const harness = `
import {beginAttack} from "./ghost-combat.js";
window.testRound = {
  tick(seconds = .05) {
    while (seconds > .00001) {
      const dt = Math.min(.2, seconds);
      seconds -= dt;
      lastDraw = seconds > .00001 ? Infinity : -Infinity;
      frame(lastFrame + dt*1000);
    }
    return {
      film: playing(), scene: shot()?.action, active: !!active(), finished,
      time: game?.seconds, z: game?.players[0].z, light: view.light, yaw: view.yaw,
      title: $("outcome").textContent, line: $("line").textContent,
    };
  },
  setup(type) {
    if (type === "caught") {
      game.seconds = 8;
      Object.assign(game.ghost, { active:true, z:2, yaw:Math.PI, attack:null });
      beginAttack(game.ghost);game.ghost.attack.remaining=.01;
    } else if (type === "timeout") game.seconds = .01;
    else {
      game.stage = "exit";
      game.notes.fill(type === "good");
      Object.assign(game.players[0], {floor:2, x:14.2, z:4});
    }
  },
  page() { game.notes[3] = true; },
};
`;
const code = buildSync({
  stdin: {
    contents: readFileSync("src/main.js", "utf8").replaceAll("requestAnimationFrame(frame);","") + harness,
    resolveDir: resolve("src"),
  },
  bundle:true, write:false,
}).outputFiles[0].text;

async function check(browser, width, height, mobile) {
  const page = await browser.newPage({viewport:{width,height}, hasTouch:mobile, isMobile:mobile});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.route("http://localhost/*", route => {
    const path = new URL(route.request().url()).pathname;
    return path === "/game.js" ? route.fulfill({body:code, contentType:"application/javascript"}) :
      route.fulfill({path:resolve("public" + path)});
  });
  await page.goto("http://localhost/index.html");
  const tick = seconds => page.evaluate(s => window.testRound.tick(s),seconds);
  const tap = id => mobile ? page.tap("#"+id) : page.click("#"+id);
  const capture = async name => {
    if (process.env.CAPTURES) await page.screenshot({path:resolve(process.env.CAPTURES, width+"-"+name+".png")});
  };
  await tick();
  if (width < height) await tap("enter");
  await tap("solo");
  await tap("play");
  await page.keyboard.down("w");
  await page.keyboard.press("f");
  await page.keyboard.press("m");
  await page.keyboard.press("ArrowRight");
  const frozen = await tick(4);
  assert(frozen.film && !frozen.active && frozen.scene === "outside");
  assert.equal(frozen.z,1.42);
  assert.equal(frozen.time,753);
  assert.equal(frozen.yaw,0);
  assert(frozen.light);
  await capture("outside");
  await tick(32);
  await capture("call");
  const playing = await tick(19.4);
  assert(playing.active && !playing.film);
  assert.equal(playing.z,1.42);
  await page.keyboard.up("w");
  await page.keyboard.down("w");
  assert((await tick(.15)).z < 1.42);
  await page.keyboard.up("w");
  await page.evaluate(()=>testRound.page());
  assert((await tick()).line.includes("พยาบาล"));
  await capture("reading");
  // Even with a cooldown and context prompt the caption must stay clear.
  const blocked = await page.evaluate(() => {
    document.getElementById("prompt").textContent = "ปิดลิ้นชักล่าง · ลองดูตู้ป้ายทอง";
    document.getElementById("ability").textContent = "ตรวจจับผี";
    document.getElementById("charge").textContent = "26 วิ";
    const rect = id => document.getElementById(id).getBoundingClientRect();
    const a = rect("subtitle");
    return ["belt","prompt","skill","torch","use","dot"].filter(id => {
      const b = rect(id);
      return Math.min(a.right,b.right) > Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top);
    });
  });
  assert.deepEqual(blocked,[]);
  await page.keyboard.press("m");
  assert(await page.isHidden("#subtitle"));
  await page.keyboard.press("m");
  for (const skip of [false,true]) {
    for (const [type, title, at, action] of [
      ["good","ปลายสายที่เงียบลง",36,"release"],
      ["normal","สายที่ไม่ได้รับ",17,"homeRing"],
      ["caught","ประตูล็อกแล้ว",2,"caught"],
      ["timeout","ประตูล็อกแล้ว",7,"locked"],
    ]) {
      await page.evaluate(t => testRound.setup(t),type);
      if (type === "good" || type === "normal") await page.keyboard.press("e");
      const start = await tick(.1);
      assert(start.film && !start.finished, JSON.stringify(start));
      const mid = await tick(at);
      assert.equal(mid.scene, action);
      assert.equal(mid.time,start.time);
      assert(await page.isHidden("#hud"));
      if (!skip) await capture(type);
      if (skip) await tap("skip");
      const done = await tick(skip ? .2 : 55);
      assert(done.finished && !done.film && !done.active);
      assert.equal(done.title,title);
      assert(await page.isHidden("#subtitle"));
      await tap("retry");
      assert.equal((await tick(1)).time,753);
      if (mobile) await tap("skip");
      else await page.keyboard.press("Space");
      const restart = await tick(.1);
      assert(restart.active && restart.time > 752 && restart.time < 753);
      assert.equal(restart.z,1.42);
      assert.equal(restart.line,"");
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width+"×"+height, mobile ? "touch" : "desktop", "passed");
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM, args:["--enable-unsafe-swiftshader"]});
  try {
    for (const viewport of [[1280,720,false],[844,390,true],[360,640,true],[1024,768,true],[568,320,true]])
      await check(browser,...viewport);
  } finally { await browser.close(); }
})();
