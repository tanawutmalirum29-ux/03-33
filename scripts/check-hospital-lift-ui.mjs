// Real browser entry point, controls and host simulation after fixture spawn
// at an authored landing with restored power. Not real mobile/WAN QA.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const folder=await fs.mkdtemp(path.join(os.tmpdir(),'hospital-lift-ui-'));
try{
 await fs.cp('public',folder,{recursive:true});
 let source=await fs.readFile('src/main.js','utf8');
 source=source.replace('else if (game) update(now, dt);','else if (game&&!window.__manualLiftQA) update(now, dt);');
 await build({stdin:{contents:source+`
import {shafts as qaShafts,F1 as qaF1,B as qaB,F2 as qaF2} from './hospital-plan.js';
import {hospitalInsideLift as qaInside} from './hospital.js';
window.__liftSetup=()=>{
 window.__manualLiftQA=true;resetRound();setChoice('quality','low');resize();
 const g=newGame([0,1,2],{map:'hospital',questEnabled:true,ghostSlot:2,ghostType:'warden',rescuePilot:true,spawnRandom:()=>.5});
 g.installed=2;g.hospital.cars[0]=qaB;g.hospital.liftOpen[0]=false;
 Object.assign(g.ghost,{active:true,delay:999,wakeRemaining:0});
 Object.assign(g.players[0],{x:qaShafts[0].x,z:22.6,floor:qaF1,yaw:Math.PI});
 begin(g,0);finishFilm();view.perspective=1;view.yaw=Math.PI;view.pitch=0;refreshHUD();
 return window.__liftState();
};
window.__liftState=()=>{const p=game.players[0],h=game.hospital,inter=hospitalTravel(game,p);return {floor:p.floor,x:p.x,z:p.z,inside:!!qaInside(game,p),kind:inter?.kind,car:h.cars[0],open:h.liftOpen[0],travel:h.liftTrips[0]?.mode,transit:p.transit?.kind,peer:game.players[1]?.transit?.kind,picker:!$('liftMenu').hidden,button:$('use').querySelector('.actionCaption').textContent,disabled:$('use').disabled,prompt:$('prompt').textContent};};
window.__liftAdvance=(seconds=.05)=>{for(let t=0;t<seconds-1e-8;t+=.05){update(performance.now(),Math.min(.05,seconds-t));}return window.__liftState();};
window.__liftPeer=()=>{Object.assign(game.players[1],{x:qaShafts[0].x+.65,z:25.1,floor:qaF1});refreshHUD();};
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});
 console.log('BUNDLE_READY');
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true,timeout:20000});
 try{
 const p=await browser.newPage({viewport:{width:760,height:428},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 p.setDefaultTimeout(60000);const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
 await p.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'domcontentloaded'});console.log('PAGE_READY');await p.waitForFunction(()=>typeof window.__liftSetup==='function');
 if(await p.locator('#entry').isVisible())await p.locator('#enter').click();
 await p.waitForFunction(()=>document.querySelector('#loading').hidden);
 const initial=await p.evaluate(()=>window.__liftSetup());console.log('INITIAL',initial);assert(initial.kind==='liftCall'&&!initial.picker&&!initial.inside);
 await p.keyboard.press('Digit3');let state=await p.evaluate(()=>window.__liftAdvance());assert(!state.travel&&!state.picker);
 await p.locator('#use').tap();state=await p.evaluate(()=>window.__liftAdvance());console.log('CALLED',state);assert.equal(state.travel,'ride');assert(!state.inside&&!state.picker&&!state.transit);
 // Attempt to walk through before the car arrives; actual host collision
 // must stop movement and never pick a floor from outside.
 await p.keyboard.down('KeyW');state=await p.evaluate(()=>window.__liftAdvance(.5));await p.keyboard.up('KeyW');assert(state.z<24.34&&!state.inside&&!state.picker);
 state=await p.evaluate(()=>window.__liftAdvance(5));console.log('ARRIVED',state);assert(state.open&&state.car===11&&!state.inside&&!state.picker);
 await p.keyboard.down('KeyW');state=await p.evaluate(()=>window.__liftAdvance(.7));await p.keyboard.up('KeyW');console.log('BOARDED',state);assert(state.inside&&state.kind==='lift'&&!state.picker);
 await p.locator('#use').tap();state=await p.evaluate(()=>window.__liftAdvance());console.log('PICKER',state);assert(state.picker&&!state.transit);
 assert.equal(await p.locator('#liftFloors button').count(),4);assert(await p.locator('#liftFloors button').nth(1).isDisabled());
 const box=await p.locator('.liftPanel').boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=760&&box.y+box.height<=428);
 await p.locator('#liftCancel').tap();assert(!(await p.locator('#liftMenu').isVisible()));
 await p.evaluate(()=>window.__liftPeer());await p.locator('#use').tap();await p.locator('#liftFloors button').nth(2).tap();
 state=await p.evaluate(()=>window.__liftAdvance());console.log('RIDING',state);assert(!state.picker&&state.transit==='lift'&&state.peer==='lift'&&state.floor===11);
 state=await p.evaluate(()=>window.__liftAdvance(5));console.log('DESTINATION',state);assert(state.floor===12&&state.open&&state.inside&&!state.transit&&!state.picker);
 await p.keyboard.down('KeyS');state=await p.evaluate(()=>window.__liftAdvance(.7));await p.keyboard.up('KeyS');console.log('EXITED',state);assert(state.floor===12&&!state.inside&&!state.transit&&!state.picker);
 assert.deepEqual(errors,[]);await p.close();console.log('PASS physical lift UI, shared ride, no outside floor picker, no browser errors');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
