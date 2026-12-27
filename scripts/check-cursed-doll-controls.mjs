// Browser component integration using production markup, CSS and handlers,
// running the actual host game. Does not instantiate the WebGL renderer.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),folder=await fs.mkdtemp(path.join(os.tmpdir(),'cursed-doll-controls-'));
try{
 const html=await fs.readFile('public/index.html','utf8');
 const controls=html.match(/<div id="cursedDollControls".*?<\/div>/s)[0],attack=html.match(/<button id="attack".*?<\/button>/s)[0],perk=html.match(/<button id="perkAction".*?<\/button>/s)[0];
 const symbol=html.match(/<g id="i-skill-cursedDoll".*?<\/g>/s)[0];
 await fs.copyFile('public/style.css',path.join(folder,'style.css'));
 await fs.writeFile(path.join(folder,'index.html'),`<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><svg aria-hidden="true" style="position:absolute;width:0;height:0">${symbol}</svg><div id="hud"><div id="hunterActions">${controls}${attack}${perk}</div></div><script src="fixture.js"></script>`);
 await build({stdin:{contents:`
import {newGame,step} from './game.js';import {cursedDollStatus} from './cursed-doll.js';import {bindCursedDollControls,syncCursedDollControls} from './cursed-doll-ui.js';
let game,seq=0;const controls=document.querySelector('#cursedDollControls'),neutral={yaw:Math.PI,pitch:0,forward:0,right:0,run:false};
const tick=(seconds,action={})=>{for(let t=0;t<seconds-1e-8;t+=.05)step(game,{0:{...neutral,...(t===0?action:{})}},Math.min(.05,seconds-t));const s=cursedDollStatus(game,game.ghost);syncCursedDollControls(controls,s,{shown:true});return s;};
const request=index=>{if(cursedDollStatus(game,game.ghost)[index]?.ready)tick(.05,{dollAction:{index,seq:++seq}});};bindCursedDollControls(controls,request);
document.addEventListener('keydown',e=>{if(e.code==='KeyR')request(0);if(e.code==='KeyY')request(1);if(e.code==='Space')tick(.5,{attack:true});});
window.start=map=>{game=newGame([0,1],{map,dormV2:map==='dorm',ghostSlot:0,ghostType:'cursedDoll',ghostPerk:'golden'});const at=map==='dorm'?{x:0,z:12.8,floor:1,v2:true}:{x:0,z:46,floor:11};Object.assign(game.ghost,{...at,active:true,wakeRemaining:0,skillLock:30,yaw:0});Object.assign(game.players[1],{...at,x:at.x+4,shield:0});document.querySelector('#attack').hidden=false;document.querySelector('#perkAction').hidden=false;tick(.05);};
window.tick=tick;window.__dollStatus=()=>cursedDollStatus(game,game.ghost);window.target=()=>Object.assign(game.players[1],{x:game.ghost.x,z:game.ghost.z+1.4,floor:game.ghost.floor,shield:0});
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'fixture.js')});
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'commit'});await page.waitForFunction(()=>typeof window.start==='function');
 const inspect=()=>page.evaluate(()=>[...document.querySelectorAll('#cursedDollControls button,#attack,#perkAction')].map(e=>{const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {r:[r.x,r.y,r.width,r.height],inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,hit:!!p&&(p===e||e.contains(p))};}));
 for(const [map,width,height] of [['dorm',568,320],['hospital',760,428]]){
  await page.setViewportSize({width,height});await page.evaluate(m=>window.start(m),map);
  const controls=page.locator('#cursedDollControls button');assert(await controls.nth(0).isDisabled()&&await controls.nth(1).isDisabled());
  const before=await inspect();await page.evaluate(()=>window.tick(20.1));assert(await controls.nth(0).isEnabled());
  const after=await inspect();assert.deepEqual(before.map(r=>r.r),after.map(r=>r.r));assert(after.every(r=>r.inside&&r.hit),JSON.stringify(after));
  await controls.nth(0).tap();assert((await page.evaluate(()=>window.__dollStatus()))[0].placed);
  await page.evaluate(()=>window.target());await page.keyboard.press('Space');await page.evaluate(()=>window.tick(3.1));
  assert(await controls.nth(1).isEnabled());await page.keyboard.press('y');assert((await page.evaluate(()=>window.__dollStatus()))[1].placed);
  const output=process.env.SCREENSHOT_DIR;if(output){await fs.mkdir(output,{recursive:true});await page.screenshot({path:path.join(output,map+'-component.png')});}
  console.log('PASS',map,width,height,JSON.stringify(after),JSON.stringify(await page.evaluate(()=>window.__dollStatus())));
 }
 assert.deepEqual(errors,[]);await page.close();console.log('PASS production control CSS/DOM + actual host, no WebGL/device/WAN claim');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
