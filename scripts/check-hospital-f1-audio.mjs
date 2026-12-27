// Meter the actual Web Audio master. No microphone or audio capture.
import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const entry=`
import {newGame,step} from "./src/game.js";
import {F1,hospitalPlans} from "./src/hospital-plan.js";
import {escapePlans} from "./src/hospital.js";
import {completeCaseFixture} from "./test/hospital-case-fixture.js";
import {hospitalAudio} from "./src/hospital-sound.js";
import {createAudioEngine} from "./src/audio.js";
window.check=async()=>{
  let meter,ctx;
  class Observed extends AudioContext{
    createGain(){
      const node=super.createGain();
      if(!meter){ctx=this;meter=this.createAnalyser();meter.fftSize=2048;node.connect(meter);}
      return node;
    }
  }
  const engine=createAudioEngine({win:{AudioContext:Observed,navigator:window.navigator}});
  engine.setMusic(0);engine.unlock();await ctx.resume();
  const sample=async()=>{
    await new Promise(resolve=>setTimeout(resolve,135));
    const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);
    return Math.max(...data.map(Math.abs));
  };
  const result={sampleRate:ctx.sampleRate,silence:await sample(),cues:[]};
  for(const index of [0,1,2]){
    const g=newGame([0],{map:"hospital",ghostSlot:8,questEnabled:true}),p=g.players[0],h=g.hospital;
    const q=index===2?hospitalPlans[F1].spots.find(s=>s.kind==="push"):escapePlans[index].exit;
    Object.assign(p,{x:q.x,z:q.z,floor:F1});
    const cues=[],state={next:Infinity},on=()=>hospitalAudio(g,p,0,h.liftClock*1000,state,(kind,cue)=>cues.push({kind,cue}));
    // Only older snapshots emit gate motors here. Current games play
    // opening audio separately, so check they emit no duplicate as well.
    if(index<2){
      on();
      completeCaseFixture(h);h.routes=[index];h.routeProgress={[index]:4};h.routeReadyAt={[index]:escapePlans[index].wait};
      h.liftClock=escapePlans[index].wait/2;on();
      h.liftClock=escapePlans[index].wait;on();
      if(cues.length)throw Error("duplicate gate cue");
      delete g.exitOpenings;delete h.exitOpenings;h.liftClock=0;
    }
    on();
    if(index<2){
      for(const t of [escapePlans[index].wait/2,escapePlans[index].wait]){h.liftClock=t;on();}
    }else{
      step(g,{0:{use:true,yaw:0,pitch:0,forward:0,right:0}},.025);on();
    }
    for(const {kind,cue} of cues){
      engine.hospitalSound(kind,cue);const peak=await sample();
      engine.stopHospitalSounds();
      result.cues.push({index,kind,peak,stopped:await sample()});
    }
  }
  engine.enable(false);
  engine.hospitalSound("motor",{at:[1,0,1],gain:1});result.muted=await sample();
  await ctx.close();return result;
};
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,
  args:["--autoplay-policy=no-user-gesture-required"]});
try{
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  await page.addScriptTag({content:js.outputFiles[0].text});
  const result=await page.evaluate(()=>window.check());
  console.log(JSON.stringify({...result,errors}));
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.cues.map(c=>c.kind),["motor","metal","motor","metal","push"]);
  assert(result.cues.every(c=>c.peak>0&&c.stopped===0)&&!result.muted&&!result.silence);
}finally{await browser.close();}
