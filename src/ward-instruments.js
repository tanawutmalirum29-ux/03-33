// Reuse the dorm's physical parts. All dial angles, connections and readings
// come from the current recipient view; illustrations never select an answer.
import { pipe, orient, workIcon, waveform } from "./dorm-instruments.js";

const icons={
  fuse:"match",wires:"circuit",bell:"echo",cctv:"frames",documents:"register",
  safe:"combination",radio:"tune",valve:"balance",computer:"keypad",mechanism:"pins",
  generator:"generator",move:"stretcher",pickup:"case",flare:"flare"
};
const marks={
  generator:"M2 6h20v13H2zM6 3h5v3M4 19v2h3v-2m10 0v2h3v-2M6 10v5m3-5v5m7-6-3 4h5l-3 4",
  stretcher:"M2 5v11h20v-6H10L6 7H2m0 6h20m-15 6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0m13 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M13 5h6l-2-2m2 2-2 2",
  case:"M3 7h18v13H3zM8 7V4h8v3M3 11h18m-14 0v3m10-3v3",
  flare:"M7 8h6v13H7zM7 11h6m-6 6h6M10 5c4-6 9 4 12-2M6 5 4 3m11 6 3 1",
  folder:"M2 6h8l2 2h10v12H2zM2 11h20m-9 4h6",
  drawer:"M4 4h16l2 7v9H2v-9zm-2 7h20m-13 4h6",
  stamp:"M4 19h16m-15-3v-4h4l-1-6c0-5 8-5 8 0l-1 6h4v4z",
  monitor:"M2 4h20v13H2zM6 21h12m-6-4v4M5 11h3l2-4 3 7 2-3h4",
  socket:"M5 5h14v14H5zM9 10v3m6-3v3M3 8h2m14 0h2M3 16h2m14 0h2",
  plug:"M3 8h12v8H3Zm12 2h6m-6 4h6M8 9v6m-3-6v6",
  tap:"M8 12V5a2 2 0 0 1 4 0v6-2h3l5 3v5l-3 4h-7l-7-8 2-2 3 2",
  drop:"M12 2c-4 6-7 9-7 13a7 7 0 1 0 14 0c0-4-3-7-7-13zm-3 13 2 2 4-5",
  check:"M4 12l5 5L20 6",replay:"M6 8H2V4m0 4c7-10 20-5 20 4a10 10 0 0 1-18 6"
};
export function wardIcon(type){
  const id=icons[type]||type;
  if(!marks[id])return workIcon(id);
  const node=document.createElementNS("http://www.w3.org/2000/svg","svg");
  node.setAttribute("viewBox","0 0 24 24");node.setAttribute("aria-hidden","true");
  node.setAttribute("class","workIcon");
  const path=document.createElementNS(node.namespaceURI,"path");
  path.setAttribute("d",marks[id]);node.append(path);
  return node;
}
export function part(cls,...children){
  const el=document.createElement("span");
  el.className=cls;el.append(...children);return el;
}
export function dressOption(button,view){
  const {mode,phase}=view.control;
  if(mode==="keypad")return;
  if(mode==="match")button.append(wardIcon(phase==="source"?"plug":"socket"));
  if(mode==="switch")button.append(part("wardSwitch"));
  if(mode==="lever")button.append(part("leverTrack"));
  if(mode==="bell")button.append(part("wardBell",wardIcon("bell")));
  if(mode==="camera")button.append(wardIcon("monitor"));
  if(mode==="drawer")button.append(wardIcon("drawer"));
  if(mode==="inspect")button.append(wardIcon(view.visual==="stamp"?"stamp":"folder"));
}
// Segments light in flow order rather than revealing any unconnected tile.
export function waterGauge(){
  const bars=part("pipeBars",...Array.from({length:9},()=>part("pipeBar")));
  return part("waterGauge",wardIcon("drop"),part("flowText"),bars);
}
export function pipeGrid(visual,choices,c,rotate){
  visual.hidden=false;
  const supply=part("pipePort supply",wardIcon("drop"),"น้ำเข้า");
  const drain=part("pipePort drain",wardIcon("valve"),"จ่ายน้ำ");
  supply.style.gridRow=1+Math.floor(c.inlet/3);
  drain.style.gridRow=1+Math.floor(c.outlet/3);
  visual.replaceChildren(supply,drain);
  for(const [i,tile] of c.buttons.entries()){
    const button=document.createElement("button");
    button.type="button";button.dataset.pipe=String(i);
    button.setAttribute("aria-keyshortcuts",String(i+1));
    button.append(part("pipeKey",String(i+1)),pipe(tile));
    button.onclick=()=>rotate(i);
    choices.append(button);
  }
}
export function updatePipes(choices,c,meter){
  meter.querySelector(".flowText").textContent="น้ำไหล "+c.flow.length+" / 9 ช่อง";
  Array.from(meter.querySelectorAll(".pipeBar")).forEach((bar,i)=>{
    bar.classList.toggle("filled",i<c.flow.length);
  });
  const ports={"─":"ซ้าย ขวา","│":"บน ล่าง","└":"บน ขวา","┌":"ขวา ล่าง","┐":"ล่าง ซ้าย","┘":"ซ้าย บน"};
  for(const [i,tile] of c.buttons.entries()){
    const el=choices.children[i],lit=c.flow.includes(i),straight="─│".includes(tile);
    orient(el,(straight?"─│":"└┌┐┘").indexOf(tile),straight);
    el.classList.toggle("flow",lit);
    el.setAttribute("aria-label","ท่อ "+(i+1)+" "+ports[tile]+(lit?" น้ำไหล":""));
  }
}
export function dialReadout(visual,view,dial){
  const number=part("deviceValue");number.id="questDeviceValue";
  const scale=part("questDeviceScale");
  const radio=view.visual==="frequency";
  if(radio)scale.append(waveform(.6));
  else for(const opt of view.options)scale.append(part("dialTick"));
  visual.append(dial,part("dialScreen",number,scale));
}
export function syncDial(visual,c,options){
  const knob=visual.querySelector("#questDeviceNeedle"),display=visual.querySelector("#questDeviceValue");
  const n=options.length,pos=c.position||0;
  if(!knob||!n||knob.dataset.tick===String(pos))return;
  const diff=(pos-Number(knob.dataset.tick||0)+n)%n;
  const step=Number(knob.dataset.step||0)+(diff>n/2?diff-n:diff);
  knob.dataset.tick=String(pos);knob.dataset.step=String(step);
  knob.style.transform="rotate("+step*360/n+"deg)";
  display.textContent=options[pos]?.label||"—";
  visual.querySelectorAll(".dialTick").forEach((node,i)=>node.classList.toggle("on",i===pos));
  const wave=visual.querySelector(".radioWave");
  if(wave)wave.replaceWith(waveform((pos+1)/n));
}
