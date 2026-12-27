// Actual practice panel DOM/CSS + production host simulation. This avoids
// large-map rendering overhead; it is not a full 3D/wire match test.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';
import {build} from 'esbuild';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 const bundle=await build({stdin:{contents:`
 import {createPracticeUI} from './practice-ui.js';
 import {createPracticeGame} from './practice.js';
 import {applyPracticeCommand,practiceSandboxView} from './practice-sandbox.js';
 import {engineerPracticeView} from './task-link-practice.js';
 import {hospitalDependencyTasks,chapters} from './hospital.js';
 import {completePrereqFixture} from '../test/hospital-case-fixture.js';
 let game; const host={localHost:true,slot:0};
 const ui=createPracticeUI({world:()=>game,available:()=>!!practiceSandboxView(game),send:c=>applyPracticeCommand(game,c,host),onOpen(){},onClose(){},onReset(){}});
 window.start=(map,side,job,count)=>{
  ui.close(false);game=createPracticeGame({map,side,job,count,opponentPerk:'none'});applyPracticeCommand(game,{action:'ai',side:'all',enabled:false},host);
  if(map==='hospital'&&job==='engineer'){const n=hospitalDependencyTasks(game.hospital).find(n=>n.task===chapters[4][0]);completePrereqFixture(game.hospital,n.requires);game.installed=2;}
  ui.refresh(true);return window.read();
 };
 window.read=()=>({view:engineerPracticeView(game),hearts:game?.players[0]?.lives,open:ui.isOpen});
 `,resolveDir:path.resolve('src')},bundle:true,write:false,format:'iife'});
 const page=await browser.newPage({viewport:{width:568,height:320},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=(await fs.readFile('public/index.html','utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi,'');
 await page.setContent(html,{waitUntil:'domcontentloaded'});
 // Keep the real production markup and stylesheet of the existing panel.
 await page.evaluate(()=>{const toggle=document.getElementById('practiceSandboxToggle'),panel=document.getElementById('practiceSandbox');const host=document.createElement('div');host.id='hud';host.style.cssText='position:absolute;inset:0;display:block;background:#1b211f';document.body.replaceChildren(host);host.append(toggle,panel);});
 await page.addStyleTag({content:await fs.readFile('public/style.css','utf8')});await page.addScriptTag({content:bundle.outputFiles[0].text});
 const tap=selector=>page.locator(selector).tap(),btn=text=>page.getByRole('button',{name:text,exact:true});
 for(const [map,width,height,count,source,destination] of [['dorm',568,320,7,'audit6','audit25'],['hospital',760,428,3,'hospital:chapter:2:1','hospital:chapter:4:0']]){
  await page.setViewportSize({width,height});await page.evaluate(([m,c])=>window.start(m,'human','engineer',c),[map,count]);await tap('#practiceSandboxToggle');await tap('[data-sandbox-tab="engineer"]');
  const bounds=await page.evaluate(()=>{const card=document.querySelector('.practiceControlCard'),tab=document.querySelector('[data-sandbox-tab="engineer"]'),r=card.getBoundingClientRect();return {fits:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,tab:tab.getBoundingClientRect().width>0,overflow:card.scrollWidth-card.clientWidth};});assert(bounds.fits&&bounds.tab&&bounds.overflow<=1,JSON.stringify(bounds));
  await tap(`[data-station-id="${source}"]`);await tap(`[data-station-id="${destination}"]`);await btn('เชื่อมคู่ที่เลือก').tap();
  let v=(await page.evaluate(()=>window.read())).view;assert(v.active,JSON.stringify(v.active));
  await btn('จำลองด้วยตัวเอง 50%').tap();v=(await page.evaluate(()=>window.read())).view;assert.equal(v.active.applied,1);
  if(output)await page.screenshot({path:path.join(output,map+'-practice-link.png')});
  if(!(await page.locator('summary:has-text("เครื่องมือวิเคราะห์/รีเซ็ต")').evaluate(e=>e.parentElement.open)))await page.locator('summary:has-text("เครื่องมือวิเคราะห์/รีเซ็ต")').tap();await btn('ตรวจผีเห็นสายผิด').tap();assert((await page.evaluate(()=>window.read())).view.audit.every(a=>a.ok));
  await btn('ทดสอบช็อตต้นทาง').tap();const result=await page.evaluate(()=>window.read());assert(!result.view.active);assert.equal(result.view.cooldown,20);assert.equal(result.view.shockNotices.length,1);assert.equal(result.hearts,2);
  if(output)await page.screenshot({path:path.join(output,map+'-practice-shock.png')});
  console.log('PASS',map,JSON.stringify(bounds),'actual link/50%/audit/shock');await tap('#practiceSandboxClose');
 }
 // Non-engineer rehearsal retains its original three tabs.
 await page.evaluate(()=>window.start('dorm','human','runner',1));await tap('#practiceSandboxToggle');assert.equal(await page.locator('[data-sandbox-tab="engineer"]').count(),0);assert.equal(await page.locator('[data-sandbox-tab]').count(),3);await tap('#practiceSandboxClose');
 await page.evaluate(()=>window.start('dorm','ghost','runner',1));await tap('#practiceSandboxToggle');await tap('[data-sandbox-tab="engineer"]');await btn('เพิ่มบอทอีธาน').tap();assert((await page.evaluate(()=>window.read())).view.hasEngineer);
 assert.deepEqual(errors,[]);console.log('PASS role-specific tab, true engineer bot, touch layout, no browser errors');
}finally{await browser.close();}
