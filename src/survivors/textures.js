import * as T from "three";
import { surface } from "../materials.js";
import { patterns } from "./patterns.js";
import { paintSurvivor } from "./paint.js";

// Lazily generate one shared atlas per role. No external asset fetch and no
// asynchronous image decode before the first lobby photograph.
export function loadWardrobe(materials,uniforms){
  for(const job of Object.keys(patterns)){
    let fabric;
    Object.defineProperty(materials,job,{get(){
      if(!fabric){
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=1024;
        const texture=new T.CanvasTexture(paintSurvivor(canvas,job));
        texture.anisotropy=4;
        fabric=surface(texture,0,uniforms);
        fabric.side=T.DoubleSide;
      }
      return fabric;
    }});
  }
}
