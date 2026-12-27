import * as T from "three";
import {modelPart,loft} from "./geometry.js";
import {jacket,cuffs} from "./jackets.js";

export function magicianGear(r,mats){
 const felt=0x282131,wine=0x732b46,satin=0x211c2c,cream=0xdbcdb5,brass=0xc79b59;
 const h=modelPart(r.head,mats);
 // Rolled brim, tapered crown and inset silk band. The long axis runs
 // from the forehead to the nape, following the skull.
 function hat(rows,color,brim=false){
  loft(h,{unit:1},rows.map(([y,w])=>[-y,w,w+.014,-.016]),0,color,{
   steps:18,cap:true,shape(pt,u,v){if(brim)pt.y+=.011*v*v-.006*u*u;pt.y+=.048*pt.x;}
  });
 }
 hat([[.224,.142],[.222,.154],[.213,.155],[.211,.144]],felt,true);
 hat([[.374,.111],[.370,.116],[.355,.115],[.282,.103],[.221,.108],[.209,.112]],felt);
 hat([[.262,.106],[.258,.109],[.229,.113],[.225,.110]],wine);
 h.box(.071,.241,.080,.021,.021,.008,brass,.68,.785);
 h.finish();
 const {b,at,panel,pair}=jacket(r,mats);
 const levels=[177,183,195,207,223,245,269,297,319,338];
 const widths=[18,22,29,33,34,33,31,28,24,2];
 panel(levels.map((y,i)=>[y,-widths[i],widths[i]]),wine,1.7,1,10);
 panel([[177,-20,20],[183,-22,22],[195,-23,23],[207,-18,18],[223,-11,11],[245,-1,1]],cream,3,1,8);
 pair([[178,14,22],[183,9,29],[195,6,33],[207,14,23]],cream,5);
 pair([[181,21,26],[195,23,43],[207,22,36],[213,21,44],[223,18,41],[245,12,29],[269,5,16],[287,1,2]],satin,4);
 for(const s of [-1,1]){
  const edge=[[21,181],[24,195],[22,207],[18,223],[12,245],[5,269],[1,287]];
  b.tube(edge.map(([x,y])=>at(s*x,y,5)),.0017,.0012,0x947252);
  b.ball(...at(s*9,204,8),.027,.019,.012,wine,s*.12,s*.26);
  b.tube([[16,344],[37,340],[50,335]].map(([x,y])=>at(s*x,y,2)),.006,.005,satin);
  b.tube([[24,192],[35,213],[33,245],[24,297],[21,338],[32,385]].map(([x,y])=>at(s*x,y,1,-1)),.002,.0014,satin);
 }
 b.ball(...at(0,204,10),.013,.013,.010,brass);
 for(const y of [252,272,292,312])b.ball(...at(0,y,3),.005,.005,.004,brass);
 b.tube([[1,292],[12,308],[25,312],[39,300]].map(([x,y])=>at(x,y,5)),.002,.0016,brass);
 panel([[230,39,50],[248,36,49]],cream,3);
 b.box(...at(44,237,4),.011,.011,.004,0x972b37,.56,.78);
 panel([[244,33,52],[249,33,52]],satin,4);
 b.finish();
 cuffs(r,mats,satin,cream);
}
