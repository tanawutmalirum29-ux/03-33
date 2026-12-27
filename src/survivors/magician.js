import * as T from "three";
import {modelPart} from "./geometry.js";
// A recognisable stage performer rather than a recoloured runner: a
// structured felt hat, burgundy waistcoat, satin lapels, white collar,
// bow tie, brass pocket-watch chain and card tucked into the jacket.
export function magicianGear(r,mats){
 const felt=0x292330,trim=0x572d47,lapel=0x211d2a,cream=0xddd2c3,metal=0xa88857;
 const a=modelPart(r.head,mats);
 a.part(new T.CylinderGeometry(.164,.164,.025,20),0,.240,-.018,felt);
 a.part(new T.CylinderGeometry(.106,.121,.124,20),0,.307,-.018,felt);
 a.part(new T.CylinderGeometry(.123,.123,.022,20),0,.262,-.018,trim);
 a.box(.109,.266,.03,.024,.020,.014,metal,0,.14);a.finish();
 const b=modelPart(r.spine,mats),y=(r.p.waist-r.p.shoulder)*r.p.unit;
 b.box(0,y-.12,.107,.14,.27,.014,trim);
 for(const s of [-1,1]){
  b.box(s*.048,y+.003,.108,.062,.067,.016,cream,0,-s*.31);
  b.box(s*.091,y-.082,.106,.045,.19,.016,lapel,0,s*.28);
  b.box(s*.031,y-.041,.133,.052,.025,.018,0x282330,0,s*.18);
 }
 b.ball(0,y-.041,.144,.016,.015,.012,0x211d28);
 for(let i=0;i<4;i++)b.ball(0,y-.106-i*.046,.123,.006,.006,.003,metal);
 b.tube([[-.068,y-.214,.127],[-.049,y-.246,.13],[.004,y-.257,.13],[.071,y-.229,.124]],.0025,.0025,metal);
 b.box(.092,y-.124,.123,.028,.04,.008,cream,0,-.18);
 b.box(.092,y-.119,.128,.009,.013,.002,0xa94142,0,-.18);
 b.finish();
}
