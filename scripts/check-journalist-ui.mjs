import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),'journalist-ui-'));
try{
 await fs.cp('public',folder,{recursive:true});
 let source=await fs.readFile('src/main.js','utf8');
 source=source.replace('else if (game) update(now, dt);','else if (game&&!window.__manualPhotoQA) update(now, dt);');
 await build({stdin:{contents:source+`
 import {teamHitRevealFor} from "./team-hit-reveal.js";
 window.__photoSetup=(rear=false)=>{
  window.__manualPhotoQA=true;resetRound();setChoice('quality','low');resize();
  const g=newGame([0,1,8],{map:'hospital',questEnabled:true,ghostSlot:8,ghostType:'warden',careers:{0:'journalist'},spawnRandom:()=>.5});
  Object.assign(g.players[0],{x:0,z:38,floor:11,yaw:Math.PI,pitch:0});
  Object.assign(g.players[1],{x:2,z:38,floor:11});
  Object.assign(g.ghost,{x:0,z:42,floor:11,yaw:rear?0:Math.PI,active:true,wakeRemaining:0,delay:0,skillLock:0,hearts:4});
  begin(g,0);finishFilm();view.perspective=3;view.yaw=Math.PI;view.pitch=0;refreshHUD();return window.__photoState();
 };
 window.__photoState=()=>({uses:game.players[0].photoUses||0,progress:game.players[0].photoProgress||0,aiming:!!game.players[0].photoAiming,cooldown:game.players[0].recharge,stun:game.ghost.stun,reveal:teamHitRevealFor(game,1).map(x=>x.kind),skillHidden:$('skill').hidden,skillDisabled:$('skill').disabled,photoHeld:photoHeld(),finder:!$('photoAim').hidden});
 window.__advance=(seconds=.05)=>{for(let t=0;t<seconds-1e-8;t+=.05)update(performance.now(),Math.min(.05,seconds-t));return window.__photoState();};
 `,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[],headless:true,timeout:20000});
 try{
  const p=await browser.newPage({viewport:{width:760,height:428},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  p.setDefaultTimeout(60000);const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
  await p.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof window.__photoSetup==='function');
  if(await p.locator('#entry').isVisible())await p.locator('#enter').click();
  await p.waitForFunction(()=>document.querySelector('#loading').hidden);
  let initial=await p.evaluate(()=>window.__photoSetup());console.log("initial",initial);
  assert(!initial.skillHidden&&!initial.skillDisabled);
  await p.keyboard.down('KeyR');let state=await p.evaluate(()=>window.__advance(2));
  console.log("focus",state);assert(state.aiming&&state.progress>1.9&&state.uses===0);
  await p.waitForFunction(()=>!document.querySelector('#photoAim').hidden);
  await p.screenshot({path:process.env.QA_SCREENSHOT||'/tmp/journalist-ui-aim.png'});
  await p.keyboard.up('KeyR');state=await p.evaluate(()=>window.__advance(.05));assert.equal(state.progress,0);assert.equal(state.uses,0);
  await p.keyboard.down('KeyR');state=await p.evaluate(()=>window.__advance(3.45));assert.equal(state.uses,0);
  state=await p.evaluate(()=>window.__advance(.05));console.log('front',state);
  assert.equal(state.uses,1);assert(state.cooldown>39.8&&state.stun>1.4&&state.reveal.includes('hunter'));
  await p.keyboard.up('KeyR');
  await p.evaluate(()=>window.__photoSetup(true));
  const box=await p.locator('#skill').boundingBox();assert(box);const cdp=await p.context().newCDPSession(p);
  const point={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  state=await p.evaluate(()=>window.__advance(3.5));console.log('rear touch',state);assert.equal(state.uses,1);assert.equal(state.stun||0,0);assert(state.reveal.includes('hunter'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.deepEqual(errors,[]);await p.close();console.log('PASS actual browser keyboard and touch hold, cancellation, front stun/rear reveal');
 } finally {await browser.close();}
} finally {await fs.rm(folder,{recursive:true,force:true});}
