// Actual entrypoint, lobby and practice controls, local authority only.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),folder=await fs.mkdtemp(path.join(os.tmpdir(),'perk-picker-'));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 await fs.cp('public',folder,{recursive:true});
 const source=(await fs.readFile('src/main.js','utf8')).replace('function frame(now) {','function frame(now) { if(window.__perkStatic)return;');
 await build({stdin:{contents:source+`
let perkAuthority;
window.__perkLobby=(role)=>{lobby=null;resetRound();perkAuthority=createRoom('normal','ทดสอบ',true);syncMembers(perkAuthority,[]);addBot(perkAuthority,1);addGhostBot(perkAuthority,0,8);
 if(role==='ghost'){chooseRole(perkAuthority,0,'ghost');chooseAbilities(perkAuthority,0,null,'doll');}
 lobby={host:true,inGame:false,closed:false,status:'ready',economy:true,everyReady:true,signalReady:true,members:()=>[],connected:()=>[],canStart:()=>true,snapshot:()=>({code:'TEST99',host:true,token:'fixture-token'}),close(){},send(){},voice:{status:()=> 'off',update(){},speech:()=>[],activeSpeakers:()=>[],musicSpeaking:()=>false}};
 showRoom(perkAuthority,0);window.__perkStatic=true;return window.__perkState();
};
window.__perkState=()=>({human:perkAuthority?.humanPerks?.[0],ghost:perkAuthority?.ghostPerk,practice:practiceConfig,solo:soloHumanPerk});
window.__perkSolo=()=>{hidePopup();lobby=null;closePanel();dialog('prepare');showAbilities();};
`,resolveDir:path.resolve('src')},bundle:true,format:'iife',outfile:path.join(folder,'game.js')});console.log('BUNDLE_READY');
 const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(120000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
 await page.goto(pathToFileURL(path.join(folder,'index.html')).href,{waitUntil:'commit'});await page.waitForFunction(()=>typeof window.__perkLobby==='function');
 if(await page.locator('#entry').isVisible())await page.locator('#enter').tap();await page.waitForFunction(()=>document.querySelector('#loading').hidden);console.log('ENTRY_READY');
 const tap=sel=>page.locator(sel).tap(),state=()=>page.evaluate(()=>window.__perkState());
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
  await page.evaluate(()=>window.__perkLobby('human'));await tap('.seat[data-index="0"] .seatPerk');const human=await inspect(11),before=await state();
  await tap('.characterTile[value="adrenaline"]');let chosen=await inspect(11);assert.match(chosen.desc,/คูลดาวน์ 60 วิ$/);assert(equal(human.fixed,chosen.fixed));assert.equal((await state()).human,before.human);
  await tap('.characterTile[value="instinct"]');chosen=await inspect(11);assert(equal(human.fixed,chosen.fixed));assert.match(chosen.desc,/ไม่มีคูลดาวน์$/);if(output)await page.screenshot({path:path.join(output,'human-'+w+'x'+h+'.png')});await tap('.perkConfirm');assert.equal((await state()).human,'instinct');
  await page.evaluate(()=>window.__perkLobby('ghost'));await tap('.seat[data-index="8"] .seatPerk');const ghost=await inspect(11);
  await tap('.characterTile[value="restless"]');chosen=await inspect(11);assert(chosen.disabled);assert.match(chosen.desc,/ใช้กับตัวละคร/);assert(equal(ghost.fixed,chosen.fixed));
  await tap('.characterTile[value="listen"]');chosen=await inspect(11);assert.match(chosen.desc,/คูลดาวน์ 35 วิ$/);assert(equal(ghost.fixed,chosen.fixed));if(output)await page.screenshot({path:path.join(output,'ghost-'+w+'x'+h+'.png')});
  await tap('.perkConfirm');assert.equal((await state()).ghost,'listen');
  console.log('PASS_LAYOUT',w,h,JSON.stringify({human:{rect:human.fixed,scroll:human.scroll},ghost:{rect:ghost.fixed,scroll:chosen.scroll}}));
 }
 await page.setViewportSize({width:760,height:428});await page.evaluate(()=>window.__perkSolo());await tap('#soloHumanPerk');await inspect(11);await page.keyboard.press('Home');assert.equal(await page.evaluate(()=>document.activeElement.value),'adrenaline');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.value),'teamspirit');await page.keyboard.press('Enter');await tap('.perkConfirm');assert.equal((await state()).solo,'teamspirit');
 await tap('#openPractice');await tap('#practiceHumanPerk');await inspect(11);await tap('.characterTile[value="devotion"]');await tap('.perkConfirm');assert.equal((await state()).practice.humanPerk,'devotion');
 await tap('#practiceOpponentPerk');await inspect(13);await tap('.characterTile[value="none"]');await tap('.perkConfirm');assert.equal((await state()).practice.opponentPerk,'none');
 await tap('[data-practice-side="ghost"]');await tap('#practicePerk');await inspect(11);await tap('.characterTile[value="golden"]');await tap('.perkConfirm');assert.equal((await state()).practice.perk,'golden');
 await tap('#practiceOpponentPerk');await inspect(13);await tap('.characterTile[value="random"]');await tap('.perkConfirm');assert.equal((await state()).practice.opponentPerk,'random');
 await tap('#practiceLevel');assert(!(await page.locator('#popupCard').evaluate(e=>e.classList.contains('perkPicker'))));await page.keyboard.press('Escape');assert(await page.locator('#popup').isHidden());
 assert.deepEqual(errors,[]);await page.close();console.log('PASS all contexts, touch/keyboard, fixed geometry, disabled preview, cooldown suffix, no page errors');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
