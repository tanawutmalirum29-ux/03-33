// Real WebGL scene from the production entrypoint, deterministic local host
// disclosure and guest snapshot fixtures. Combat rules have separate host tests.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"hit-silhouette-"));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try {
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {sight as qaSight,clear as qaClear} from './floor.js';
import {recordTeamHitReveal,recordTeamDownReveal,tickTeamHitReveal,teamHitRevealFor} from './team-hit-reveal.js';
let qaWorld,qaStale;
window.__hitSetup=(job="runner",ghostType="warden")=>{
 resetRound();setChoice("quality","low");resize();
 qaWorld=newGame([0,1,2,3,4],{secondGhost:{slot:4,type:'warden'},dormV2:true,investigation:true,ghostSlot:3,ghostType,careers:{0:job,1:"medic",2:"guard"},spawnRandom:()=>.4,rescuePilot:true});
 begin(qaWorld,0);finishFilm();paused=true;
 Object.assign(view,{perspective:1,yaw:0,pitch:0,light:false});
 const pos=(q,x,z)=>Object.assign(q,{x,z,floor:1,v2:true,yaw:0,pitch:0,motion:0});
 pos(qaWorld.players[0],-15,-10);pos(qaWorld.players[1],-16.35,-17);pos(qaWorld.players[2],-15,-17);
 pos(qaWorld.ghost,-13.65,-17);pos(qaWorld.partner,-15,-6);
 Object.assign(qaWorld.partner,{active:true,wakeRemaining:0,delay:0});
 Object.assign(qaWorld.ghost,{active:true,wakeRemaining:0,delay:0});
 const p=qaWorld.players[0],q=qaWorld.players[1],g=qaWorld.ghost;
 if(![p,q,g].every(a=>qaClear(a.x,a.z,a.floor,false,false,qaWorld))||qaSight(p,q,qaWorld)||qaSight(p,g,qaWorld))throw Error("fixture must be separated by authored wall");
 return true;
};
window.__hitCommand=cmd=>{
 const [p,q,r]=[qaWorld.players[0],qaWorld.players[1],qaWorld.players[2]],g=qaWorld.ghost;
 if(cmd==="partnerBase"){p.z=-6;qaWorld.partner.z=-10;}
 if(cmd==="partnerExpired")tickTeamHitReveal(qaWorld,2);
 if(cmd==="partnerHit")recordTeamHitReveal(qaWorld,q,g);
 if(cmd==="hit"){recordTeamHitReveal(qaWorld,q,g);}
 if(cmd==="down"){q.downed={remaining:12};recordTeamHitReveal(qaWorld,q,g);recordTeamDownReveal(qaWorld,q);}
 if(cmd==="tick2")tickTeamHitReveal(qaWorld,2.01);
 if(cmd==="tick8")tickTeamHitReveal(qaWorld,8);
 if(cmd==="repeat"){recordTeamHitReveal(qaWorld,q,g);recordTeamHitReveal(qaWorld,r,g);}
 if(cmd==="reset"){tickTeamHitReveal(qaWorld,60);q.downed=null;}
 const recipient=cmd.startsWith("partner")?4:cmd==="hunter"?3:cmd==="victim"?1:0;
 if(cmd==="staleGuest")qaStale={...qaWorld,teamHitReveal:teamHitRevealFor(qaWorld,0)};
 const stale=cmd==="staleGuest"||cmd==="staleExpired";
 const snap=cmd==="partnerGuest"?stateFor(qaWorld,4):stale?qaStale:cmd==="guest"?{...qaWorld,teamHitReveal:teamHitRevealFor(qaWorld,0)}:qaWorld;
 scene.render(cmd==="staleExpired"?103000:100000,snap,recipient,{...view,perspective:1,yaw:0,pitch:0,light:false},null);
 const canvas=document.getElementById("world"),copy=document.createElement("canvas");
 copy.width=canvas.width;copy.height=canvas.height;
 const ctx=copy.getContext("2d");ctx.drawImage(canvas,0,0);
 const {data}=ctx.getImageData(0,0,copy.width,copy.height),white=[0,0];
 for(let y=Math.floor(copy.height*.2);y<copy.height*.86;y++)for(let x=Math.floor(copy.width*.1);x<copy.width*.9;x++){
   const i=(y*copy.width+x)*4;if(data[i]>249&&data[i+1]>249&&data[i+2]>249&&data[i+3]>249)white[Number(x>=copy.width/2)]++;
 }
 return {white,reveals:teamHitRevealFor(qaWorld,recipient).map(r=>({kind:r.kind,remaining:r.remaining,slot:r.slot})),canvas:copy.toDataURL("image/png")};
};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:760,height:428},hasTouch:true,isMobile:true});page.setDefaultTimeout(30000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.join(folder,"index.html")).href);await page.waitForFunction(()=>typeof window.__hitSetup==="function");
 if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
 await page.waitForFunction(()=>document.querySelector("#loading").hidden);
 const frame=async(cmd,label)=>{
   const result=await page.evaluate(cmd=>window.__hitCommand(cmd),cmd);
   if(output)await fs.writeFile(path.join(output,label+".png"),Buffer.from(result.canvas.split(",")[1],"base64"));
   delete result.canvas;return result;
 };
 const cases=[];
 for(const [job,type] of [["runner","warden"],["blind","doll"],["guard","blackout"]]){
   await page.evaluate(([j,t])=>window.__hitSetup(j,t),[job,type]);
   const base=await frame("base",type+"-before");
   const hit=await frame("hit",type+"-hit");
   assert.equal(hit.reveals.length,2);
   // Pixel-rendered actual character shapes appear at both distinct locations
   // across a real obstructing wall, not just data flags or DOM markers.
   assert(hit.white[0]>base.white[0]+100,JSON.stringify({job,type,base,hit}));
   assert(hit.white[1]>base.white[1]+100,JSON.stringify({job,type,base,hit}));
   const guest=await frame("guest",type+"-guest");
   assert(guest.white[0]>base.white[0]+100&&guest.white[1]>base.white[1]+100);
   const stale=await frame("staleGuest",type+"-stale-guest");
   const staleExpired=await frame("staleExpired",type+"-stale-expired");
   assert(stale.white[0]>base.white[0]+100&&stale.white[1]>base.white[1]+100);
   assert(staleExpired.white[0]<stale.white[0]-100&&staleExpired.white[1]<stale.white[1]-100,"stalled guest snapshot expires locally");
   const expire=await frame("tick2",type+"-expired");
   assert.equal(expire.reveals.length,0);
   assert(expire.white[0]<hit.white[0]-100&&expire.white[1]<hit.white[1]-100);
   const down=await frame("down",type+"-down");
   assert.equal(down.reveals.length,2);assert.equal(down.reveals.find(q=>q.kind==="survivor").remaining,10);
   const tail=await frame("tick2",type+"-down-tail");
   assert.equal(tail.reveals.length,1);assert.equal(tail.reveals[0].kind,"survivor");
   assert(tail.white[0]>base.white[0]+50&&tail.white[1]<down.white[1]-100,JSON.stringify({job,type,base,down,tail}));
   const done=await frame("tick8",type+"-down-expired");
   assert.equal(done.reveals.length,0);assert(done.white[0]<tail.white[0]-50);
   const repeated=await frame("repeat",type+"-multiple");assert.equal(repeated.reveals.length,3);
   const hunter=await frame("hunter",type+"-hunter");assert.equal(hunter.reveals.length,0);
   await frame("reset","reset");
   const before=await frame("partnerBase",type+"-partner-before");
   const impact=await frame("partnerHit",type+"-partner-impact");
   const remote=await frame("partnerGuest",type+"-partner-remote");
   const after=await frame("partnerExpired",type+"-partner-expired");
   for(const side of [0,1]){
    assert(impact.white[side]>before.white[side]+100,JSON.stringify({before,impact}));
    assert(remote.white[side]>before.white[side]+100,JSON.stringify({before,remote}));
    assert(after.white[side]<impact.white[side]-100);
   }
   cases.push({job,type,base,hit,guest,stale,staleExpired,expire,down,tail,done,repeated,hunter});
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({cases,errors}));
 } finally {await browser.close();}
} finally {await fs.rm(folder,{recursive:true,force:true});}
