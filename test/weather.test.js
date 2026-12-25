import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { weatherAt, STORM_PERIOD } from "../src/weather.js";
import { buildWing } from "../src/hall.js";
import { wings } from "../src/floor.js";

test("a storm has one short strike per period and one delayed thunder window",()=>{
  assert.deepEqual(weatherAt(0),{flash:0,thunderId:-1});
  for(let i=0;i<12;i++){
    let last=false,flashes=0,thunders=new Set(),firstFlash=-1,firstThunder=-1;
    for(let step=0;step<STORM_PERIOD*100;step++){
      const t=i*STORM_PERIOD+step/100, w=weatherAt(t);
      assert(w.flash>=0&&w.flash<=1);
      if(w.flash>0&&!last){flashes++;firstFlash=t;}
      if(w.thunderId>=0){thunders.add(w.thunderId);if(firstThunder<0)firstThunder=t;}
      last=w.flash>0;
    }
    assert.equal(flashes,1);assert.deepEqual([...thunders],[i]);
    assert(firstThunder-firstFlash>.8);
    assert(firstThunder-firstFlash<1.2);
  }
  assert.deepEqual(weatherAt(NaN),weatherAt(0));
});
test("every ordinary room has a rain pane behind its bars; CCTV keeps its shutter",()=>{
  let panes=0,plates=[];
  for(const floor of [3,2])for(const wing of wings){
    const scene=new T.Group(),rig={lamps:[],hands:[]};
    const b={part(geo,x,y,z,material){if(material==="window"){panes++;assert(Math.abs(x)===6.922);assert.equal(y,1.96);assert.equal(geo.parameters.width,2.9);assert.equal(geo.parameters.height,1.92);}geo.dispose();},box(){},wire(){},finish(){}};
    buildWing(wing,scene,b,()=>null,(text,bg,fg,lit)=>{if(/^\d{3}$/.test(text))plates.push({text,lit});return {};},floor,()=>b,rig);
  }
  assert.equal(panes,23);
  assert.equal(plates.length,24);
  assert(plates.every(p=>!p.lit));
});
