// Real picker, WebGL model and touch button backed by the real host step.
// QA helpers exist only in the temporary bundle, not the production build.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"kairos-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("  requestAnimationFrame(frame);","  requestAnimationFrame(frame);if(window.__manualHUD)return;");
 await build({stdin:{contents:source+`
 import {beginAttack,attackYaw} from "./ghost-combat.js";
 window.__kairosStart=map=>{
  window.__manualHUD=true;syncScreen();resetRound();setChoice("quality","low");resize();
  const world=newGame([0,1,2],{map,dormV2:map==="dorm",mapScope:"full",ghostSlot:2,careers:{0:"kairos"},rescuePilot:true,spawnRandom:()=>.5});
  begin(world,0);finishFilm();const p=world.players[0],h=world.ghost;
  Object.assign(h,{x:999,z:999,active:false,wakeRemaining:1000});view.yaw=p.yaw;view.pitch=0;view.perspective=1;
  refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__kairosRead();
 };
 window.__kairosRead=()=>({lives:actor().lives,x:actor().x,z:actor().z,floor:actor().floor,shield:actor().shield,seq:actor().rewindSeq||0,...kairosView(game,actor())?.own});
 window.__kairosTick=()=>{update(performance.now(),.025);refreshHUD();scene.render(performance.now(),game,me,view,null);return window.__kairosRead();};
 window.__kairosHit=()=>{const p=actor(),h=game.ghost;Object.assign(h,{active:true,wakeRemaining:0,delay:0,stun:0,skillLock:0,attack:null,x:p.x,z:p.z-.4,floor:p.floor,yaw:0});h.yaw=attackYaw(h,p);if(!beginAttack(h))throw Error("attack fixture");h.attack.remaining=.001;step(game,{},.025);Object.assign(h,{active:false,wakeRemaining:1000,x:999,z:999});refreshHUD();return window.__kairosRead();};
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
 try{
  const p=await browser.newPage({viewport:{width:932,height:430},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  p.setDefaultTimeout(60000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
  await p.goto("http://127.0.0.1/index.html");await p.waitForFunction(()=>typeof window.__kairosStart==="function"&&document.querySelector("#loading").hidden);
  if(await p.locator("#entry").isVisible())await p.locator("#enter").tap();
  await p.locator("#solo").tap();await p.locator("#soloJob").tap();await p.locator('#choiceList button[value="kairos"]').tap();await p.locator(".characterConfirm").tap();
  assert(await p.locator("#soloHumanPortrait").evaluate(async im=>{await im.decode();return im.getAttribute("src").includes("kairos.")&&im.naturalWidth===320;}));
  const output=process.env.SCREENSHOT_DIR;if(output){await fs.mkdir(output,{recursive:true});await p.screenshot({path:path.join(output,"kairos-picker.png")});}
  for(const [map,width,height] of [["dorm",932,430],["hospital",568,320]]){
   await p.setViewportSize({width,height});const start=await p.evaluate(m=>window.__kairosStart(m),map);
   await p.locator("#skill").tap();let armed=await p.evaluate(()=>window.__kairosTick());
   assert(armed.remaining>=9.9&&armed.lives===2,JSON.stringify(armed));assert(await p.locator("#skill").isEnabled());
   if(output)await p.screenshot({path:path.join(output,map+"-anchor.png")});
   const wounded=await p.evaluate(()=>window.__kairosHit());assert(wounded.lives===1,JSON.stringify(wounded));assert(await p.locator("#skill").isEnabled());
   await p.locator("#skill").tap();const rewound=await p.evaluate(()=>window.__kairosTick());
   assert(rewound.lives===2&&rewound.shield===0&&rewound.seq===1&&rewound.cooldown>=119.9,JSON.stringify(rewound));
   assert(rewound.x===start.x&&rewound.z===start.z&&rewound.floor===start.floor);
   assert(await p.locator("#skill").isDisabled());
   assert.equal(await p.locator("#charge").textContent(),"120");
   if(output)await p.screenshot({path:path.join(output,map+"-rewind.png")});
   console.log("KAIROS_UI_PASS",map,width,height,JSON.stringify(rewound));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
