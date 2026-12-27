// Actual local game app + Miniflare Worker, no GPU stub. Run after npm run build:
// node scripts/check-hospital-full-ui.mjs <checkout> <output-dir>
// optional POLISH_FLOOR=12, POLISH_SHOTS=0, POLISH_SIZES, PLAYWRIGHT_MODULE, CHROMIUM_MODULE or CHROMIUM_EXECUTABLE.
import fs from "node:fs/promises";
import path from "node:path";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const cwd=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);await fs.mkdir(out,{recursive:true});
const require=createRequire(cwd+"/package.json");
const {build}=require("esbuild");
const {Miniflare,convertV4MiniflareOptions}=require("miniflare");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const {outputFiles}=await build({entryPoints:[cwd+"/worker/rooms.js"],bundle:true,write:false,format:"esm",platform:"neutral",external:["cloudflare:workers"]});
const script=outputFiles[0].text.replace("fetch(request, env) {","fetch(request, env) { if(!new URL(request.url).pathname.startsWith('/signal/'))return env.TEST_ASSETS.fetch(request);");
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script,compatibilityDate:"2025-10-01",durableObjects:{ROOMS:"Room"},port:0,host:"127.0.0.1",serviceBindings:{TEST_ASSETS:async req=>{
 const u=new URL(req.url),name=u.pathname==="/"?"/index.html":u.pathname;
 try{const file=path.join(cwd,"dist",name);const type={".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".ico":"image/x-icon"}[path.extname(file)]||"application/octet-stream";return new Response(await fs.readFile(file),{headers:{"content-type":type}});}catch{return new Response("not found",{status:404});}
}}}));
let browser;
const sizes=JSON.parse(process.env.POLISH_SIZES||"[[320,568],[390,844],[760,428],[768,1024],[1024,768],[1280,720]]");
const shots=process.env.POLISH_SHOTS!=="0";
try{
 const url=(await mf.ready).href;console.log(JSON.stringify({server:"actual local Miniflare Worker",sizes}));
 browser=await chromium.launch({...(binary?{executablePath:await binary.executablePath(),args:binary.args}:process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true});
 for(const [w,h] of sizes){
 const mobile=Math.min(w,h)<800,p=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile});p.setDefaultTimeout(60000);const errors=[],checks=[],issues=[];
 p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,250))});
 const shot=async name=>{if(shots)try{await p.screenshot({path:path.join(out,w+"x"+h+"-"+name+".png"),timeout:30000});}catch(e){issues.push("screenshot: "+e.message.slice(0,120))}};
 const check=async (selector,{required=true}={})=>{
 const el=p.locator(selector).first();if(!await el.isVisible()){if(required)issues.push(selector+" invisible");return false;}
 const before=await el.evaluate(x=>{const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
 await el.scrollIntoViewIfNeeded();
 const info=await el.evaluate(x=>{const r=x.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {rect:[r.x,r.y,r.width,r.height],hit:hit===x||x.contains(hit),inside:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,top:hit?.id||hit?.className||hit?.tagName,scroll:document.documentElement.scrollWidth,viewport:innerWidth}});
 checks.push({selector,before,...info});if(!info.hit||!info.inside)issues.push(JSON.stringify({selector,...info}));return info.hit&&info.inside;
 };
 const tap=async s=>{const loc=p.locator(s).first();await loc.scrollIntoViewIfNeeded();mobile?await loc.tap():await loc.click()};
 try{
 await p.goto(url,{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>document.querySelector("#loading").hidden,{timeout:90000});
 if(await p.locator("#enter").isVisible())await tap("#enter");
 for(const s of ["#solo","#multi","#how","#settings"])await check(s);
 await tap("#settings");await tap("#quality");await tap('#choiceList button[value="low"]');await tap("#back");
 await tap("#solo");await tap('#prepare [data-map-id="hospital"]');
 for(const s of ['#prepare [data-map-id="hospital"]',"#soloPair","#soloJob","#soloGhost","#soloHumanPerk","#play"])await check(s);
 await shot("selection");await tap("#back");
 await tap("#how");await tap('#instructions [data-map-id="hospital"]');await check("#back");await check("#try");await tap("#back");
 await tap("#multi");assert.equal(await p.locator("#friends [data-map-id]").count(),0);
 for(const s of ["#playerName","#host","#code","#join button"])await check(s);
 await p.locator("#playerName").fill("Hospital QA");await tap("#host");await p.locator("#room").waitFor({state:"visible",timeout:90000});
 assert.equal(await p.locator("#roster .seat").count(),10);
 await check("#lobbyMap");await tap("#lobbyMap");await p.waitForFunction(()=>document.querySelector("#lobbyMap").textContent==="โรงพยาบาลร้าง");
 for(const s of ["#lobbyDifficulty","#lobbyEconomy","#lobbyMap","#copy","#copyInvite","#shareInvite","#start"])await check(s);
 const empty=await p.locator('#roster .seat:not(.present) .seatAction').count();
 assert(empty>=9);
 // Populate both ghost slots and three human bots without external players.
 for(let i=0;i<5;i++){const s=i<2?'#roster .seat.spooky:not(.present) .seatAction':'#roster .seat:not(.spooky):not(.present) .seatAction';await check(s);await tap(s);}
 for(const s of ["#lobbyDifficulty","#lobbyEconomy","#start","#roster .seat.present .seatSelect"])await check(s);
 await tap("#lobbyEconomy");await tap("#lobbyDifficulty");await shot("lobby");
 assert(await p.locator("#start").isEnabled());await tap("#start");await p.locator("#hud").waitFor({state:"visible",timeout:90000});
 if(await p.locator("#skip").isVisible())await tap("#skip");
 await p.waitForTimeout(150);
 for(const s of ["#pause","#torch","#use",".belt", "#skill"])await check(s,{required:false});
 await shot("hud");await tap("#pause");await p.locator("#hospitalLevels").waitFor({state:"visible",timeout:60000});
 for(const s of ['#hospitalLevels button[value="10"]','#hospitalLevels button[value="11"]','#hospitalLevels button[value="12"]','#hospitalLevels button[value="13"]',"#questTasksTab","#questNotesTab","#resume"])await check(s);
 for(const f of process.env.POLISH_FLOOR?[Number(process.env.POLISH_FLOOR)]:[10,11,12,13])await tap('#hospitalLevels button[value="'+f+'"]');await tap("#questNotesTab");await tap("#questTasksTab");
 await shot("journal");await tap("#resume");
 console.log(JSON.stringify({w,h,issues,errors,checks:checks.length,offscreenBefore:checks.filter(c=>c.before[0]<0||c.before[1]<0).length,body:[await p.evaluate(()=>document.documentElement.scrollWidth),await p.evaluate(()=>innerWidth)]}));
 }catch(e){console.log(JSON.stringify({w,h,issues,errors,checks:checks.length,exception:e.stack.slice(0,600)}))}
 await p.close();
 }
}finally{await browser?.close();await mf.dispose()}
