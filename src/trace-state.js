import {hunterSkillLocked} from "./hunter-skill-lock.js";
export const TRACE=Object.freeze({cooldown:45,uses:3,aimSeconds:12,windup:1.5,eyeY:1.57,markerY:1.2,coneDegrees:10});
export const remainingTraces=g=>Math.max(0,TRACE.uses-(g?.traceUses||0));
export const traceLive=g=>g&&!g.shadowActive&&!g.shadowReform&&g.hearts!==0&&g.active&&!g.transit&&!g.delay&&!g.stun&&!g.frozen&&!g.attack&&!g.dash&&!g.wardrobeSearch&&!g.doorPush&&!(g.type==="blackout"&&g.power>0);
export const traceReady=g=>g?.perk==="trace"&&traceLive(g)&&!hunterSkillLocked(g)&&!g.perkRecharge&&!g.traceChannel&&remainingTraces(g)>0;
export function cancelTrace(g){
 if(!g)return;
 delete g.traceAiming;delete g.traceAimRemaining;delete g.traceChannel;
}

// Strict wire intent — no coordinate, recipient, clock or role fields.
const validCommand=c=>c&&typeof c==="object"&&!Array.isArray(c)&&["start","cancel","release"].includes(c.action)&&Number.isSafeInteger(c.token)&&c.token>0&&Number.isSafeInteger(c.life)&&c.life>=0&&Object.keys(c).every(k=>["action","token","life","id"].includes(k))&&(c.action==="release"?typeof c.id==="string"&&c.id.length<=100:c.id===undefined);
export function sanitizeTraceCommands(raw){
 const commands=Array.isArray(raw)?raw.length<=2?raw:[]:[raw];
 return commands.filter(validCommand).map(({action,token,life,id})=>({action,token,life,...(id!==undefined?{id}:{})}));
}
