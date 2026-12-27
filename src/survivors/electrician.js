// Workwear accents built from lightweight batched bone-local geometry.
// Reference: dark blue jumpsuit, orange belt, safety goggles, utility tools,
// fingerless gloves and black safety boots. All attachments stay on the rig.
import {modelPart} from "./geometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
const orange=0xc45c27, leather=0x2a2725, silver=0x929b9f, seam=0x697786;
const sides=[-1,1];

export function electricianGear(r,mats){
  const {p,spine,pelvis}=r,k=p.unit;
  const chest=modelPart(spine,mats),y=(p.waist-242)*k;
  // Split collar and shirt placket, twin chest pockets with stitched flaps.
  for(const s of sides){
    chest.tube([[s*.030,y+.166,.067],[s*.092,y+.100,.098],[s*.034,y+.056,.117]],.006,.004,seam);
    chest.tube([[s*.024,y+.154,.075],[s*.065,y+.098,.105],[s*.007,y+.04,.119]],.012,.006,0x28364a);
    const x=s*.078;
    chest.box(x,y,.102,.081,.068,.017,0x354255,0,s*.06);
    chest.box(x,y+.026,.115,.087,.018,.013,0x48576a);
    chest.box(x,y+.026,.125,.012,.009,.007,0x30383b);
    chest.tube([[x-.036,y+.016,.116],[x-.032,y-.030,.114],[x+.032,y-.030,.114],[x+.036,y+.016,.116]],.0021,.0021,seam);
  }
  chest.tube([[0,y+.10,.120],[0,y-.02,.126],[0,y-.18,.098]],.004,.003,0x202a35);
  for(let n=0;n<3;n++)chest.ball(0,y-.006-n*.045,.132-n*.004,.005,.005,.003,0x92918b);
  chest.finish();
  const belt=modelPart(pelvis,mats),by=(p.hip-p.waist+10)*k;
  const ring=Array.from({length:20},(_,i)=>{const a=i*Math.PI*2/19;return [.142*Math.sin(a),by,.101*Math.cos(a)];});
  belt.tube(ring,.020,.020,orange);
  belt.box(0,by,.119,.066,.049,.018,silver);
  belt.box(0,by,.130,.039,.028,.010,leather);
  for(const s of sides)belt.box(s*.075,by,.101,.018,.045,.015,leather);
  // Stitched leather pouch on the right hip with shaped compartments.
  belt.ball(-.091,by-.072,.119,.099,.074,.037,orange,0,-.15);
  belt.box(-.090,by-.035,.150,.163,.019,.022,0xac4c20,0,-.12);
  for(let j=0;j<3;j++){
    const x=-.149+j*.047;
    belt.box(x,by-.075,.145,.035,.068,.027,0xa84d24);
    belt.tube([[x-.015,by-.053,.16],[x-.015,by-.098,.16],[x+.014,by-.098,.16],[x+.014,by-.053,.16]],.0023,.0023,0xe19b64);
  }
  // Insulated screwdriver and closed ring spanner secured at belt; not
  // a held gameplay item (the normal inventory/quest arms remain usable).
  belt.box(.119,by-.048,.075,.025,.11,.027,leather,0,-.14);
  belt.box(.125,by-.004,.087,.020,.057,.023,orange,0,-.14);
  belt.tube([[.155,by-.027,.04],[.175,by-.100,.04]],.008,.007,silver);
  belt.ring(.176,by-.110,.04,.013,.004,silver);
  belt.finish();
  for(const l of r.limbs){
    const s=l.side;
    const shoulder=modelPart(l.upper,mats);
    shoulder.tube(Array.from({length:17},(_,i)=>{const a=i*Math.PI/8;return [.053*Math.sin(a),-p.upperArm+.024,.053*Math.cos(a)];}),.009,.009,orange);
    shoulder.finish();
    const knee=modelPart(l.knee,mats);
    knee.ball(0,-.015,.092,.065,.073,.020,0x1e2a3b);
    knee.ball(0,-.015,.107,.054,.062,.009,0x344255);
    knee.tube([[-.032,.012,.116],[0,-.005,.119],[.032,.012,.116]],.0025,.0025,seam);
    knee.finish();
  }
}
export function electricianGloves(r,l,mats){
  const b=modelPart(l.wrist,mats);
  // Fingerless mitt with exposed fingers; rigid wrist cuff follows wrist.
  b.ball(0,-.028,-.011,.031,.042,.018,leather);
  b.box(0,.004,.003,.060,.028,.044,0x202325);
  b.box(l.side*.020,.008,.024,.023,.014,.005,orange);
  b.finish();
}
export function electricianBoots(r,l,mats){
  const b=modelPart(l.ankle,mats);
  b.ball(0,.063,-.009,.052,.085,.048,0x171c20);
  b.ball(0,-.046,.066,.061,.037,.091,0x1c2327);
  b.box(0,-.076,.050,.112,.016,.174,0x121517);
  for(let i=0;i<4;i++){const y=.024+i*.022;b.tube([[-.027,y,.044],[0,y+.007,.05],[.027,y,.044]],.0028,.0026,0x626665);}
  b.finish();
}

// Keep one draw call per material per articulated bone, before the regular
// clothing seam binding captures the geometry. No new mesh per frame.
export function batchElectrician(root){
  root.traverse(node=>{
    const byMaterial=new Map();
    for(const o of node.children.filter(o=>o.isMesh)){
      if(!byMaterial.has(o.material))byMaterial.set(o.material,[]);
      byMaterial.get(o.material).push(o);
    }
    for(const list of byMaterial.values()){
      if(list.length<2)continue;
      const geometry=mergeGeometries(list.map(o=>o.geometry));
      if(!geometry)continue;
      for(const o of list){o.geometry.dispose();if(o!==list[0])node.remove(o);}
      list[0].geometry=geometry;
    }
  });
}
