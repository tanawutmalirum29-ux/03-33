// B1 uses the normal plan's props, collision buckets, doors and shelter IDs.
// u is east, v is measured into the room. Keep every work approach on the
// centre line. The machine face, not the back of its enclosure, is fixed.
export function basementEquipment(r,prop,spot){
  const {x,z,w,d,dir,name,style}=r;
  const place=(model,u,v,width,depth,kind="unit")=>Object.assign(
    prop(kind,x+u,z+dir*v,width,depth,dir),{model,roomName:name,style});
  const hide=(p,label="ในตู้")=>r.hides.push(spot("hide",p.x,p.z-dir*1.73,{name:label}));
  const locker=(u=1.04-w/2)=>hide(place("locker",u,0,1.25,2.35,"shelf"));
  // A .40 m console leaves .695 m between its back and the wall return.
  // Full-depth counters still fit the rooms with a single entrance.
  const depth=r.links.length>1?.40:.8;
  const station=model=>place(model,0,d/2-1.18+depth/2,2,depth,"station");
  const cart=(model,u,v,a=.94,c=.74)=>place(model,u,v,a,c,"cart");
  switch(name){
    case "ห้องไฟ":
      station("fusePanel");
      for(const s of [-1,1])place("switchboard",4.34*s,.45,1,4.9);
      cart("inspection",-2.45,-3.2,2,.87);
      break;
    case "เครื่องกำเนิดไฟ":
      station("starter");
      place("diesel",-2.55,-.16,2.42,4.48);
      place("fuel",-5.97,1.62,1.36,3.8);
      place("radiator",5.94,-.2,1.28,3.2);
      place("battery",3.55,3.74,2.14,1);
      break;
    case "คลังช่าง":
      station("parts");locker();
      place("workbench",3.19,.5,1.17,3.84);
      cart("reels",2.7,-2.72,1.73,1.19);
      break;
    case "รถกู้ชีพ":
      station("dispatch");
      hide(place("crewDesk",-4.96,0,1.25,.9,"bench"),"ใต้เคาน์เตอร์");
      cart("stretcher",-2.49,-.05,1,2.36);
      place("oxygen",5.10,-1.75,1.16,1.87);
      place("trauma",5.17,1.67,1.2,2.95);
      cart("backpack",2.91,2.59,1.36,.77);
      break;
    case "ป้อมยาม":
      station("guard");locker();
      cart("chair",1.48,.58,.69,.76);
      place("keys",2.64,-.45,.34,1.27);
      break;
    case "ปั๊มน้ำ":
      station("pressure");
      place("pump",-2.53,-.26,1.7,3.44);
      place("reservoir",3.65,1.85,2,2);
      place("manifold",4.42,-1.49,.78,2.61);
      break;
    case "ชันสูตร":
      station("pathology");
      // The original transfer bed remains a real under-bed shelter.
      hide(place("stretcher",-2.96,0,1.25,2.35,"bed"),"ใต้เตียง");
      place("autopsy",-1.07,.16,1.04,2.38,"bed");
      place("instruments",3.26,1.82,1.05,2.94);
      cart("scale",3.34,-.41,.82,1.12);
      break;
    case "ห้องเก็บศพ":
      station("registry");
      place("records",-5.96,0,1.25,2.35,"shelf");locker(-3.76);
      for(const u of [3.76,5.96])place("coldBank",u,0,1.25,2.35,"shelf");
      cart("mortuaryCart",2.37,-2.65,1,2.26);
      break;
    case "ซักรีด":
      station("folding");
      for(const s of [-1,1]){
        for(const v of [-1.06,1.06])place(s<0?"washer":"dryer",s*4.49,v,1.48,1.8);
        cart(s<0?"soiled":"clean",s*3.1,-3.46,1.27,.96);
      }
      place("linen",3.11,3.75,2.45,.96);
      place("detergent",-3.35,3.7,2.71,.97);
      break;
    case "อุปกรณ์ 1":
      station("spares");locker();
      place("electricalRack",2.32,.54,.96,4.93);
      cart("reels",1.96,-3,1.58,1.04);
      break;
    case "อุปกรณ์ 2":
      station("medical");locker();
      place("bandages",2.25,1.87,1.04,3.45);
      cart("supplyCart",1.68,-1.98,1.13,.82);
      break;
    case "อุปกรณ์ 3":
      station("transport");locker();
      place("folded",2.55,1.37,.55,3.74);
      cart("wheelchair",1.85,-1.77,1.02,1.37);
      cart("clean",-2.02,2.91,1.16,1.07);
      break;
    case "อุปกรณ์ 4":
      station("washSink");locker();
      cart("mopCart",1.72,.42,1.06,1.4);
      place("chemicals",2.15,-2.81,1.26,1.82);
      place("mops",-2.22,2.87,.98,1.77);
      break;
    case "ขยะติดเชื้อ":
      station("disinfect");locker();
      for(const [i,m] of ["infectious","sharps","sealed"].entries())place(m,2.25,-2.6+i*1.62,1.03,1.12);
      cart("hazardCart",-2.06,2.74,1.28,1.42);
      break;
    case "ห้องน้ำชาย":
    case "ห้องน้ำหญิง":{
      const men=name==="ห้องน้ำชาย";
      station(men?"sink":"vanity");locker();
      const n=men?2:3,first=men?-1.10:-3.5,span=men?1.60:1.90;
      // Recessed, permanently open cubicle leaves. Each has a solid edge,
      // with >1 m of clear approach. No extra prompts or network state.
      for(let i=0;i<=n;i++){
        const v=first+i*span;
        place("partition",1.97,v,1.78,.065);
        if(i<n){
          place("stallDoor",1.08,v+.34,.07,.60);
          cart("porcelain",2.41,v+span*.55,.88,.68);
        }
      }
      if(men)for(const v of [-3.12,-1.98])place("urinal",2.56,v,.58,.74);
      else place("sanitary",-2.34,-2.96,.67,.68);
      cart("wastebasket",-1.63,3.24,.49,.5);
      break;
    }
    default:throw new Error("Missing B1 equipment for "+name);
  }
}

export function parkingZone(x,z){
  return z>0?(x<0?"A":"B"):(x<0?"C":"D");
}

// Several searches can share a worktop. The renderer and hand rig use the
// same offsets; the approach and the host's action radius stay unchanged.
export function basementControlOffset(p,type){
  if(p.model==="parts"&&type==="wires")return -.57;
  if(["spares","medical","transport","washSink"].includes(p.model)){
    if(type==="safe")return .59;
    if(type==="radio"||type==="documents")return -.58;
  }
  return 0;
}
