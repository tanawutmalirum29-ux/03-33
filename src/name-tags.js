import * as T from "three";
import { displayName, canShowNameTag } from "./player-name.js";
import { sight } from "./floor.js";
import { height } from "./stairs.js";

// One small canvas/texture per seat. Repaint only when a name changes.
// Depth testing and the existing sight gate prevent labels behind walls.
export function createNameTags(scene) {
  const tags=new Map(),point=new T.Vector3();
  function hide(){for(const tag of tags.values())tag.sprite.visible=false;}
  function show(game,me,slot,obj,monitoring){
    const p=game?.players[slot],viewer=game?.players[me];
    if(!canShowNameTag(game,me,slot,obj.visible,!!viewer&&!!p&&sight(viewer,p),monitoring))return;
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
    if(tag.name!==name){
      tag.name=name;
      const {ctx,canvas,texture,sprite}=tag;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.font='600 46px "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif';
      const width=Math.min(500,Math.ceil(ctx.measureText(name).width+46));
      const left=(512-width)/2;
      ctx.fillStyle="rgba(3,15,14,.86)";ctx.fillRect(left,10,width,92);
      ctx.strokeStyle="#87d7bd";ctx.lineWidth=3;ctx.strokeRect(left+2,12,width-4,88);
      ctx.fillStyle="#effff5";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(name,256,57,width-30);
      texture.needsUpdate=true;
      sprite.scale.set(1.42,.31,1);
    }
    const head=obj.getObjectByName("head");
    if(head){head.getWorldPosition(point);tag.sprite.position.copy(point);tag.sprite.position.y+=.40;}
    else tag.sprite.position.set(p.x,height(p)+2.03,p.z);
    tag.sprite.visible=true;
  }
  return {hide,show};
}
