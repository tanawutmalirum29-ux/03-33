// Opt-in, local-only Dorm V2 diagnostics. No network, identity, replay input,
// snapshots, room codes or raw coordinates are collected. Measurements are
// completed browser render cadence, CPU submission and three.js resource counts.
const rounded=(v,n=2)=>Number.isFinite(v)?Number(v.toFixed(n)):null;
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:null;
const finite=v=>Number.isFinite(v)?v:null;

export function makeDormPerfRecorder({maxWindows=7200,windowMs=1000}={}){
  let round=0,roundKey,previous=null,current=null,windows=[],checkpoints=[],dropped=0;
  const resource=s=>({drawCalls:finite(s.calls),triangles:finite(s.triangles),geometries:finite(s.geometries),
    textures:finite(s.textures),programs:finite(s.programs),jsHeapBytes:finite(s.jsHeapBytes),width:finite(s.width),height:finite(s.height)});
  function emit(){
    if(!current||!current.frames){current=null;return;}
    const c=current,ms=c.intervals.reduce((a,b)=>a+b,0),r=c.last;
    const avg=(sum,count)=>count?rounded(sum/count):null;
    windows.push({round:c.round,floor:c.floor,quality:c.quality,role:c.role,scene:c.scene,
      elapsedSeconds:rounded((c.end-c.start)/1000,3),renderedFrames:c.frames,
      fps:c.intervals.length&&ms>0?rounded(c.intervals.length*1000/ms):null,
      frameP95Ms:rounded(percentile(c.intervals,.95)),maxFrameMs:rounded(c.intervals.length?Math.max(...c.intervals):null),
      cpuSubmitMeanMs:avg(c.cpu,c.frames),cpuSubmitP95Ms:rounded(percentile(c.cpuSamples,.95)),
      drawCallsMean:avg(c.calls,c.callCount),drawCallsMax:finite(c.callMax),trianglesMean:avg(c.tri,c.triCount),trianglesMax:finite(c.triMax),
      ...r});
    if(windows.length>maxWindows){windows.shift();dropped++;}
    current=null;
  }
  function checkpoint(label,at,s){
    checkpoints.push({round,label,floor:s.floor??null,atMs:rounded(at,1),...resource(s)});
    if(checkpoints.length>160)checkpoints.shift();
  }
  function pause(){emit();previous=null;}
  function record(s){
    const {at,key,floor,quality="unknown",role="survivor",scene="walk",active=false}=s;
    if(!Number.isFinite(at))return;
    if(key!==roundKey){
      pause();roundKey=key;round++;checkpoint("round-start",at,s);
    }
    const lastFloor=previous?.floor;
    if(lastFloor!=null&&floor!==lastFloor){checkpoint("floor-change",at,s);pause();}
    if(!active){if(previous)checkpoint("inactive",at,s);pause();return;}
    if(![1,2,3,4].includes(floor))return;
    const label=[round,floor,quality,role,scene].join("/");
    if(current&&(current.label!==label||at-current.start>=windowMs))emit();
    if(!current)current={label,round,floor,quality,role,scene,start:at,end:at,frames:0,intervals:[],cpu:0,cpuSamples:[],calls:0,callCount:0,callMax:null,tri:0,triCount:0,triMax:null,last:null};
    if(previous&&previous.label===label&&at>previous.at)current.intervals.push(at-previous.at);
    current.frames++;current.end=at;
    const cpu=finite(s.cpuMs);if(cpu!=null){current.cpu+=cpu;current.cpuSamples.push(cpu);}
    for(const [value,total,count,max] of [[s.calls,"calls","callCount","callMax"],[s.triangles,"tri","triCount","triMax"]]){
      if(Number.isFinite(value)){current[total]+=value;current[count]++;current[max]=current[max]==null?value:Math.max(current[max],value);}
    }
    current.last=resource(s);previous={at,label,floor};
  }
  function report(){
    // Flush the partial bucket so a manual export includes the newest data.
    emit();
    return {schema:"dorm-v2-device-qa/1",note:"Completed render cadence; CPU submission is not GPU time. JS heap is optional and is not total RAM. No device identity, names or room codes.",windows:windows.slice(),checkpoints:checkpoints.slice(),droppedWindows:dropped};
  }
  function latest(){return windows.at(-1)||null;}
  function reset(){round=0;roundKey=undefined;previous=null;current=null;windows=[];checkpoints=[];dropped=0;}
  return {record,report,latest,pause,reset};
}

export function makeDormPerfOverlay(doc=globalThis.document){
  const recorder=makeDormPerfRecorder();
  const panel=doc.createElement("aside"),line=doc.createElement("div"),save=doc.createElement("button"),reset=doc.createElement("button");
  panel.id="dormDeviceQA";panel.hidden=true;
  panel.style.cssText="position:fixed;z-index:2147483000;left:8px;top:max(8px,env(safe-area-inset-top));max-width:96vw;color:#e6f7dc;background:#142420e8;padding:5px 8px;border:1px solid #78a69c;border-radius:6px;font:11px/1.4 monospace;pointer-events:none;text-align:left;box-shadow:0 2px 8px #0006";
  for(const b of [save,reset]){b.type="button";b.style.cssText="pointer-events:auto;margin:2px 6px 0 0;background:#244c43;color:white;border:1px solid #90bdac;border-radius:4px;padding:5px";b.addEventListener("pointerdown",e=>e.stopPropagation());b.addEventListener("touchstart",e=>e.stopPropagation(),{passive:true});}
  save.textContent="บันทึกผล JSON";reset.textContent="เริ่มนับใหม่";
  save.addEventListener("click",e=>{
    e.stopPropagation();const blob=new Blob([JSON.stringify(recorder.report(),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=doc.createElement("a");
    a.href=url;a.download="03-33-dorm-v2-device-qa.json";doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  reset.addEventListener("click",e=>{e.stopPropagation();recorder.reset();line.textContent="Dorm QA · รอเฟรมใหม่";});
  panel.append(line,save,reset);doc.body.append(panel);
  let last=-Infinity,seen=false;
  const format=v=>v==null?"N/A":v;
  return {record(s){
    seen=true;panel.hidden=false;recorder.record(s);
    if(s.at-last<1000)return;last=s.at;
    const a=recorder.latest();
    line.textContent=a? `QA ชั้น ${a.floor} · FPS ${format(a.fps)} · p95 ${format(a.frameP95Ms)}ms · Calls ${format(a.drawCallsMax)} · Tris ${format(a.trianglesMax)} · Geo/Tex ${format(a.geometries)}/${format(a.textures)} · JS heap ${a.jsHeapBytes==null?"N/A":rounded(a.jsHeapBytes/1048576,1)+" MiB"}`:"Dorm QA · รอเฟรมที่เล่นจริง";
  },pause(){recorder.pause();if(seen)line.textContent="Dorm QA · หยุดวัดชั่วคราว / บันทึกผลได้";},report:recorder.report};
}
