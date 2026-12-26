// Meter the actual Web Audio master. No microphone or audio capture.
import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const entry=`
import {newGame} from "./src/game.js";
import {F2,hospitalPlans} from "./src/hospital-plan.js";
import {toggleHospitalDoor} from "./src/hospital.js";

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
  const plan=hospitalPlans[F2];
  for(const index of [0,4,7,35]){
    const g=newGame([0],{map:"hospital",ghostSlot:8,questEnabled:true}),p=g.players[0],r=plan.rooms[index];
    const source=r.bedsideBell?.contact||plan.props.find(v=>v.roomName===r.name&&["intercom","critical"].includes(v.model));
    Object.assign(p,r.bedsideBell?.station||r.station);
    const cues=[],state={};
    // Select the closest ambient source deterministically, then shut the room.
    const random=Math.random;
    try{
      Math.random=()=>0;
      hospitalAudio(g,p,0,1000,state,(kind,cue)=>cues.push({kind,cue}));
    }finally{Math.random=random;}
    if(cues[0]?.cue.q.x!==source.x||cues[0]?.cue.q.z!==source.z)throw Error("source "+r.code);
    Object.assign(p,r.entry);
    if(!toggleHospitalDoor(g,p,r.doors[0]))throw Error("door "+r.code);
    hospitalAudio(g,p,0,1100,state,(kind,cue)=>cues.push({kind,cue}));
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
  assert.deepEqual(result.cues.map(c=>c.kind),["pulse","door","call","door","call","door","call","door"]);
  assert(result.cues.every(c=>c.peak>0&&c.stopped===0)&&!result.muted&&!result.silence);
}finally{await browser.close();}
