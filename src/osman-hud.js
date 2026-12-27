import {cameraControl,cameraPortal,OSMAN} from "./osman-world.js";
// Only authored camera coordinates are used. The heading is local to the
// viewing actor and does not expose other-world actor positions.
export function osmanCameraBearing(status,self,yaw,visible=()=>true){
 if(!status||self?.type!=="osman"||status.inside||status.capture>0||status.readyCamera)return null;
 const pointFor=status.portal?cameraPortal:cameraControl;
 const points=(status.cameras||[]).filter(c=>c.floor===self.floor).map(pointFor);
 const rank=p=>Math.hypot(p.x-self.x,p.z-self.z);
 points.sort((a,b)=>rank(a)-rank(b));
 const target=points[0];if(!target)return null;
 if(rank(target)<=OSMAN.controlReach&&visible(self,target))return null;
 return Math.atan2(self.x-target.x,self.z-target.z)-(Number(yaw)||0);
}
// SVGElement does not reflect the HTML .hidden property. Set the actual
// attribute so the compass is shown in mobile and desktop browsers.
export function syncOsmanBearing(button,arrow,bearing){
 button.dataset.cameraGuide=String(bearing!==null);
 arrow.toggleAttribute("hidden",bearing===null);
 if(bearing!==null)arrow.style.transform=`rotate(${bearing}rad)`;
}
