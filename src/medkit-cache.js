// Pure finite-round inventory state. No map/render imports.
import {CAPACITY} from "./inventory-capacity.js";
export const legacyMedkitStorage=type=>type==="cupboards"?"lowerDrawers":"cupboards";
export const medkitCount=n=>n<=4?3:n<=6?4:n<=8?5:6;
export const validAidActor=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.adrenalinePending&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.guardDash&&!p.guardDaze&&!p.rescuing;
export const aidRandom=(random,min,max)=>min+(max-min)*Math.max(0,Math.min(.999999,random()));
export const firstAidState=g=>g.firstAid??={progress:{},interval:{},sessions:{},locks:{},seq:0,points:[]};
export function initFirstAid(g,points,random=Math.random){
 const a=firstAidState(g),pool=[...new Set(points)];
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(aidRandom(random,0,i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 a.points=pool.slice(0,medkitCount(Object.keys(g.players).length));
}
export const hasMedkitCache=(g,point)=>!!g.firstAid?.points.includes(point);
export function takeMedkitCache(g,p,point){
 const a=firstAidState(g),i=a.points.indexOf(point);
 if(i<0||!validAidActor(p)||p.items.length>=CAPACITY)return false;
 p.items.push({type:"medkit",id:g.nextItemId++});a.points.splice(i,1);return true;
}
