import * as T from "three";
import {createCanvas} from "@napi-rs/canvas";
import {writeFileSync} from "node:fs";
import {createQuestCompletionMarkers} from "../src/quest-completion-visual.js";
// Software projection of real pooled Three.js triangles, not a browser frame.
const width=640,height=260,canvas=createCanvas(width,height),ctx=canvas.getContext("2d");
const scene=new T.Scene(),pin=createQuestCompletionMarkers(scene),camera=new T.PerspectiveCamera(60,width/height,.1,100);
const viewer={floor:11,type:"warden",active:true,hearts:4};
const g={hospital:{},inactivityMarks:[{seq:1,x:-1,z:0,floor:11,ttl:3,inactive:true}],questFailures:[{seq:2,x:1,z:0,floor:11,ttl:3}],questCompletionNotices:[]};
const v=new T.Vector3();const xy=(m,i)=>{v.fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.matrixWorld).project(camera);return [(v.x+1)*width/2,(1-v.y)*height/2];};
function section(distance,gray,offset){
 const y=scene.children.find(x=>x.name==="questCompletionPin"&&x.visible)?.position.y??5;
 camera.position.set(0,y,distance);camera.lookAt(0,y,0);camera.updateMatrixWorld();pin.update(g,viewer,camera);
 const newY=scene.children.find(x=>x.name==="questCompletionPin"&&x.visible).position.y;
 camera.position.y=newY;camera.lookAt(0,newY,0);camera.updateMatrixWorld();pin.update(g,viewer,camera);scene.updateMatrixWorld(true);
 ctx.fillStyle="#14141c";ctx.fillRect(0,offset,width,130);ctx.save();ctx.translate(0,offset-65);
 for(const group of scene.children.filter(x=>x.visible)){
   for(const m of group.children.filter(x=>x.visible)){
    ctx.fillStyle=gray?"#e2e2e2":"#"+m.material.color.getHexString();const n=m.geometry.index;
    for(let j=0;j<n.count;j+=3){ctx.beginPath();for(let k=0;k<3;k++){const p=xy(m,n.getX(j+k));if(k===0)ctx.moveTo(...p);else ctx.lineTo(...p);}ctx.closePath();ctx.fill();}
   }
 }
 ctx.restore();
 ctx.fillStyle="#aaa";ctx.font="12px sans-serif";ctx.fillText((gray?"Monochrome":"Color")+" / "+distance+"m · inactivity left, failed quest right",8,offset+16);
}
section(6,false,0);section(12,true,130);
writeFileSync(process.argv[2]??"/tmp/quest-pin-geometry.png",canvas.toBuffer("image/png"));
