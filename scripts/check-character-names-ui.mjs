// Production picker/lobby/results components, real role/room/game state,
// actual portrait assets, no costly world renderer or external room.
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import {build} from 'esbuild';
import {CHARACTER_NAMES} from '../src/character-names.js';import {jobs,ghosts} from '../src/abilities.js';import {ROLE_PORTRAITS} from '../src/role-portrait-assets.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');const folder=await fs.mkdtemp(path.join(os.tmpdir(),'0333-character-names-'));
const output=process.env.SCREENSHOT_DIR;if(output)await fs.mkdir(output,{recursive:true});
try{
 const html=(await fs.readFile('public/index.html','utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link[^>]*>/gi,'');
 const portraits=Object.fromEntries(await Promise.all(Object.entries(ROLE_PORTRAITS).map(async ([key,file])=>[key,'data:image/webp;base64,'+(await fs.readFile('public/'+file)).toString('base64')])));
 const bundle=await build({stdin:{contents:`
 import {jobs,ghosts} from './abilities.js';
 import {syncCharacterNameLabels} from './character-names.js';
 const ROLE_PORTRAITS=${JSON.stringify(portraits)};
 import {setupPanels,setChoice,showPanel,hidePopup,chooseCharacterPopup} from './panels.js';
 import {createRoom,chooseAbilities,addBot,chooseBotCareer,addGhostBot} from './room.js';
 import {renderRoom} from './lobby-ui.js';
 import {newGame} from './game.js';
 import {practiceOptions} from './practice.js';
 import {finishRound} from './round-outcome.js';
 import {renderRoundSummary} from './round-summary-ui.js';
 const $=id=>document.getElementById(id);
 syncCharacterNameLabels(document);for(const id of ['entry','loading','hud'])$(id).hidden=true;
 setupPanels(()=>{});
 const items=data=>Object.entries(data).map(([key,row])=>({key,name:row.name,skill:row.skill,detail:row.detail,image:ROLE_PORTRAITS[key]}));
 const portraits={humans:ROLE_PORTRAITS,ghosts:ROLE_PORTRAITS};
 function section(id){for(const e of $('box').querySelectorAll(':scope > section'))e.hidden=e.id!==id;showPanel(id);}
 window.openPicker=(kind)=>{
  section('prepare');const human=kind==='human',id=human?'soloJob':'soloGhost',data=human?jobs:ghosts,key=Object.keys(data)[0];setChoice(id,key);
  chooseCharacterPopup($(id),'เลือกตัวละคร',items(data),key,next=>setChoice(id,next));
 };
 window.confirmLabel=kind=>$(kind==='human'?'soloJob':'soloGhost').textContent;
 window.lobbyRole=(job,type)=>{
  const room=createRoom('normal','วุฒิ','dorm');chooseAbilities(room,0,job,null);addBot(room);chooseBotCareer(room,0,room.botSlots[0],'magician');addGhostBot(room);chooseAbilities(room,0,null,type,8);
  section('room');renderRoom(room,0,false,portraits);
  return [...$('roster').querySelectorAll('.seat.present')].map(e=>({role:e.querySelector('.role').textContent,name:e.querySelector('.name span').textContent}));
 };
 window.resultRole=(job,type)=>{
  const g=newGame([0],{map:'dorm',dormV2:true,careers:{0:job},names:{0:'วุฒิ'},ghostType:type});finishRound(g,'lost','timeout');
  section('finish');renderRoundSummary($('roundSummary'),g,0,portraits);
  return [...$('roundSummary').querySelectorAll('.roundActorRole')].map(e=>e.textContent);
 };
 window.practiceRole=(job,type)=>{const config=practiceOptions({job,ghostType:type});return {job:jobs[config.job].name,ghost:ghosts[config.ghostType].name};};
 `,resolveDir:path.resolve('src')},bundle:true,write:false,format:'iife'});
 console.log('BUNDLE_READY');const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:JSON.parse(process.env.CHROMIUM_ARGS||'[]'),headless:true});
 try{
  console.log('BROWSER_READY');const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true,deviceScaleFactor:1});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(html,{waitUntil:'domcontentloaded'});await page.addStyleTag({content:await fs.readFile('public/style.css','utf8')});await page.addScriptTag({content:bundle.outputFiles[0].text});console.log('COMPONENT_READY');
  for(const [width,height] of [[568,320],[1024,768]]){
   await page.setViewportSize({width,height});
   for(const [kind,data] of [['human',jobs],['ghost',ghosts]]){
    await page.evaluate(k=>window.openPicker(k),kind);
    assert.equal(await page.locator('.characterTile').count(),Object.keys(data).length);
    const picked=await page.evaluate(ids=>ids.map(id=>{
     const button=document.querySelector('.characterTile[value="'+id+'"]');button.click();
     const description=document.querySelector('.characterDetail p');
     if(description.scrollHeight>description.clientHeight+1 || description.scrollWidth>description.clientWidth+1)
       throw Error(id+' skill description overflows at '+innerWidth+'x'+innerHeight);
     return [description.textContent,document.querySelector('.characterDetail b').textContent,button.getAttribute('aria-label'),document.querySelector('.characterSkill').textContent];
    }),Object.keys(data));
    assert.deepEqual(picked,Object.keys(data).map(id=>[data[id].detail,CHARACTER_NAMES[id].th,CHARACTER_NAMES[id].th+' · '+data[id].skill,data[id].skill]));
    const layout=await page.evaluate(()=>{const card=document.querySelector('#popupCard'),r=card.getBoundingClientRect(),title=document.querySelector('.characterDetail b');return {inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,overflow:card.scrollWidth-card.clientWidth,title:title.scrollWidth-title.clientWidth,portraits:[...document.querySelectorAll('.characterTile img')].every(img=>img.naturalWidth>0)};});
    assert(layout.inside&&layout.overflow<=1&&layout.title<=1&&layout.portraits,JSON.stringify(layout));
    if(output)await page.screenshot({path:path.join(output,kind+'-'+width+'x'+height+'.png')});
    await page.locator('.characterConfirm').tap();assert.equal(await page.evaluate(k=>window.confirmLabel(k),kind),CHARACTER_NAMES[Object.keys(data).at(-1)].th);
   }
   console.log('PASS actual picker',width,height,'all Thai names, skill descriptions, portrait assets and layout');
  }
  for(const [job,type] of [['engineer','shadow'],['runner','warden'],['medic','cursedDoll'],['blind','blackout'],['psychologist','doll']]){
   const expected=[CHARACTER_NAMES[job].th,CHARACTER_NAMES[type].th];
   const lobby=await page.evaluate(([j,t])=>window.lobbyRole(j,t),[job,type]);assert.deepEqual(lobby.map(q=>q.role),[expected[0],CHARACTER_NAMES.magician.th,expected[1]]);assert.equal(lobby[0].name,'วุฒิ');
   const result=await page.evaluate(([j,t])=>window.resultRole(j,t),[job,type]);assert.deepEqual(result,expected);
   assert.deepEqual(await page.evaluate(([j,t])=>window.practiceRole(j,t),[job,type]),{job:expected[0],ghost:expected[1]});
  }
  assert.deepEqual(errors,[]);console.log('PASS real lobby bot/host/hunter cards, actual round outcomes and practice config labels; nickname unchanged');
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
