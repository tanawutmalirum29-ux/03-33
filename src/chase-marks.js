import {chaseFloor} from "./chase-plan.js";

// Fixed architectural marks and single-use boards share a legend on the
// journal, the standalone guide and the live map. No actor data is needed.
export const chaseLegend="ฟ้า ปีน · เหลือง พับไม้ · ส้ม ไม้กั้น";
export const palletKey=game=>Object.keys(game.pallets??{}).map(id=>id+(game.pallets[id].broken?"x":"")).join();
export function drawChaseMarks(scope,floor,states,{X,Y,scale},rect){
 const {windows,pallets}=chaseFloor(scope,floor);
 for(const q of [...windows,...pallets]){
  const state=states?.[q.id];
  if(state?.broken)continue;
  const length=Math.max(6,q.width*scale),w=q.axis==="x"?length:3,h=q.axis==="z"?length:3;
  const x=X(q.x)-w/2,y=Y(q.z)-h/2;
  rect(x-1,y-1,w+2,h+2,"#102523");
  rect(x,y,w,h,q.window?"#77ddd3":state?"#ef8051":"#ffcc60");
 }
}
export function chaseSvg(svg,scope,floor,states,projection){
 drawChaseMarks(scope,floor,states,projection,(x,y,width,height,fill)=>svg("rect",{x,y,width,height,fill,rx:.7}));
}
