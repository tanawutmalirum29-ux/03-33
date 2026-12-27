// Browser Web Audio engine evidence: real AudioContext graph and analyser,
// not microphone/speaker or native-mobile/WAN validation.
import assert from "node:assert/strict";
import path from "node:path";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const result=await build({stdin:{contents:`
import {createAudioEngine} from './audio.js';
import {heartbeatBpm} from './heartbeat.js';
const Native=window.AudioContext;
let context,analyzer,oscillators=[],pans=[];
class MeasuredAudio extends Native{
 constructor(){super();context=this;this.gainCount=0;}
 createGain(){const g=super.createGain();if(++this.gainCount===3){analyzer=this.createAnalyser();analyzer.fftSize=1024;g.connect(analyzer);}return g;}
 createOscillator(){const source=super.createOscillator(),start=source.start.bind(source);source.start=(at)=>{oscillators.push(at);return start(at);};return source;}
 createStereoPanner(){const p=super.createStereoPanner();pans.push(p);return p;}
}
const engine=createAudioEngine({win:{AudioContext:MeasuredAudio,addEventListener:(...a)=>window.addEventListener(...a),navigator},doc:document,now:()=>performance.now()});
document.querySelector('button').onclick=()=>{engine.install();engine.unlock();};
window.ready=()=>engine.outputState();
window.measure=async(fear,duration=1800)=>{
 engine.silenceEffects();engine.setHeartbeat(0,0);
 const start=performance.now(),before=oscillators.length,buf=new Float32Array(1024);
 let max=0;
 await new Promise(resolve=>{function frame(now){const secs=(now-start)/1000;engine.setHeartbeat(fear,secs*heartbeatBpm(fear)/60%1);analyzer.getFloatTimeDomainData(buf);max=Math.max(max,Math.sqrt(buf.reduce((sum,v)=>sum+v*v,0)/buf.length));if(now-start>=duration)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});
 engine.setHeartbeat(0,0);
 return {fear,bpm:heartbeatBpm(fear),pulses:oscillators.length-before,rms:max,context:context.state};
};
window.measureRemote=async()=>{
 engine.silenceEffects();const before=oscillators.length,count=pans.length;engine.heardSound('heartbeat',.5,-.75,125);
 await new Promise(r=>setTimeout(r,350));return {oscillators:oscillators.length-before,pans:pans.slice(count).map(p=>p.pan.value)};
};`,resolveDir:path.resolve("src")},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[],headless:true,timeout:20000});
try{
 const page=await browser.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent("<button>เริ่มเสียง</button>");await page.addScriptTag({content:result.outputFiles[0].text});await page.locator("button").click();await page.waitForFunction(()=>window.ready()==="ready");
 const rows=[];for(const fear of [0,.25,.5,.75,1])rows.push(await page.evaluate(fear=>window.measure(fear),fear));
 console.log(JSON.stringify(rows,null,2));assert.equal(rows[0].pulses,0);assert(rows[0].rms<1e-5);for(const row of rows.slice(1))assert(row.rms>0&&row.pulses>0);
 assert(rows[4].rms>rows[1].rms&&rows[4].pulses>rows[1].pulses);
 const remote=await page.evaluate(()=>window.measureRemote());console.log("remote",remote);assert.equal(remote.oscillators,2);assert(remote.pans.length>=2&&remote.pans.every(x=>x===-.75));assert.deepEqual(errors,[]);
 console.log("PASS real Web Audio analyser and spatial lub-dub");
}finally{await browser.close();}
