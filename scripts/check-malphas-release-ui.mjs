// Render the production guest's visible Malphas model pose in real Chromium.
// The cue comes from an actual host release, and the guest still holds the
// earlier economy snapshot. Network delivery is separately verified by
// check-hospital-network.mjs --malphas (local ordered RTC surrogate).
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"malphas-release-guest-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=(await fs.readFile("src/main.js","utf8")).replace("function frame(now) {","function frame(now) {if(window.__cueStatic)return;");
 await build({stdin:{contents:source+`
 import {drainMalphasReleaseCues} from "./malphas-release-cue.js";
 import {step} from "./game.js";
 window.__cueGuest=()=>{
   lobby=null;resetRound();
   const authority=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:"malphas",careers:{1:"raven"}});
   const h=authority.ghost,p=authority.players[1];
   Object.assign(h,{x:-22.5,z:-15.5,floor:3,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,yaw:0,pitch:0});
   Object.assign(p,{x:h.x,z:h.z+1.1,floor:3,yaw:0,shield:0,lives:2});
   Object.assign(authority.players[2],{x:-15,z:-10,floor:4,shield:0});
   const idle={yaw:0,pitch:0,viewMode:1,viewYaw:0,viewPitch:0,forward:0,right:0};
   const control=(input,dt=.025)=>step(authority,{0:{...idle,yaw:-Math.PI,...input},1:{...idle},2:{...idle}},dt);
   // A guest already has a charging snapshot; no complete frame is
   // released afterwards until the slow cadence would next send one.
   control({malphasActions:[{kind:"start",revision:0,yaw:-Math.PI,pitch:0}]});
   control({},.25);
   const prior=stateFor(authority,1);
   begin(prior,1,91);if(playing())finishFilm(false);window.__cueStatic=true;refreshHUD();
   view.perspective=1;view.yaw=0;view.pitch=0;
   const camera={mode:1,yaw:0,pitch:0};
   window.__weaponDraw=(time=performance.now())=>{window.__poseSample=null;const drawn=scene.render(time,game,me,{...view,malphasModelPose:(id,h)=>malphasReleasePresenter.modelState(game,actor(),filmRound,time,{mode:view.perspective,yaw:view.yaw,pitch:view.pitch},id,h)},null);return {drawn,sample:window.__poseSample};};
   const before=window.__weaponDraw();
   control({malphasActions:[{kind:"release",revision:h.malphasChargeSeq,yaw:-Math.PI,pitch:0}]});
   const [e]=drainMalphasReleaseCues(authority);window.__cueMessage={type:"malphas-release",round:91,cue:e.cue};
   const now=performance.now();window.__cueAccepted=malphasReleasePresenter.accept(window.__cueMessage,prior,actor(),filmRound,now,camera);
   const after=window.__weaponDraw(now);return {before,after,accepted:window.__cueAccepted,guestAttack:prior.ghost.attack?.phase??null,guestCharging:!!prior.ghost.malphasCharge,hostAttack:h.attack.phase,hostLives:p.lives};
 };
 window.__cueExpire=()=>window.__weaponDraw();
 window.__cueDuplicate=()=>malphasReleasePresenter.accept(window.__cueMessage,game,actor(),filmRound,performance.now(),{mode:view.perspective,yaw:view.yaw,pitch:view.pitch});
 `,resolveDir:path.resolve("src")},plugins:[{name:"test-model-pose",setup(build){build.onLoad({filter:/ghost-models\.js$/},async({path:p})=>({loader:"js",contents:(await fs.readFile(p,"utf8")).replace("poseMalphas(r,state,dt,t);","poseMalphas(r,state,dt,t);globalThis.__poseSample={charging:!!state.malphasCharge,strike:state.attack?.phase??null,weapon:r.arms[0].shoulder.rotation.y,visible:group.visible};"),resolveDir:path.dirname(p)}));}}],bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({headless:true,executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
   const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});
   page.setDefaultTimeout(60000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("http://127.0.0.1/**",route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
   await page.goto("http://127.0.0.1/index.html",{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>typeof window.__cueGuest==="function");
   if(await page.locator("#entry").isVisible())await page.locator("#enter").tap();
   await page.waitForFunction(()=>document.querySelector("#loading").hidden);
   const result=await page.evaluate(()=>window.__cueGuest());assert(result.accepted&&result.guestAttack===null&&result.guestCharging&&result.hostAttack==="strike"&&result.hostLives===2);
   assert(result.before.drawn&&result.after.drawn&&result.before.sample.visible&&result.after.sample.visible);
   assert(result.before.sample.charging&&result.before.sample.weapon<0);
   assert(result.after.sample.strike==="strike"&&result.after.sample.weapon>0,JSON.stringify(result));
   assert.equal(await page.locator("#malphasReleaseCue").count(),0);
   const dodge=await page.locator("#skill").evaluate(e=>{const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {enabled:!e.disabled,hit:e===p||e.contains(p)};});assert(dodge.enabled&&dodge.hit);
   assert(!(await page.evaluate(()=>window.__cueDuplicate())));
   if(process.env.SCREENSHOT_DIR){await fs.mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"malphas-release-cue.png")});}
   await page.waitForTimeout(220);const expired=await page.evaluate(()=>window.__cueExpire());assert(expired.sample.charging&&expired.sample.weapon<0);assert.deepEqual(errors,[]);
   console.log("MALPHAS_RELEASE_UI_PASS",JSON.stringify({result,expired,dodge}));
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
