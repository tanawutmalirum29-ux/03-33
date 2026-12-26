import { attackReady,attackRules,attackTarget,swinging } from "./ghost-combat.js";
import { isCloaked } from "./ghost-powers.js";
import { distance,sight } from "./floor.js";
import { onStair } from "./stairs.js";

// The same authoritative range/angle and locked attack bearing used to
// cause an impact. Opponents see a warning only when the visible ghost
// actually begins its windup; the ghost sees an aiming preview while ready.
export function attackGuide(game,viewer,isGhost,yaw){
 const g=game?.ghost;
 if(!g?.active||g.delay||g.stun||g.frozen||!viewer||viewer.eliminated||viewer.hidden||viewer.camera!=null||g.obscured)return null;
 const active=swinging(g);
 if(!isGhost&&(!active||isCloaked(g)||g.floor!==viewer.floor||distance(viewer,g)>8||!sight(viewer,g,game)))return null;
 if(isGhost&&!active&&!attackReady(g))return null;
 if(onStair(g))return null; // Flat ground indicator only; target gate still checks 3-D stairs.
 const bearing=active?g.attack.yaw:yaw;
 if(!Number.isFinite(bearing))return null;
 const rules=attackRules(g);
 return {x:g.x,z:g.z,floor:g.floor,yaw:bearing,reach:rules.reach,angle:rules.angle,
   phase:active?g.attack.phase:"ready",hit:isGhost&&!!attackTarget(game,bearing)};
}
