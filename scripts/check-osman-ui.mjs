// Actual local browser preview entry and practice camera controls; not WAN/iPad.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const pw=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const chromium=pw.chromium||pw.default.chromium;
const bin=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({headless:true,executablePath:bin?await bin.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:bin?bin.args:['--no-sandbox','--enable-unsafe-swiftshader']});
const out=process.argv[2]||'/tmp/osman-ui';await fs.mkdir(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:932,height:430},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message)});
 await page.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?osmanpreview=1',{waitUntil:'domcontentloaded',timeout:120000});
 console.log('loaded');await page.locator('#solo').click({timeout:120000});await page.locator('#openPractice').click();
 await page.locator('[data-practice-side="ghost"]').click();
 await page.locator('#practiceGhost').click();console.log('picker',await page.locator('#choiceList [role=option]').evaluateAll(ls=>ls.map(el=>[el.value,el.getAttribute('aria-label')])));
 await page.locator('#choiceList').getByRole('option',{name:'ออสมัน · โลกภาพถ่าย'}).click();await page.locator('#choiceList').getByRole('button',{name:'ยืนยัน · ออสมัน'}).click();console.log('selected');
 assert.equal(await page.locator('#practiceGhost').innerText(),'ออสมัน');
 await page.locator('[data-practice-map="hospital"]').click();
 await page.locator('#practicePlay').click({timeout:120000});await page.locator('#skill').waitFor({state:'visible',timeout:120000});assert.equal(await page.locator('#osmanStatus').count(),0);console.log('started');
 await page.screenshot({path:path.join(out,'practice.png'),timeout:120000});
 await page.locator('#practiceSandboxToggle').click();await page.locator('[data-sandbox-tab="warp"]').click();console.log('warp',await page.locator('#practiceWarpPoints').innerText());
 const button=page.locator('#practiceWarpPoints').getByRole('button',{name:'หลังกล้อง 1',exact:true});await button.click();console.log('warp result',await page.locator('#practiceSandboxStatus').innerText());await page.locator('#practiceSandboxClose').click();
 await page.waitForFunction(()=>!document.querySelector('#skill').disabled,null,{timeout:25000});console.log('skill ready');
 await page.locator('#skill').tap();await page.waitForFunction(()=>Number(document.querySelector('#charge').textContent)>=58&&Number(document.querySelector('#charge').textContent)<=60&&document.querySelectorAll('#playerRoster .photoRow').length>0,null,{timeout:30000});
 console.log('opened',await page.locator('#charge').innerText());assert.deepEqual(errors,[]);await page.screenshot({path:path.join(out,'world-open.png'),timeout:120000});
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
