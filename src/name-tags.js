import { bondTarget } from "./survivor-perks.js";
import * as T from "three";
import { displayName, canShowNameTag } from "./player-name.js";
import { sight } from "./floor.js";
import { activeCallout } from "./team-play.js";
import { height } from "./stairs.js";

// One small canvas/texture per seat. Repaint only when a name changes.
// Depth testing and the existing sight gate prevent labels behind walls.
// Keep the full plate inside the camera viewport without creating indicators
// for off-screen players. Use the sprite's actual projected bounds.
export function fitNameTag(camera, anchor, sprite, width=1.42, height=.31) {
  camera.updateMatrixWorld();
  const eye=anchor.clone().applyMatrix4(camera.matrixWorldInverse);
  if(eye.z>=-camera.near)return false;
  const ndc=anchor.clone().project(camera);
  if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||ndc.z < -1||ndc.z>1)return false;
  const m=camera.projectionMatrix.elements, depth=-eye.z;
  const halfX=width*m[0]/(2*depth),halfY=height*m[5]/(2*depth);
  const scale=Math.min(1,.62/halfX,.16/halfY);
  const bx=halfX*scale+.025,by=halfY*scale+.035;
  ndc.x=T.MathUtils.clamp(ndc.x,-1+bx,1-bx);
  ndc.y=T.MathUtils.clamp(ndc.y,-1+by,1-by);
  sprite.scale.set(width*scale,height*scale,1);
  sprite.position.copy(ndc.unproject(camera));
  return true;
}
const NAME_FONT='600 46px "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif';
const CALLOUT_FONT='700 38px "Noto Sans Thai", Tahoma, sans-serif';

// Measure *ink*, not only the advance width; Thai vowels/tone marks can
// extend above/below the alphabetic baseline. Explicit left alignment and
// geometric scaling also avoid Safari's fillText(maxWidth) centering bug.
function lineMetrics(ctx,text,font,size){
  ctx.font=font;ctx.direction="ltr";ctx.textAlign="left";ctx.textBaseline="alphabetic";
  const m=ctx.measureText(text);
  const left=m.actualBoundingBoxLeft??0,right=m.actualBoundingBoxRight??m.width;
  const ascent=m.actualBoundingBoxAscent??size*.85,descent=m.actualBoundingBoxDescent??size*.25;
  return {left,right,ascent,descent,width:Math.max(m.width,left+right)};
}
function drawFittedLine(ctx,text,metrics,x0,y0,x1,y1){
  const {left,right,ascent,descent}=metrics;
  const scale=Math.min(1,(x1-x0)/Math.max(1,left+right,metrics.width),(y1-y0)/Math.max(1,ascent+descent));
  ctx.save();
  // Hard safety boundary even if a fallback font reports unreliable metrics.
  ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
  ctx.translate((x0+x1)/2,(y0+y1)/2);ctx.scale(scale,scale);
  ctx.fillText(text,(left-right)/2,(ascent-descent)/2);
  ctx.restore();
}
export function drawNameTag(ctx,canvas,name,call,speaking=false){
  canvas.height=call?176:112;ctx.clearRect(0,0,canvas.width,canvas.height);
  const metrics=lineMetrics(ctx,name,NAME_FONT,46);
  const width=call?500:Math.min(500,Math.max(90,Math.ceil(metrics.width+46+(speaking?64:0))));
  const left=(canvas.width-width)/2,right=left+width;
  ctx.fillStyle="rgba(3,15,14,.86)";ctx.fillRect(left,10,width,canvas.height-20);
  ctx.strokeStyle="#87d7bd";ctx.lineWidth=3;ctx.strokeRect(left+2,12,width-4,canvas.height-24);
  ctx.fillStyle="#effff5";
  drawFittedLine(ctx,name,metrics,left+18,call?18:22,right-18-(speaking?64:0),call?82:90);
  if(speaking)drawSpeech(ctx,right-37,call?50:56,43);
  if(call){
    const detail=lineMetrics(ctx,call.text,CALLOUT_FONT,38);
    ctx.fillStyle=call.kind==="danger"?"#ffad9b":"#fff0bc";
    drawFittedLine(ctx,call.text,detail,left+18,92,right-18,156);
  }
  return {left,right,top:10,bottom:canvas.height-10};
}
function drawSpeech(ctx,x,y,size){
  ctx.strokeStyle="#b8ffe4";ctx.lineCap="round";ctx.lineWidth=size*.10;
  for(const [i,len] of [ .28,.6,1,.6,.28 ].entries()){
    const dx=x+(i-2)*size*.19;
    ctx.beginPath();ctx.moveTo(dx,y-size*len/2);ctx.lineTo(dx,y+size*len/2);ctx.stroke();
  }
}

export function createNameTags(scene,camera) {
  const tags=new Map(),voices=new Map(),bonds=new Map(),listenMarks=new Map(),point=new T.Vector3();
  function hide(){for(const tag of [...tags.values(),...voices.values(),...bonds.values(),...listenMarks.values()])tag.sprite.visible=false;}
  function show(game,me,slot,obj,monitoring,speaking=false){
    const p=game?.players[slot],viewer=game?.players[me];
    if(!canShowNameTag(game,me,slot,obj.visible,!!viewer&&!!p&&sight(viewer,p,game),monitoring))return false;
    let tag=tags.get(slot);
    if(!tag){
      const canvas=document.createElement("canvas");canvas.width=512;canvas.height=112;
      const ctx=canvas.getContext("2d");
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      const material=new T.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,sizeAttenuation:true});
      const sprite=new T.Sprite(material);sprite.visible=false;scene.add(sprite);
      tags.set(slot,tag={canvas,ctx,texture,sprite,name:""});
    }
    const name=displayName(p.name,slot);
    const call=activeCallout(game,me,slot),key=name+"|"+(call?.text||"")+"|"+Number(speaking);
    if(tag.name!==key){
      tag.name=key;
      const {ctx,canvas,texture}=tag;
      drawNameTag(ctx,canvas,name,call,speaking);
      texture.needsUpdate=true;

    }
    const head=obj.getObjectByName("head");
    if(head){head.getWorldPosition(point);tag.sprite.position.copy(point);tag.sprite.position.y+=call? .5:.40;}
    else tag.sprite.position.set(p.x,height(p)+2.03,p.z);
    tag.sprite.visible=fitNameTag(camera,tag.sprite.position,tag.sprite,call?1.7:1.42,call? .56:.31);
    return tag.sprite.visible;
  }
  // Anonymous icon for a visible ghost, hunters, or a blind listener.
  // Only an explicitly audible blind echo gets a depth-independent sprite.
  function showVoice(slot,target,obj,echo=false){
    let tag=voices.get(slot);
    if(!tag){
      const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="rgba(5,27,21,.92)";ctx.beginPath();ctx.arc(64,64,57,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#b8ffe4";ctx.lineWidth=4;ctx.stroke();
      drawSpeech(ctx,64,64,65);
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,sizeAttenuation:true}));
      sprite.userData.voiceCue=true;sprite.renderOrder=5;scene.add(sprite);
      voices.set(slot,tag={sprite});
    }
    const {sprite}=tag;
    sprite.material.depthTest=!echo;
    const head=obj.getObjectByName("head");
    if(head){head.getWorldPosition(point);sprite.position.copy(point);sprite.position.y+=.42;}
    else sprite.position.set(target.x,height(target)+2.45,target.z);
    sprite.visible=fitNameTag(camera,sprite.position,sprite,.42,.42);
    return sprite.visible;
  }
  function showBond(viewer,slot,target){
    if(!bondTarget(viewer,target))return false;
    let marker=bonds.get(slot);
    if(!marker){
      const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
      const ctx=canvas.getContext("2d");ctx.beginPath();ctx.arc(64,64,55,0,Math.PI*2);
      ctx.fillStyle="#4a201edb";ctx.fill();ctx.lineWidth=5;ctx.strokeStyle="#ffd2ab";ctx.stroke();
      ctx.fillStyle="#ffe3c3";ctx.fillRect(53,27,22,74);ctx.fillRect(27,53,74,22);
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:true}));
      sprite.renderOrder=8;scene.add(sprite);bonds.set(slot,marker={sprite});
    }
    marker.sprite.position.set(target.x,height(target)+1.1,target.z);
    marker.sprite.visible=fitNameTag(camera,marker.sprite.position,marker.sprite,.52,.52);
    return marker.sprite.visible;
  }
  function showListenMark(slot,mark){
    if(!mark||mark.ttl<=0)return false;
    let item=listenMarks.get(slot);
    if(!item){
      const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
      const ctx=canvas.getContext("2d");ctx.strokeStyle="#b6edfc";ctx.lineWidth=6;
      ctx.beginPath();ctx.arc(64,64,50,0,Math.PI*2);ctx.stroke();
      ctx.globalAlpha=.65;ctx.beginPath();ctx.arc(64,64,31,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
      ctx.fillStyle="#dcfaff";ctx.beginPath();ctx.arc(64,64,10,0,Math.PI*2);ctx.fill();
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:true}));
      sprite.renderOrder=8;scene.add(sprite);listenMarks.set(slot,item={sprite});
    }
    item.sprite.material.opacity=Math.min(1,mark.ttl*2);
    item.sprite.position.set(mark.x,height(mark)+1.15,mark.z);
    item.sprite.visible=fitNameTag(camera,item.sprite.position,item.sprite,.62,.62);
    return item.sprite.visible;
  }
  return {hide,show,showVoice,showBond,showListenMark};
}
