// Isolated rendering of the shipped journal with a real RF actor. Full app
// navigation is tested separately by check-hospital-full-ui.mjs.
import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const out=process.argv[2];await mkdir(out,{recursive:true});
const html=await readFile("public/index.html","utf8"),style=await readFile("public/style.css","utf8");
const entry=`
import {newGame} from "./src/game.js";
import {hospitalPlans,ROOF,hospitalLocation,hospitalStationLabel} from "./src/hospital-plan.js";
import {updateJournal} from "./src/journal.js";
import {hospitalQuestOverview} from "./src/hospital.js";
const g=newGame([0],{map:"hospital",questEnabled:true,ghostSlot:8}),p=g.players[0];
const plan=hospitalPlans[ROOF];
Object.assign(p,{x:2,z:1,floor:ROOF});
updateJournal(g,0,0,true);
window.codes=plan.rooms.map(r=>[r.code,hospitalLocation(r.spawn),hospitalStationLabel(r.station)]);
window.tasks=hospitalQuestOverview(g).filter(t=>t.floor===ROOF).map(t=>hospitalStationLabel(t));
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
  for(const [width,height] of [[1024,576],[844,390],[390,844]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    const section=html.match(/<section id="paused"[\s\S]+?<\/section>/)[0].replace('id="paused" hidden','id="paused"');
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+style+'</style><div id="panels">'+section+'</div>');
    await page.addScriptTag({content:js.outputFiles[0].text});
    assert.deepEqual(errors,[]);
    const code=await page.evaluate(()=>window.codes),tasks=await page.evaluate(()=>window.tasks);
    const texts=await page.locator("#plan text").allTextContents();
    for(const [key,hud,station] of code){
      assert(texts.includes(key)&&hud===station&&hud.startsWith(key+" · "));
    }
    assert.equal(code.length,9);
    assert(tasks.length>=8&&tasks.every(t=>/^RF-00[1-9]/.test(t)||t==="ลาน ฮ."));
    const bounds=await page.locator("#plan").boundingBox();assert(bounds.width>0&&bounds.height>0);
    await page.screenshot({path:out+"/"+width+"x"+height+"-rf.png"});
    console.log(JSON.stringify({width,height,bounds,code,tasks,errors}));
    await page.close();
  }
}finally{await browser.close();}
