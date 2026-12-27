// Local end-to-end check. Only this in-memory bundle has QA hooks. The real
// client, Room Durable Object and WebRTC connections deliver the results.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {workerBuild,workerRuntime} from "./worker-runtime.mjs";
import {checkResultCards} from "./team-layout.mjs";
import {roundRanking} from "../src/round-ranking.js";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const out=process.env.SCREENSHOT_DIR;
if(out)await fs.mkdir(out,{recursive:true});
const capture=async(p,name)=>{if(out)await p.screenshot({animations:"disabled",path:path.join(out,name+".png")});};
const survey=JSON.parse(await fs.readFile("docs/qa/individual-round-score/survey-94.json","utf8"));
const source=await fs.readFile("src/main.js","utf8");
// For software-rendered CI, stop redrawing the *background* after its first
// frame. Keep resize, the complete game loop, signal traffic and DOM active.
const entry=process.env.QA_FULL_RENDER?source:source.replace("const rendered=scene.render(","const rendered=$('loading').hidden||scene.render(");
const hooks=`
import {beginOsmanCapture as qaCapture,resetOsmanCooldown as qaResetPhoto} from "./osman-world.js";
import {beamCanStun as qaBeam} from "./game.js";
import {tickBeamStop as qaShine} from "./light-rules.js";
import {scoreSnapshot as qaFacts} from "./score-system.js";
import {beginAttack as qaAttack,attackYaw as qaYaw} from "./ghost-combat.js";
let oldChannel;
window.qa={
  get g(){return game},get lobby(){return lobby},get me(){return me},
  disconnect(){oldChannel=lobby.connected()[0].channel;oldChannel.close()},
  returned(){const peer=lobby.connected()[0];return peer&&peer.channel!==oldChannel&&peer.channel.readyState==="open"},
  shine(slot){
    const p=game.players[slot],h=game.ghost;
    Object.assign(p,{light:true,yaw:0,pitch:0});
    Object.assign(h,{active:true,delay:0,stunRest:0,stun:0,beamRest:0,frozen:false,x:p.x,z:p.z,floor:p.floor});
    if(!qaBeam(game,p))throw Error("no line of sight");
    for(let i=0;i<80;i++)qaShine(game,.025,q=>qaBeam(game,q));
    p.light=false;
    return qaFacts(game,p);
  },
  strike(){
    const p=game.players[0],h=game.partner;
    Object.assign(h,{active:true,delay:0,stun:0,frozen:false,x:p.x,z:p.z-.5,floor:p.floor,victim:null,windup:0,attack:null});
    h.yaw=qaYaw(h,p);
    if(!qaAttack(h))throw Error("attack unavailable");
    h.attack.remaining=.01;
    step(game,{0:{yaw:0,pitch:0,forward:0,right:0}},.025);
    return qaFacts(game,h);
  },
  photo(){
    const {owner,cameras}=osmanState(game);
    const camera=cameras.find(c=>c.floor!==game.players[0].floor);
    const {x,z,floor,yaw}=cameraControl(camera);
    Object.assign(owner,{x,z,floor,yaw,active:true,wakeRemaining:0,skillLock:0});
    qaResetPhoto(game,owner);
    return qaCapture(game,owner,camera.id);
  },
  expire(){game.seconds=.01},
  skip(){if(playing())finishFilm()},
  replay(sample){
    const world=newGame(sample.survivors.map(p=>p.slot),{dormV2:true});
    begin(world,0);
    world.roundOutcome={...sample,total:sample.count};
    world.result=sample.mechanicalResult;world.lossReason=sample.reason;
    world.seconds-=sample.clockUsed;
    finishFilm();
  },
  get firstFacts(){return qaFacts(game,game.players[0])}
};
`;
const app=(await build({stdin:{contents:entry+hooks,resolveDir:path.resolve("src")},bundle:true,format:"iife",write:false})).outputFiles[0].text;
const worker=(await build({entryPoints:["worker/rooms.js"],...workerBuild})).outputFiles[0].text;
const script=worker.replace("fetch(request, env) {","fetch(request, env) { if(!new URL(request.url).pathname.startsWith('/signal/'))return env.TEST_ASSETS.fetch(request);");
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script,...workerRuntime,port:0,host:"127.0.0.1",
  bindings:{LIVE_ROOMS:"1",SHARED_RELAY:"1"},serviceBindings:{TEST_ASSETS:async req=>{
    const pathname=new URL(req.url).pathname;
    if(pathname==="/game.js")return new Response(app,{headers:{"content-type":"text/javascript"}});
    const file=pathname==="/"?"/index.html":pathname;
    const type={".html":"text/html",".css":"text/css",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".ico":"image/x-icon"}[path.extname(file)];
    if(type)try{return new Response(await fs.readFile("public"+file),{headers:{"content-type":type}});}catch{}
    return new Response("missing",{status:404});
  }}
}));
let browser, url;
const errors=[];
async function open(width,height){
  const mobile=height<600;
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage();
  page.setDefaultTimeout(45000);
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  await page.goto(url);
  await page.waitForFunction(()=>window.qa&&document.querySelector("#loading").hidden);
  if(await page.locator("#enter").isVisible())await page.locator("#enter").click();
  return page;
}
async function click(p,selector){
  const item=p.locator(selector).first();
  if(p.viewportSize().height<600)await item.tap();else await item.click();
}
const canvas=p=>p.locator("#world").boundingBox();
const terminal=p=>p.waitForFunction(()=>!document.querySelector("#roundSummary").hidden);
const values=p=>p.locator(".roundPoints").evaluateAll(nodes=>nodes.map(n=>Number(n.textContent.replaceAll(",",""))));
async function inspect(p,name,team){
  const before=await canvas(p);
  const scroll=()=>p.locator(".roundTeamGrid").evaluateAll(nodes=>nodes.map(n=>n.scrollTop));
  const start=await scroll();
  await click(p,'.roundTeam[data-team="'+team+'"] .roundActor');
  await p.locator(".scoreDetail").waitFor();
  const state=await p.evaluate(()=>{
    const list=document.querySelector(".scoreScroll"), popup=document.querySelector("#popupCard");
    const points=el=>Number(el.textContent.replace(/[^0-9]/g,""));
    const rows=[...list.querySelectorAll("dd")].map(points);
    const identity=document.querySelector(".scoreIdentity");
    return {total:points(identity.querySelector("strong")),rows,
      fits:popup.scrollHeight<=popup.clientHeight+1&&popup.scrollWidth<=popup.clientWidth+1&&list.scrollWidth<=list.clientWidth+1};
  });
  assert(state.fits,JSON.stringify(state));
  assert.equal(state.rows.length,team==="hunter"?6:10);
  assert.equal(state.rows.reduce((a,b)=>a+b,0),state.total);
  await capture(p,name);
  const complete=await p.locator(".scoreScroll").evaluate(e=>{
    e.scrollTop=e.scrollHeight;
    return e.scrollTop+e.clientHeight>=e.scrollHeight-1;
  });
  assert(complete,"must be able to read the final category");
  assert.deepEqual(await canvas(p),before);
  await click(p,"#popupBack");
  assert.deepEqual(await scroll(),start);
  assert.equal(await p.locator("#scoreContent > *").count(),0);
}
async function surveyCheck(p){
  const size=p.viewportSize().width;
  await p.evaluate(s=>qa.replay(s),survey);
  await terminal(p);
  const r=roundRanking(survey);
  assert.deepEqual(await values(p),[...r.survivors,...r.hunters].map(e=>e.total));
  assert.equal(await p.locator(".roundMvp").count(),2);
  assert.equal(await p.locator(".roundActor[data-status=dead]").count(),8);
  await checkResultCards(p);
  await capture(p,"survey-"+size);
  await inspect(p,"breakdown-"+size,"survivors");
  await inspect(p,"hunt-"+size,"hunter");
  await click(p,".honorButton");
  assert.deepEqual(await p.locator(".honorList .scoreHonor span").allTextContents(),r.awards.map(a=>a.label));
  await capture(p,"awards-"+size);
  await p.keyboard.press("Escape");
  await click(p,"#homeButton");
  const old=structuredClone(survey);
  for(const p of [...old.survivors,...old.hunters]){delete p.score;delete p.performance;}
  await p.evaluate(s=>qa.replay(s),old);
  assert.equal(await p.locator(".scoreMissing").count(),10);
  assert.equal(await p.locator(".roundPoints,.roundMvp,.honorButton").count(),0);
  await click(p,"#homeButton");
  console.log("survey, detail, awards, legacy OK",size);
}
async function solo(p){
  const size=p.viewportSize().width;
  await click(p,"#solo");await click(p,"#soloPair");await click(p,"#play");
  await p.evaluate(()=>qa.skip());
  assert.equal(await p.evaluate(()=>qa.shine(0).stop),1);
  await p.evaluate(()=>qa.expire());
  await p.waitForFunction(()=>qa.g.result);
  await p.evaluate(()=>qa.skip());
  await terminal(p);
  assert.equal(await p.locator(".roundTeam[data-team=hunter] .roundActor").count(),2);
  assert.equal((await values(p))[0],60);
  await inspect(p,"solo-"+size,"survivors");
  await click(p,"#retry");
  assert.equal(await p.locator(".roundPoints,.honorButton").count(),0);
  assert.deepEqual(await p.evaluate(()=>qa.firstFacts),{});
  await p.evaluate(()=>{qa.skip();qa.expire()});
  await p.waitForFunction(()=>qa.g.result);
  await p.evaluate(()=>qa.skip());
  await terminal(p);
  assert.equal((await values(p))[0],0);
  assert.equal(await p.locator(".roundMvp").count(),0);
  await click(p,"#homeButton");
  assert.equal(await p.locator(".roundActor").count(),0);
  console.log("solo, retry, exit OK",size);
}
async function join(p,code,name){
  await click(p,"#multi");
  await p.locator("#playerName").fill(name);
  await p.locator("#code").fill(code);await click(p,"#join button");
  await p.locator("#room").waitFor({state:"visible"});
}
async function online(host,guest){
  await click(host,"#multi");await host.locator("#playerName").fill("มาลี");
  await click(host,"#host");await host.locator("#room").waitFor({state:"visible"});
  const code=await host.locator("#number").textContent();
  if(await host.locator("#lobbyMap").getAttribute("data-location")!=="hospital")await click(host,"#lobbyMap");
  await host.waitForFunction(()=>qa.lobby.signalReady&&document.querySelector("#lobbyMap").dataset.location==="hospital");
  console.log("host ready");
  await join(guest,code,"นที");
  const leaving=await open(760,428);
  await join(leaving,code,"ดาว");
  await host.waitForFunction(()=>qa.lobby.connected().length===2);
  for(let i=0;i<2;i++)await click(host,'#ghostSeats .seatAction[data-action=add]');
  await click(host,"#start");
  const all=[host,guest,leaving];
  await Promise.all(all.map(p=>p.waitForFunction(()=>qa.g?.hospital&&qa.g?.partner)));
  const seat=await guest.evaluate(()=>qa.me),gone=await leaving.evaluate(()=>qa.me);
  assert.equal(await host.evaluate(slot=>qa.shine(slot).stop,gone),1);
  assert.equal(await host.evaluate(()=>qa.strike().heartsHit),1);
  console.log("three contexts started, two hunters, live events OK");
  await guest.evaluate(()=>qa.disconnect());
  await guest.waitForFunction(()=>qa.returned());
  assert.equal(await guest.evaluate(()=>qa.me),seat);
  await host.waitForFunction(()=>qa.lobby.connected().length===2);
  await leaving.evaluate(()=>qa.lobby.close());
  await host.waitForFunction(slot=>!qa.g.players[slot],gone);
  await leaving.context().close();
  await host.evaluate(()=>qa.expire());
  await Promise.all([terminal(host),terminal(guest)]);
  const [a,b]=await Promise.all([host,guest].map(p=>p.evaluate(()=>qa.g.roundOutcome)));
  assert.deepEqual(a,b);
  const ranked=roundRanking(a);
  const totals=[...ranked.survivors,...ranked.hunters].map(p=>p.total);
  assert.deepEqual(await values(host),totals);
  assert.deepEqual(await values(guest),totals);
  assert.equal(a.hunters.length,2);
  assert.equal(a.hunters[1].performance.heartsHit,1);
  const departed=a.survivors.find(p=>p.slot===gone);
  assert.equal(departed.status,"disconnected");
  assert.equal(departed.performance.stop,1);
  assert(!a.survivors.find(p=>p.slot===seat).disconnected);
  assert.equal(await guest.locator(".roundSelf .roundActorName").textContent(),"นที");
  for(const p of [host,guest]){
    await capture(p,"online-"+p.viewportSize().width);
    await checkResultCards(p);
    await inspect(p,"online-detail-"+p.viewportSize().width,"hunter");
  }
  console.log("reconnected, permanent departure, identical results",await values(host));
  await click(guest,".roundActor");
  await click(host,"#retry");
  for(const p of [host,guest]){
    await p.locator("#room").waitFor({state:"visible"});
    assert.equal(await p.locator(".roundActor,.honorButton,.scoreDetail").count(),0);
  }
  // Use the ordinary picker for the next round and the actual timed
  // shutter. A photo on its own earns nothing and uses per-viewer frames.
  await click(host,"#ghostSeats .seatSelect");
  await click(host,'#choiceList button[value="osman"]');
  await click(host,"#choiceList .characterConfirm");
  await guest.locator('#ghostSeats img[data-role="osman"]').waitFor();
  await click(host,"#start");
  await Promise.all([host,guest].map(p=>p.waitForFunction(()=>qa.g?.hospital&&!qa.g.result)));
  assert.deepEqual(await host.evaluate(()=>qa.firstFacts),{});
  assert(await host.evaluate(()=>qa.photo()));
  await guest.waitForFunction(()=>qa.g.osman?.portal&&!qa.g.osman.inside);
  assert.equal(await guest.evaluate(()=>qa.g.osman.echoes),undefined);
  console.log("Osman portrait and photo-world projection OK");
  await host.evaluate(()=>qa.expire());
  await Promise.all([terminal(host),terminal(guest)]);
  const next=await host.evaluate(()=>qa.g.roundOutcome);
  assert.deepEqual(next,await guest.evaluate(()=>qa.g.roundOutcome));
  assert.equal(next.hunters[0].type,"osman");
  assert.equal(next.survivors.length,2);
  const nextTotals=await values(guest);
  assert.equal(nextTotals.length,4);
  assert(nextTotals.every(n=>n===0));
  await capture(guest,"osman-568");
  assert.equal(await guest.locator(".roundMvp,.honorButton").count(),0);
  await click(guest,"#homeButton");await click(host,"#homeButton");
  for(const p of [host,guest])assert.equal(await p.locator(".roundPoints").count(),0);
  console.log("online retry and exit OK");
}
try{
  url=(await mf.ready).href;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader"]});
  const desktop=await open(1280,720),mobile=await open(568,320);
  if(!process.env.QA_ONLINE_ONLY)for(const p of [desktop,mobile]){await surveyCheck(p);await solo(p);}
  await online(desktop,mobile);
  assert.deepEqual(errors,[]);
  console.log("SCORED_RESULTS_PASS");
} finally {await browser?.close();await mf.dispose();}
