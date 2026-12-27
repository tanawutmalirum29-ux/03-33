// Real entrypoint + touch/keyboard; actual gameplay host. Rendering freezes only
// after load to avoid software-GPU overhead in the automated interaction check.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),folder=await fs.mkdtemp(path.join(os.tmpdir(),'cursed-doll-ui-'));
try{
 await fs.cp('public',folder,{recursive:true});
 const source=(await fs.readFile('src/main.js','utf8')).replace('function frame(now) {','function frame(now) { if(window.__dollStatic)return;');
 await build({stdin:{contents:source+`
window.__dollStart=(map)=>{lobby=null;resetRound();begin(newGame([0,1],{map,dormV2:map==="dorm",ghostSlot:0,ghostType:"cursedDoll",ghostPerk:"golden"}),0);if(playing())finishFilm(false);const at=map==="dorm"?{x:0,z:12.8,floor:1,v2:true}:{x:0,z:46,floor:11};Object.assign(game.ghost,{...at,active:true,wakeRemaining:0,skillLock:30,yaw:0});Object.assign(game.players[1],{...at,x:at.x+4,shield:0});window.__dollStatic=true;refreshHUD();};
window.__dollTick=(seconds=.05)=>{for(let t=0;t<seconds-1e-8;t+=.05)update(performance.now(),Math.min(.05,seconds-t));refreshHUD();return cursedDollStatus(game,actor());};
window.__dollTarget=()=>Object.assign(game.players[1],{x:actor().x,z:actor().z+1.4,floor:actor().floor,shield:0});
window.__dollFast=(seconds)=>{for(let t=0;t<seconds-1e-8;t+=.05)step(game,{0:{yaw:Math.PI,pitch:0,forward:0,right:0}},Math.min(.05,seconds-t));refreshHUD();return cursedDollStatus(game,actor());};
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});console.log('BUNDLE_READY');
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(120000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message);});
 await page.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'commit'});await page.waitForFunction(()=>typeof window.__dollStart==='function');
 if(await page.locator('#entry').isVisible())await page.locator('#enter').tap();await page.waitForFunction(()=>document.querySelector('#loading').hidden);console.log('ENTRY_READY');
 for(const [map,width,height] of [['dorm',568,320],['hospital',760,428]]){
  await page.setViewportSize({width,height});await page.evaluate(m=>window.__dollStart(m),map);
  const controls=page.locator('#cursedDollControls button');assert.equal(await controls.count(),2);
  assert(await controls.nth(0).isDisabled());assert(await controls.nth(1).isDisabled());
  const inspect=()=>page.evaluate(()=>[...document.querySelectorAll('#cursedDollControls button,#attack,#perkAction')].map(e=>{const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {r:[r.x,r.y,r.width,r.height],inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,hit:!!p&&(p===e||e.contains(p))};}));
  const before=await inspect();await page.evaluate(()=>window.__dollFast(20.1));assert(await controls.nth(0).isEnabled());
  const after=await inspect();assert.deepEqual(before.map(r=>r.r),after.map(r=>r.r));assert(after.every(r=>r.inside&&r.hit),JSON.stringify(after));
  await controls.nth(0).tap();let state=await page.evaluate(()=>window.__dollTick());assert(state[0].placed);
  await page.evaluate(()=>window.__dollTarget());await page.keyboard.press('Space');await page.evaluate(()=>window.__dollTick(.55));await page.evaluate(()=>window.__dollFast(3.1));
  assert(await controls.nth(1).isEnabled());await page.keyboard.press('y');state=await page.evaluate(()=>window.__dollTick());assert(state[1].placed);
  const out=process.env.SCREENSHOT_DIR;if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,map+'.png')});}
  console.log('PASS',map,width,height,JSON.stringify(after),JSON.stringify(state));
 }
 assert.deepEqual(errors,[]);await page.close();console.log('PASS actual 2-map touch/keyboard controls and invariant geometry');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
