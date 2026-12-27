// Actual entrypoint, host game and touch controls. No public room / WAN.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),folder=await fs.mkdtemp(path.join(os.tmpdir(),'practice-sandbox-ui-'));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 await fs.cp('public',folder,{recursive:true});
 const source=(await fs.readFile('src/main.js','utf8')).replace('function frame(now) {','function frame(now) { if(window.__practiceStatic)return;');
 await build({stdin:{contents:source+`
window.__practiceStart=(map,side)=>{lobby=null;resetRound();begin(createPracticeGame({map,side,count:1}),0);window.__practiceStatic=true;return window.__practiceState();};
window.__practiceState=()=>({sandbox:practiceSandboxView(game),seconds:game.seconds,floor:actor().floor,drops:game.drops.length,items:actor().items?.length||0,open:practiceUI.isOpen,visible:!$('practiceSandboxToggle').hidden,active:!!active(),hearts:actor().hearts??actor().lives});
window.__practiceTick=(dt=.1)=>{update(performance.now(),dt);return window.__practiceState();};
window.__practiceOrdinary=()=>{lobby=null;resetRound();begin(newGame([0,1],{map:'hospital',questEnabled:true}),0);return !$('practiceSandboxToggle').hidden;};
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});console.log('BUNDLE_READY');
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(60000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message);});
 await page.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof window.__practiceStart==='function');
 if(await page.locator('#entry').isVisible())await page.locator('#enter').tap();await page.waitForFunction(()=>document.querySelector('#loading').hidden);console.log('ENTRY_READY');
 const state=()=>page.evaluate(()=>window.__practiceState());
 const tap=sel=>page.locator(sel).tap();
 const inspect=()=>page.evaluate(()=>{
  const hit=e=>{const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {r:[r.x,r.y,r.width,r.height],inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,hit:!!p&&(p===e||e.contains(p))};};
  const card=document.querySelector('.practiceControlCard');return {card:hit(card),tabs:[...card.querySelectorAll('[data-sandbox-tab]')].map(hit),actions:[...card.querySelectorAll('[data-sandbox-page="system"] button')].filter(e=>e.getClientRects().length&&!e.disabled).map(e=>({id:e.id,...hit(e)})),overflow:[card.scrollWidth-card.clientWidth,card.scrollHeight-card.clientHeight]};
 });
 for(const [map,side,width,height] of [['dorm','human',568,320],['hospital','ghost',760,428]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);const initial=await page.evaluate(([m,s])=>window.__practiceStart(m,s),[map,side]);console.log('INITIAL',map,side,initial);assert(initial.visible);
  await tap('#practiceSandboxToggle');let s=await state();assert(s.open);const layout=await inspect();console.log('LAYOUT',map,JSON.stringify(layout));assert(layout.card.inside&&layout.tabs.every(t=>t.hit&&t.inside)&&layout.actions.every(t=>t.hit&&t.inside)&&layout.overflow.every(n=>n<=1));
  await tap('#practiceHumanPlus');await tap('#practiceHunterPlus');s=await state();assert.equal(s.sandbox.humans,initial.sandbox.humans+1);assert.equal(s.sandbox.hunters,2);
  await tap('#practiceAllAI');await tap('#practiceTimer');s=await state();assert(!s.sandbox.humansAI&&!s.sandbox.huntersAI&&s.sandbox.timerPaused);const time=s.seconds;await page.evaluate(()=>window.__practiceTick());assert.equal((await state()).seconds,time);
  if(output)await page.screenshot({path:path.join(output,map+'-system.png')});
  await tap('[data-sandbox-tab="warp"]');await page.locator('#practiceWarpFloors button').nth(2).tap();await page.locator('#practiceWarpPoints button').first().tap();s=await state();assert.equal(s.floor,map==='dorm'?3:12);
  if(output)await page.screenshot({path:path.join(output,map+'-warp.png')});
  await tap('[data-sandbox-tab="items"]');const before=s.drops;await tap('#practiceSpawnChoices button:has-text("ยันต์")');await tap('#practiceSpawnGround');s=await state();assert.equal(s.drops,before+1);
  await tap('[data-sandbox-tab="system"]');await tap('#practiceRestoreSelf');assert.equal((await state()).hearts,side==='human'?2:4);
  await tap('#practiceHunterMinus');await tap('#practiceHumanMinus');s=await state();assert.equal(s.sandbox.humans,initial.sandbox.humans);assert.equal(s.sandbox.hunters,1);
  await tap('#practiceSandboxClose');assert(!(await state()).open);await page.keyboard.press('k');assert((await state()).open);await page.keyboard.press('Escape');assert(!(await state()).open);
  console.log('PASS',map,side,JSON.stringify(s));
 }
 assert.equal(await page.evaluate(()=>window.__practiceOrdinary()),false);assert.deepEqual(errors,[]);await page.close();console.log('PASS actual practice-only controls both maps/roles, 2 viewports, no page errors');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
