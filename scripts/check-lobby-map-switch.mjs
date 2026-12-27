// Actual built app + local Durable Object; no physical device/remote network claims.
// PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/check-lobby-map-switch.mjs
import {workerBuild,workerRuntime} from "./worker-runtime.mjs";
import {MAX_NAME_LENGTH} from "../src/player-name.js";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import {checkTeamLayout} from "./team-layout.mjs";
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const {outputFiles}=await build({entryPoints:["worker/rooms.js"],...workerBuild});
const script=outputFiles[0].text.replace("fetch(request, env) {","fetch(request, env) { if(!new URL(request.url).pathname.startsWith('/signal/'))return env.TEST_ASSETS.fetch(request);");
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script,...workerRuntime,bindings:{LIVE_ROOMS:"1"},port:0,host:"127.0.0.1",serviceBindings:{TEST_ASSETS:async req=>{
 const u=new URL(req.url),name=u.pathname==="/"?"index.html":u.pathname.slice(1);
 try{const file=path.join(process.cwd(),"dist",name);const type={".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".ico":"image/x-icon"}[path.extname(file)]||"application/octet-stream";return new Response(await fs.readFile(file),{headers:{"content-type":type}});}catch{return new Response("not found",{status:404});}
}}}));
let browser;
const sizes=JSON.parse(process.env.LOBBY_SIZES||"[[568,320],[760,428],[390,844],[1024,768]]");
try{
 const url=(await mf.ready).href;
 console.log("ready",url);browser=await chromium.launch({headless:true,timeout:20000,...(binary?{executablePath:await binary.executablePath(),args:binary.args}:{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]})});console.log("launched");
 for(const [w,h] of sizes){
  console.log("viewport",w,h);const page=await browser.newPage({viewport:{width:w,height:h},isMobile:Math.min(w,h)<800,hasTouch:Math.min(w,h)<800});
  page.setDefaultTimeout(45000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(url,{waitUntil:"domcontentloaded",timeout:45000});console.log("navigated");await page.waitForFunction(()=>document.querySelector("#loading").hidden,{timeout:90000});
   if(await page.locator("#enter").isVisible())await page.locator("#enter").click();
   await page.locator("#multi").click();assert.equal(await page.locator("#friends [data-map-id]").count(),0);
   await page.locator("#playerName").fill("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
   assert.equal(await page.locator("#playerName").inputValue(),"ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(0,MAX_NAME_LENGTH));
   await page.locator("#host").click();await page.locator("#room").waitFor({state:"visible",timeout:90000});
   assert.equal(await page.locator("#roster .seat").count(),10);
   await checkTeamLayout(page,"#roster");
   assert.equal(await page.locator("#humanSeats .seat").count(),8);
   assert.equal(await page.locator("#ghostSeats .seat").count(),2);
   await page.locator("#seatGuide").click();
   assert(await page.locator("#lobbyHelp").isVisible());
   await page.locator("#popupBack").click();
   assert(await page.locator("#lobbyHelp").isHidden());
   const code=await page.locator("#number").textContent();
   assert.equal(await page.locator("#lobbyMap").textContent(),"หอพักต้องห้าม");
   assert.match(await page.locator("#lobbyScope").textContent(),/Auto.*Compact.*12:33/);
   await page.locator("#lobbyScope").click();
   assert.match(await page.locator("#lobbyScope").textContent(),/Full.*18:33/);
   await page.locator("#lobbyScope").click();
   const initial=await page.locator("#lobbyMap").evaluate(el=>{
     const b=el.getBoundingClientRect(),a=document.querySelector("#lobbyEconomy").getBoundingClientRect();
     // The portrait fallback rotates the entire body clockwise by 90 degrees.
     const turned=document.documentElement.classList.contains("turned");
     const center=r=>turned?r.left+r.width/2:r.top+r.height/2;
     return {
       turned,same:Math.abs(center(a)-center(b))<2,
       nonoverlap:turned?a.bottom<=b.top:a.right<=b.left,
       inside:[a,b].every(r=>r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight)
     };
   });
   assert(initial.same&&initial.nonoverlap&&initial.inside,JSON.stringify(initial));
   const scroll=await page.locator("#humanSeats").evaluate(list=>list.scrollTop=Math.min(60,list.scrollHeight-list.clientHeight));
   await page.locator("#lobbyMap").click();await page.waitForFunction(()=>document.querySelector("#lobbyMap").textContent==="โรงพยาบาลร้าง");
   assert.match(await page.locator("#lobbyScope").textContent(),/Auto.*Compact.*15:33/);
   assert.equal(await page.locator("#humanSeats").evaluate(list=>list.scrollTop),scroll);
   assert.equal(await page.locator("#number").textContent(),code);
   assert.equal(await page.locator("#roster .seat").count(),10);
   await page.locator("#lobbyMap").click();await page.waitForFunction(()=>document.querySelector("#lobbyMap").textContent==="หอพักต้องห้าม");
   await page.locator("#roomName").fill("ก้".repeat(13));
   assert.equal(await page.locator("#roomName").inputValue(),"ก้".repeat(MAX_NAME_LENGTH));
   await page.locator("#rename button").click();
   assert.match(await page.locator("#roster .seat.present .name span").first().textContent(),/ก้/);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({size:[w,h],sameRow:initial.same,codeStable:true,tenSeats:true,nameLength:MAX_NAME_LENGTH,errors}));
   if(process.env.LOBBY_SHOTS){await fs.mkdir(process.env.LOBBY_SHOTS,{recursive:true});try{await page.screenshot({path:path.join(process.env.LOBBY_SHOTS,w+"x"+h+".png"),timeout:10000});}catch{console.log("screenshot timed out");}}
  }finally{await page.close();}
 }
}finally{await browser?.close();await mf.dispose();}
