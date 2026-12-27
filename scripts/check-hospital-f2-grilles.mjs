// Check real animated grille transforms, including the other end of the
// duct as seen by a second player. Read-only probe, never in game builds.
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {F2,outlines,hospitalClear} from "../src/hospital-plan.js";
import {newGame} from "../src/game.js";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const edge=outlines[F2],game=newGame([0],{map:"hospital",questEnabled:true});
let checks=0;
for(const [i,[x,z]] of edge.entries()){
  const [u,v]=edge[(i+1)%edge.length],length=Math.hypot(u-x,v-z),samples=Math.ceil(length/.05);
  for(let j=0;j<samples;j++)for(const offset of [-.15,0,.15]){
    const a=x+(u-x)*j/samples-(v-z)*offset/length,b=z+(v-z)*j/samples+(u-x)*offset/length;
    assert(!hospitalClear(a,b,F2,game),"boundary "+i);checks++;
  }
}
const entry=`
import {createScene} from "./src/scene.js";
import {hospitalPlans,hospitalClear,F2} from "./src/hospital-plan.js";
import {newGame,step,stateFor} from "./src/game.js";
window.testGrilles=()=>{
  const scene=createScene(document.querySelector("canvas")),results=[];
  scene.resize(true,"low");
  for(const q of hospitalPlans[F2].ports.filter(q=>q.kind==="vent")){
    const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:8}),p=g.players[0],observer=g.players[1];
    Object.assign(p,{x:q.x,z:q.z,floor:F2});
    Object.assign(observer,{x:q.x-q.dir*1.29,z:q.z,floor:F2});
    if(!hospitalClear(observer.x,observer.z,F2,g))throw Error("observer "+q.name);
    const sample=()=>{
      window.probe=[];
      scene.render(2500+g.elapsedPlay*1000,stateFor(g,1),1,{yaw:-q.dir*Math.PI/2,pitch:-.36,perspective:1,light:true,exposure:1.1,reduceHaunt:true,speakers:[]});
      const read=a=>window.probe.find(b=>b.x===a.x&&b.z===a.z)?.scale;
      if(window.probe.some(b=>b.scale<.99&&!(b.z===q.z&&[q.x,q.mate.x].includes(b.x))))throw Error("unrelated motion");
      return [read(q),read(q.mate)];
    };
    const phases=[sample()];
    step(g,{0:{yaw:-q.dir*Math.PI/2,pitch:0,forward:0,right:0,use:true}},.025);
    if(p.transit?.kind!=="vent")throw Error("entry "+q.name);
    for(let i=1;i<=106;i++){
      step(g,{},.025);
      if([19,53,87,106].includes(i))phases.push(sample());
    }
    if(p.transit||Math.hypot(p.x-q.end.x,p.z-q.end.z)>.0001)throw Error("arrival "+q.name);
    results.push({destination:q.name,x:q.x,z:q.z,phases});
  }
  return results;
};
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:"iife",plugins:[{
  name:"observer",setup(b){b.onLoad({filter:/\/src\/hospital-scene\.js$/},async args=>{
    const source=await readFile(args.path,"utf8"),seam="grille.scale.y=1-open*.91;";
    assert(source.includes(seam));
    return {contents:source.replace(seam,seam+"window.probe.push({x:q.x,z:q.z,scale:+grille.scale.y.toFixed(3)});"),loader:"js"};
  });}
}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:520,height:292}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.setContent('<canvas style="height:100vh;width:100vw"></canvas>');
  await page.addScriptTag({content:js.outputFiles[0].text});
  const results=await page.evaluate(()=>window.testGrilles());
  assert.deepEqual(results.map(r=>r.destination).sort(),["VIP 1","VIP 2","ฆ่าเชื้อ","เวชภัณฑ์"].sort());
  for(const result of results)assert.deepEqual(result.phases,[[1,1],[.09,1],[1,1],[1,.09],[1,1]],result.destination);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({boundaryProbes:checks,edgeCount:edge.length,results,errors},null,2));
}finally{await browser.close();}
