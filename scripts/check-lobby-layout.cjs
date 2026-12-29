// Optional browser smoke test; requires Playwright in the test environment.
// Set GAME_URL to the local preview (with room signaling) or an authorized server.
// CHROMIUM_EXECUTABLE/CHROMIUM_ARGS may select the environment's installed browser.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const output=process.env.SCREENSHOT_DIR;if(output)fs.mkdirSync(output,{recursive:true});
if(!process.env.GAME_URL)throw Error('Provide GAME_URL explicitly to create disposable test rooms.');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
try{for(const vp of [{width:568,height:320},{width:760,height:428},{width:390,height:844},{width:1280,height:720}]){
 const mobile=vp.width<1000,p=await b.newPage({viewport:vp,hasTouch:mobile,isMobile:mobile});const errors=[];p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const click=async l=>mobile?l.tap():l.click(), button=p.locator('#lobbyDifficulty');
 await p.goto(process.env.GAME_URL,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.querySelector('#loading').hidden,null,{timeout:40000});
 if(await p.locator('#enter').isVisible())await click(p.locator('#enter'));
 await click(p.locator('#multi'));await p.locator('#playerName').fill('ทดสอบความยาก');await click(p.locator('#host'));await p.locator('#room').waitFor({state:'visible',timeout:40000});
 assert.equal(await button.count(),1);assert.equal(await p.locator('#difficultyLabel').innerText(),'ความยาก :');assert.equal(await button.innerText(),'ปกติ');assert(await button.isEnabled());
 const getRects=()=>p.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height];};return ['#roster','#roster .seat','#lobbyDifficulty','#start','#roomStatus'].map(rect)});
 const before=await getRects();
 let count=0;
 const stable=async()=>{const after=await getRects();for(let i=0;i<before.length;i++)for(let j=0;j<4;j++)assert(Math.abs(before[i][j]-after[i][j])<.6,JSON.stringify({vp,i,j,before,after}));count++;};
 const changeLevel=async(name,level)=>{await click(button);await p.waitForFunction(([name,level])=>{const b=document.querySelector('#lobbyDifficulty');return b.textContent===name&&b.dataset.level===level;},[name,level]);await stable();};
 await changeLevel('ยาก','hard');await changeLevel('ผู้เชี่ยวชาญ','expert');await changeLevel('ง่าย','easy');await changeLevel('ปกติ','normal');
 if(output)await p.screenshot({path:path.join(output,'difficulty-'+vp.width+'x'+vp.height+'-empty.png')});
 const corner=i=>p.locator('#roster .seat').nth(i).locator('.seatAction');
 await click(corner(1));await stable();await click(corner(4));await stable();await click(corner(2));await stable();await click(corner(3));await stable();
 await changeLevel('ยาก','hard');await changeLevel('ผู้เชี่ยวชาญ','expert');await changeLevel('ง่าย','easy');await changeLevel('ปกติ','normal');
 assert(await p.locator('#start').isEnabled());
 if(output)await p.screenshot({path:path.join(output,'difficulty-'+vp.width+'x'+vp.height+'-filled.png')});
 await click(corner(4));await stable();await click(corner(1));await stable();await click(corner(2));await stable();await click(corner(3));await stable();
 assert(await p.locator('#start').isDisabled());
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight));
 assert.deepEqual(errors,[]);console.log('PASS difficulty',vp,'stable states',count,'rects',before);
 await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
