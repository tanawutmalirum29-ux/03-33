// Browser layout regression. Run against an isolated local Worker with signaling.
// Optional PLAYWRIGHT_MODULE, CHROMIUM_EXECUTABLE, CHROMIUM_ARGS, SCREENSHOT_DIR.
// Actual browser touch events must reach the controls without auto-scrolling.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs");
const output=process.env.SCREENSHOT_DIR;if(output)fs.mkdirSync(output,{recursive:true});
(async()=>{
let browser;
try{
const url=process.env.GAME_URL; if(!url)throw Error("Provide GAME_URL for a disposable room test server");
browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]"),headless:true});
const sizes=process.env.SCREEN_SIZES?JSON.parse(process.env.SCREEN_SIZES):[[320,568],[360,713],[375,667],[390,844],[568,320],[667,375],[844,390],[760,428],[1024,600],[1024,768],[768,1024],[1280,720],[1920,1080]];
for(const [w,h] of sizes){
 const mobile=Math.min(w,h)<600||h>w, p=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile});p.setDefaultTimeout(14000);const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
 await p.addInitScript(()=>{window.__copies=[];window.__shares=[];Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async x=>window.__copies.push(x)}});Object.defineProperty(navigator,"share",{configurable:true,value:async x=>window.__shares.push(x)});});
 await p.goto(url,{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>document.querySelector('#loading').hidden,null,{timeout:45000});
 async function fit(sel){const loc=p.locator(sel).first();assert(await loc.isVisible(),sel+" invisible");const check=await loc.evaluate(el=>{let r=el.getBoundingClientRect(),b=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {r:[r.x,r.y,r.width,r.height],hit:!!b&&(b===el||el.contains(b)),inViewport:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,blocked:b?.id||b?.className||b?.tagName}});assert(check.hit&&check.inViewport,JSON.stringify({w,h,sel,...check}));return loc;}
 async function press(sel){const loc=await fit(sel);mobile?await loc.tap():await loc.click();}
 if(await p.locator('#entry').isVisible())await press('#enter');
 for(const s of ['#wide','#sound','#settings','#solo','#multi','#how'])await fit(s);
 await press('#sound');await press('#sound');await press('#settings');
 // All options are in view at ordinary phone sizes. On tiny screens the test
 // also proves guide-modal swipes without Playwright's auto-scroll.
 for(const s of ['#soloLevel','#quality','#sensitivity','#brightness','#reduceHaunt','#audio','#musicVolume','#testAudio'])await fit(s);
 await press('#quality');await press('#choiceList button[value="low"]');await press('#back');
 await press('#solo');for(const s of ['#soloJob','#soloGhost','#soloHumanPerk','#difficulty','#openPractice','#play'])await fit(s);
 await press('#openPractice');for(const s of ['#practiceJob','#practiceHumanPerk','#practiceGhost','#practicePlay'])await fit(s);
 await press('#back');await press('#back');
 await press('#how');
 if(mobile){
  const c=await p.context().newCDPSession(p);const box=await p.locator('#box').boundingBox();const turned=await p.evaluate(()=>document.documentElement.classList.contains('turned'));let x=box.x+box.width*.64,y=box.y+box.height*.72;const before=await p.locator('#box').evaluate(e=>e.scrollTop);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=7;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(turned?i*8:0),y:y+(turned?0:-i*12)}]})}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const after=await p.locator('#box').evaluate(e=>e.scrollTop);assert(after>before,'manual swipe must scroll '+w+'x'+h);await p.locator('#box').evaluate(e=>e.scrollTop=0);await c.detach();
 }
 await press('#back');await press('#multi');for(const s of ['#back','#playerName','#host','#code','#join button'])await fit(s);
 if(output)await p.screenshot({path:path.join(output,'friends-'+w+'x'+h+'.png')});
 await p.locator('#playerName').fill('QA-'+w);await press('#host');await p.locator('#room').waitFor({state:'visible',timeout:25000});
 for(const s of ['#copy','#copyInvite','#shareInvite','#roomName','#rename button','#lobbyDifficulty','#leave','#start'])await fit(s);
 await press('#copy');await press('#copyInvite');await press('#shareInvite');assert.equal(await p.evaluate(()=>window.__copies.length),2);assert.equal(await p.evaluate(()=>window.__shares.length),1);
 const before=await p.locator('#roster').boundingBox();
 await press('#lobbyDifficulty');await press('#lobbyDifficulty');await press('#lobbyDifficulty');
 for(const i of [1,2,3,4])await press('.seat[data-index="'+i+'"] .seatAction');
 assert(await p.locator('#start').isEnabled());const after=await p.locator('#roster').boundingBox();assert(Math.abs(before.width-after.width)<1&&Math.abs(before.height-after.height)<1,'roster moved '+JSON.stringify({before,after,w,h}));
 await press('.seat[data-index="0"] .seatSelect');await p.locator('#choiceList button[value="guard"]').click();await press('#choiceList .characterConfirm');await press('.seat[data-index="0"] .seatPerk');await press('#choiceList .perkGrid button[value="endurance"]');await press('#choiceList .perkConfirm');
 await press('.seat[data-index="4"] .seatSelect');await p.locator('#choiceList button[value="doll"]').click();await press('#choiceList .characterConfirm');
 if(output)await p.screenshot({path:path.join(output,'lobby-'+w+'x'+h+'.png')});
 await press('.seat[data-index="1"] .seatAction');await press('#leave');assert(await p.locator('#panels').isHidden());
 assert.deepEqual(errors,[]);console.log('PASS all controls',w,h);await p.close();
}
}finally{await browser?.close();}

})().catch(e=>{console.error(e);process.exitCode=1;});
