// Meter the actual Web Audio master. No microphone or audio capture.
import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const entry=`
import {newGame} from "./src/game.js";
import {ROOF,hospitalPlans,pad} from "./src/hospital-plan.js";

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
  const plan=hospitalPlans[ROOF];
  for(const [index,model] of [[0,"dispatch"],[2,"pumpPair"],[3,"diesel"],[5,"airHandler"],[6,"pumpPair"],[9,"pad"]]){
    const g=newGame([0],{map:"hospital",ghostSlot:8,questEnabled:true}),p=g.players[0],r=plan.rooms[index];
    const source=r?plan.props.find(v=>v.roomName===r.name&&v.model===model):pad;
    Object.assign(p,r?.spawn??pad);
    const random=Math.random;
    const nearest=()=>{
      const list=[];
      hospitalAudio(g,p,0,1000,{},(kind,cue)=>list.push({kind,cue}));
      return list[0];
    };
    let sound;
    try{
      Math.random=()=>0;
      if(model==="diesel"){
        if(nearest()?.kind==="motor")throw Error("unpowered diesel");
        g.hospital.log.push([7,0]);
      }
      sound=nearest();
    }finally{Math.random=random;}
    if(!sound||Math.abs(sound.cue.q.x-source.x)>(source.w??0)/2+.04||sound.cue.q.z!==source.z)throw Error("unexpected nearest source "+model+" "+sound?.kind);
    const {kind,cue}=sound;
    engine.hospitalSound(kind,cue);const peak=await sample();
    engine.stopHospitalSounds();
    result.cues.push({index,kind,gain:cue.gain,peak,stopped:await sample()});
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
  assert.deepEqual(result.cues.map(c=>c.kind),["radio","pump","motor","fan","pump","wind"]);
  assert(result.cues.every(c=>c.peak>0&&c.stopped===0)&&!result.muted&&!result.silence);
}finally{await browser.close();}
