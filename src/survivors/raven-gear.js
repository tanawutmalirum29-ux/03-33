import {modelPart,pivot} from "./geometry.js";
export function ravenGear(r,mats){
 const b=modelPart(r.spine,mats),p=r.p, y=(p.waist-p.shoulder)*p.unit;
 // Distinct crossed scarf and weathered shoulder strap; compact gear stays
 // within the established humanoid collision envelope.
 b.tube([[-.076,y+.025,.052],[0,y+.038,.113],[.078,y+.006,.051]],.026,.020,0x252c36);
 b.tube([[.08,y+.015,.075],[.025,y-.106,.110],[-.09,y-.24,.085]],.018,.018,0x29262c);
 b.box(.054,y-.09,.13,.054,.035,.014,0xa99581,0,-.32);
 b.box(-.083,y-.245,.095,.10,.12,.045,0x272930,0,.1);
 b.box(-.083,y-.21,.122,.095,.022,.011,0x746b67);
 b.box(.085,y-.12,.105,.045,.052,.010,0x9c8990);
 b.tube([[0,y+.005,.078],[0,y-.10,.105],[0,y-.25,.09],[0,y-.32,.08]],.004,.004,0x32242b);
 b.box(0,y-.11,.111,.014,.025,.009,0xaaa39a);
 for(const side of [-1,1]){
   b.tube([[side*.075,y-.14,.095],[side*.117,y-.155,.065],[side*.117,y-.22,.061]],.004,.004,0x412d38);
   b.box(side*.073,y-.17,.095,.048,.018,.009,0x51404b,0,side*.21);
 }
 b.finish();
 for(const l of r.limbs){const pads=modelPart(l.knee,mats);pads.box(0,-.016,.056,.075,.093,.029,0x363740);pads.finish();}
}
