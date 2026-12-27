// Actual production panel controller, HTML/CSS and perk data; no WebGL scene.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),folder=await fs.mkdtemp(path.join(os.tmpdir(),'perk-picker-'));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 await fs.cp('public',folder,{recursive:true});
 await build({stdin:{contents:`
import {choosePerkPopup,showPanel,hidePopup,setupPanels} from './panels.js';
import {setupLandscape} from './landscape.js';import {PERKS,eligiblePerks} from './ghost-perks.js';import {HUMAN_PERKS,eligibleHumanPerks} from './survivor-perks.js';import {jobs} from './abilities.js';
setupLandscape(()=>{},()=>{});setupPanels(()=>{});document.getElementById('loading').hidden=true;
let chosen='';window.__openPerks=(kind,opponent=false)=>{showPanel('prepare');const data=kind==='human'?HUMAN_PERKS:PERKS,allowed=kind==='human'?eligibleHumanPerks(jobs.runner):eligiblePerks('doll');const entries=Object.entries(data).map(([key,item])=>({key,...item,disabled:!allowed.includes(key)}));if(opponent)entries.unshift({key:'random',name:'สุ่มเปิร์ก',detail:'สุ่มตามปกติ'},{key:'none',name:'ไม่มีเปิร์ก',detail:'ใช้สำหรับฝึก'});chosen=opponent?'random':kind==='human'?'composure':'lightborn';choosePerkPopup(document.getElementById('soloHumanPerk'),entries,chosen,id=>chosen=id,kind==='human'?'เลือกเปิร์กมนุษย์':'เลือกเปิร์กผี (ส่วนตัว)');return chosen;};window.__chosen=()=>chosen;
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});console.log('BUNDLE_READY');
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(120000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
 await page.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'commit'});await page.waitForFunction(()=>typeof window.__openPerks==='function');
 if(await page.locator('#entry').isVisible())await page.locator('#enter').tap();await page.waitForFunction(()=>document.querySelector('#loading').hidden);console.log('ENTRY_READY');
 const tap=sel=>page.locator(sel).tap(),state=()=>page.evaluate(()=>window.__chosen());
 const equal=(a,b)=>a.length===b.length&&a.every((r,i)=>r.every((n,j)=>Math.abs(n-b[i][j])<=.25));
 async function inspect(expected){
  const o=await page.evaluate(()=>{
   const popup=document.querySelector('#popupCard'),grid=document.querySelector('.perkGrid'),preview=document.querySelector('.characterPreview');
   const hit=el=>{const r=el.getBoundingClientRect(),z=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {r:[r.x,r.y,r.width,r.height],inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,hit:z===el||el.contains(z)};};
   return {tiles:[...grid.querySelectorAll('button')].map(b=>({id:b.value,...hit(b),icon:b.querySelector('use')?.getAttribute('href'),text:b.textContent.trim(),label:b.getAttribute('aria-label'),selected:b.getAttribute('aria-selected'),check:getComputedStyle(b,'::after').position})),hero:hit(document.querySelector('.characterHero')),confirm:hit(document.querySelector('.perkConfirm')),preview:hit(preview),grid:hit(grid),fixed:[popup,...document.querySelectorAll('.characterPreview,.characterPreviewVisual,.characterHero,.characterDetail,.characterDetail b,.characterDetail p,.perkConfirm,.perkGrid,.characterTile')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}),desc:document.querySelector('.characterDetail p').textContent,scroll:document.querySelector('.characterDetail p').scrollHeight-document.querySelector('.characterDetail p').clientHeight,gridScroll:grid.scrollHeight-grid.clientHeight,overflow:[popup.scrollWidth-popup.clientWidth,popup.scrollHeight-popup.clientHeight],turned:document.documentElement.classList.contains('turned'),disabled:document.querySelector('.perkConfirm').disabled};
  });
  assert.equal(o.tiles.length,expected);assert(o.tiles.every(t=>t.inside&&t.hit&&t.icon==='#i-perk-'+t.id&&t.text===''&&t.label&&Math.abs(t.r[2]-t.r[3])<=1),JSON.stringify(o));
  const axis=o.turned?1:0;assert(o.preview.r[axis]+o.preview.r[axis+2]<=o.grid.r[axis]+1,JSON.stringify(o));
  assert(o.confirm.inside&&(o.confirm.hit||o.disabled)&&o.hero.inside&&o.hero.r[2]*o.hero.r[3]>o.tiles[0].r[2]*o.tiles[0].r[3],JSON.stringify(o));
  assert(o.overflow.every(n=>n<=1)&&o.gridScroll<=1,JSON.stringify(o));assert.equal(o.tiles.filter(t=>t.selected==='true').length,1);assert.equal(o.tiles.find(t=>t.selected==='true').check,'absolute');return o;
 }
 for(const [w,h] of [[568,320],[760,428],[768,1024]]){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(100);
  await page.evaluate(()=>window.__openPerks('human'));const human=await inspect(11);
  await tap('.characterTile[value="adrenaline"]');let chosen=await inspect(11);assert.match(chosen.desc,/คูลดาวน์ 60 วิ$/);assert(equal(human.fixed,chosen.fixed));assert.equal(await state(),'composure');
  await tap('.characterTile[value="instinct"]');chosen=await inspect(11);assert(equal(human.fixed,chosen.fixed));assert.match(chosen.desc,/ไม่มีคูลดาวน์$/);if(output)await page.screenshot({path:path.join(output,'component-human-'+w+'x'+h+'.png')});await tap('.perkConfirm');assert.equal(await state(),'instinct');
  await page.evaluate(()=>window.__openPerks('ghost'));const ghost=await inspect(11);
  await tap('.characterTile[value="restless"]');chosen=await inspect(11);assert(chosen.disabled);assert.match(chosen.desc,/ใช้กับตัวละคร/);assert(equal(ghost.fixed,chosen.fixed));
  await tap('.characterTile[value="listen"]');chosen=await inspect(11);assert.match(chosen.desc,/คูลดาวน์ 35 วิ$/);assert(equal(ghost.fixed,chosen.fixed));if(output)await page.screenshot({path:path.join(output,'component-ghost-'+w+'x'+h+'.png')});await tap('.perkConfirm');assert.equal(await state(),'listen');
  await page.evaluate(()=>window.__openPerks('human',true));const opponent=await inspect(13);await tap('.characterTile[value="none"]');assert(equal(opponent.fixed,(await inspect(13)).fixed));await tap('.perkConfirm');assert.equal(await state(),'none');
  await page.evaluate(()=>window.__openPerks('ghost',true));await inspect(13);await page.keyboard.press('Home');assert.equal(await page.evaluate(()=>document.activeElement.value),'random');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.value),'none');await page.keyboard.press('Enter');await tap('.perkConfirm');assert.equal(await state(),'none');
  console.log('PASS_LAYOUT',w,h,JSON.stringify({human:human.fixed,ghost:ghost.fixed,opponent:opponent.fixed}));
 }
 assert.deepEqual(errors,[]);await page.close();console.log('PASS component human/ghost/opponent, touch/keyboard, fixed geometry, disabled preview, cooldown suffix, no page errors');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
