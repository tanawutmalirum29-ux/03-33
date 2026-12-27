// Real game entry point + actual role-picker, with isolated local lobby
// authority (no public room, WAN, or fake role state).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {build} from 'esbuild';
import {jobs,ghosts} from '../src/abilities.js';
const humanCount=Object.keys(jobs).length,ghostCount=Object.keys(ghosts).length;
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const folder=await fs.mkdtemp(path.join(os.tmpdir(),'compact-character-picker-'));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 await fs.cp('public',folder,{recursive:true});
 const source=(await fs.readFile('src/main.js','utf8')).replace('function frame(now) {','function frame(now) { if(window.__pickerStatic)return;');
 await build({stdin:{contents:source+`
let authority;
window.__pickerLobby=()=>{
 lobby=null;resetRound();authority=createRoom('normal','ทดสอบชื่อยาวมาก',true);syncMembers(authority,[]);addBot(authority,1);addGhostBot(authority,0,8);
 lobby={host:true,inGame:false,closed:false,status:'ready',economy:true,everyReady:true,signalReady:true,
  members:()=>[],connected:()=>[],canStart:()=>true,snapshot:()=>({code:'TEST99',host:true,token:'fixture-token'}),close(){},send(){},
  voice:{status:()=> 'off',update(){},speech:()=>[],activeSpeakers:()=>[],musicSpeaking:()=>false}};
 showRoom(authority,0);window.__pickerStatic=true;return window.__pickerState();
};
window.__pickerState=()=>({job:authority.careers[0],bot:authority.careers[authority.botSlots[0]],ghost:authority.ghostType,random:authority.ghostRandom});
window.__pickerSolo=()=>{hidePopup();lobby=null;closePanel();dialog('prepare');showAbilities();};
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});
 console.log('BUNDLE_READY');
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(60000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
 await page.route('http://127.0.0.1/**',route=>route.fulfill({path:path.join(folder,new URL(route.request().url()).pathname)}).catch(()=>route.abort()));
 await page.goto('http://127.0.0.1/index.html',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof window.__pickerLobby==='function');
 if(await page.locator('#entry').isVisible())await page.locator('#enter').tap();await page.waitForFunction(()=>document.querySelector('#loading').hidden);
 console.log('ENTRY_READY');
 await page.evaluate(()=>window.__pickerLobby());console.log('LOBBY_READY');
 const tap=sel=>page.locator(sel).tap();
 async function inspect(expected){
   // Measure the resting tile, after the touch press scale has ended.
   await page.waitForFunction(()=>{
     const tile=document.querySelector('.characterTile[aria-selected=true]');
     return tile && !tile.matches(':active') && getComputedStyle(tile).transform==='none';
   });
   const layout=await page.evaluate(()=>{
     const popup=document.querySelector('#popupCard'),grid=document.querySelector('.characterGrid');
     const hit=el=>{const r=el.getBoundingClientRect(),z=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {rect:[r.x,r.y,r.width,r.height],inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,hit:z===el||el.contains(z)};};
     return {tiles:[...grid.querySelectorAll('button')].map(b=>({id:b.value,...hit(b),portrait:!!b.querySelector('.characterPortrait'),text:b.textContent.trim(),label:b.getAttribute('aria-label'),selected:b.getAttribute('aria-selected'),image:b.querySelector('img')?.naturalWidth||0,check:getComputedStyle(b,'::after').position})),
       columns:getComputedStyle(grid).gridTemplateColumns.split(/\s+/).length,confirm:hit(document.querySelector('.characterConfirm')),detail:document.querySelectorAll('.characterDetail').length,preview:hit(document.querySelector('.characterPreview')),hero:hit(document.querySelector('.characterHero')),grid:hit(grid),fixed:[popup,...document.querySelectorAll('.characterPreview,.characterPreviewVisual,.characterHero,.characterDetail,.characterDetail b,.characterSkill,.characterDetail p,.characterConfirm,.characterGrid,.characterTile')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}),innerScroll:document.querySelector('.characterDetail p').scrollHeight-document.querySelector('.characterDetail p').clientHeight,
       description:document.querySelector('.characterDetail').textContent,overflow:[popup.scrollWidth-popup.clientWidth,popup.scrollHeight-popup.clientHeight],turned:document.documentElement.classList.contains('turned')};
   });
   assert.equal(layout.tiles.length,expected);assert(layout.tiles.every(t=>t.inside&&t.hit&&t.portrait&&t.text===''&&t.label&&Math.abs(t.rect[2]-t.rect[3])<=1),JSON.stringify(layout));assert.equal(layout.detail,1);
   assert(layout.hero.inside&&layout.hero.rect[2]*layout.hero.rect[3]>layout.tiles[0].rect[2]*layout.tiles[0].rect[3],JSON.stringify(layout));
   const axis=layout.turned?1:0;assert(layout.preview.rect[axis]+layout.preview.rect[axis+2]<=layout.grid.rect[axis]+1,JSON.stringify(layout));
   assert(layout.confirm.inside&&layout.confirm.hit,JSON.stringify(layout));assert(layout.overflow.every(n=>n<=1),JSON.stringify(layout));
   assert.equal(layout.tiles.filter(t=>t.selected==='true').length,1);assert.equal(layout.tiles.find(t=>t.selected==='true').check,'absolute');
   return layout;
 }
 const state=()=>page.evaluate(()=>window.__pickerState());
 for(const [width,height] of [[568,320],[760,428],[768,1024]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(200);
   await tap('.seat[data-index="0"] .seatSelect');let layout=await inspect(humanCount);
   assert(layout.tiles.every(t=>t.image>0),'all authored portraits loaded');
   assert.equal(layout.columns,humanCount>=9?5:4);console.log('LAYOUT',JSON.stringify({width,height,layout}));
   const before=await state();
   const geometryEqual=(a,b)=>a.length===b.length&&a.every((r,i)=>r.every((n,j)=>Math.abs(n-b[i][j])<=.25));
   await tap('.characterTile[value="novice"]');const novice=await inspect(humanCount);assert.match(novice.description,/วงศักดิ์สิทธิ์/);assert(geometryEqual(layout.fixed,novice.fixed),JSON.stringify({baseline:layout.fixed,novice:novice.fixed}));
   if(output)await page.screenshot({path:path.join(output,'novice-'+width+'x'+height+'.png')});
   await tap('.characterTile[value="journalist"]');const journalist=await inspect(humanCount);assert.match(journalist.description,/แสงแฟลชหลักฐาน/);assert(geometryEqual(layout.fixed,journalist.fixed),JSON.stringify({baseline:layout.fixed,journalist:journalist.fixed}));assert.equal((await state()).job,before.job);
   console.log('LONG_DETAIL',JSON.stringify({width,height,fixed:true,novice:{overflow:novice.overflow,innerScroll:novice.innerScroll,confirm:novice.confirm,hero:novice.hero},journalist:{overflow:journalist.overflow,innerScroll:journalist.innerScroll,confirm:journalist.confirm,hero:journalist.hero}}));
   if(output)await page.screenshot({path:path.join(output,'journalist-'+width+'x'+height+'.png')});
   assert.match(await page.locator('.characterDetail').textContent(),/แสงแฟลชหลักฐาน/);assert.equal(await page.locator('.characterTile[aria-selected=true]').getAttribute('value'),'journalist');
   await tap('.characterTile[value="psychologist"]');const psychologist=await inspect(humanCount);assert.match(psychologist.description,/บำบัด/);assert(geometryEqual(layout.fixed,psychologist.fixed));assert.equal(psychologist.innerScroll,0);if(output)await page.screenshot({path:path.join(output,'psychologist-'+width+'x'+height+'.png')});await tap('.characterTile[value="journalist"]');await tap('.characterConfirm');assert.equal((await state()).job,'journalist');
   await tap('.seat[data-index="0"] .seatSelect');await page.keyboard.press('Home');assert.equal(await page.evaluate(()=>document.activeElement.value),'runner');
   await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.value),'medic');
   await page.keyboard.press('Enter');assert.equal((await state()).job,'journalist');await page.keyboard.press('Escape');assert(await page.locator('#popup').isHidden());
 }
 if(!process.env.LAYOUT_ONLY){
 await tap('.seat[data-index="1"] .seatSelect');const bot=await inspect(humanCount+1);assert(bot.tiles.some(t=>t.id==='take-seat'));await tap('.characterTile[value="guard"]');await tap('.characterConfirm');assert.equal((await state()).bot,'guard');
 await tap('.seat[data-index="8"] .seatSelect');const ghost=await inspect(ghostCount+2);assert(ghost.tiles.some(t=>t.id==='random'));await tap('.characterTile[value="cursedDoll"]');const doll=await inspect(ghostCount+2);assert(doll.description.endsWith(ghosts.cursedDoll.detail));assert.equal(doll.innerScroll,0);assert(doll.fixed.every((r,i)=>r.every((n,j)=>Math.abs(n-ghost.fixed[i][j])<=.25)));if(output)await page.screenshot({path:path.join(output,'cursed-picker.png')});await tap('.characterTile[value="random"]');assert.equal((await state()).random,false);await tap('.characterConfirm');assert.equal((await state()).random,true);
 await page.evaluate(()=>window.__pickerSolo());await tap('#soloJob');await inspect(humanCount);await tap('.characterTile[value="novice"]');await tap('.characterConfirm');assert.equal(await page.locator('#soloJob').evaluate(e=>e.value),'novice');
 await tap('#soloGhost');await inspect(ghostCount);await tap('.characterTile[value="doll"]');await tap('.characterConfirm');assert.equal(await page.locator('#soloGhost').evaluate(e=>e.value),'doll');
 await tap('#openPractice');await tap('#practiceJob');await inspect(humanCount);await tap('.characterTile[value="electrician"]');await tap('.characterConfirm');assert.match(await page.locator('#practiceJob').textContent(),/เลออน/);
 await tap('#practiceGhost');await inspect(ghostCount);await tap('#popupBack');await tap('#practiceLevel');assert(!(await page.locator('#popupCard').evaluate(e=>e.classList.contains('characterPicker'))));await tap('#popupBack');
 }
 assert.deepEqual(errors,[]);await page.close();console.log('PASS left preview/right square role picker: 3 sizes, long descriptions, confirmation and keyboard'+(process.env.LAYOUT_ONLY?'':'; lobby bot/ghost and solo/practice'));
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
