// Apply to F1 only, after the authored prompts have resolved their real
// shelter. The host and the renderer consume the same final rectangles.
// Side furniture is named in west-to-east order. A dash is the real hide.
const sides=[
  ["xray","lead","film","xControl"],
  ["files","-","intake","archives"],["-","blood"],["meds","-","dispense","meds"],
  ["-","trauma","resus","observe"],["-","triage"],["-","sofa"],
  ["reagents","-","scope","analyser"],[],
  ["ct","ctCabinet"],["mri","mriCabinet"],["sampleFridge","-","centrifuge","vials"],
  ["-","dining","dining","drinks"],["cooler","-","prep","oven"],
  ["cargo","-","pharmaFridge","stocks"],["-","sharps"],["-","lifeSupport"],
  ["-","observation"],["-","queue"],["-","wheelchair"],["-","wc"],["-","wc"],
  ["-","bleed"],["-","grocery"],["-","network"],["-","special"],["-","registration"],
  ["-","wc"],["-","accessible"],
  ["-","bp"],["-","files"],["-"],["-"],["-","ecg"],["-","paeds"],
  ["-","neuro"],["-"],["-"],["-","splints"],["-","skin"],["-","consult"],
  ["-"],["-"],["-","dressing"],["-","electrician"],["-","pcb"],["-"],["-"],["-","rescue"]
];
const hides={5:"emergencyBed",6:"intakeBed",7:"staffDesk",13:"return",16:"drawBed",
  17:"traumaBed",18:"observationBed",19:"seating",20:"seating",26:"seating",27:"registerDesk",
  30:"examBed",31:"followBed",32:"lungBed",33:"medicineBed",34:"heartBed",35:"childBed",36:"reflexBed",
  37:"eyeBed",38:"entBed",39:"orthoBed",40:"skinBed",41:"reviewBed",42:"woundBed",43:"sutureBed",44:"wrapBed"};

export function outpatientLayout(rooms,props){
  for(const [i,r] of rooms.entries()){
    const n=i+1;
    const own=props.filter(p=>p.roomName===r.name);
    const station=own.find(p=>p.kind==="station");
    station.model="desk"+n;
    const items=own.filter(p=>p!==station).sort((a,b)=>a.x-b.x);
    const at=(p,u,v,w,d)=>Object.assign(p,{x:r.x+u,z:r.z+r.dir*v,w,d});
    const add=(model,u,v,w,d,kind="cart")=>{
      const p=at({kind,model,dir:r.dir,roomName:r.name,style:r.style},u,v,w,d);
      props.push(p);return p;
    };
    for(const [k,p] of items.entries()){
      const hide=r.hides.find(s=>s.shelter?.x===p.x&&s.shelter.z===p.z);
      const name=sides[i][k];
      if((name==="-")!==!!hide||!name)throw Error("F1 furniture / shelter mismatch "+r.code);
      p.model=hide?(hides[n]||"locker"):name;
      if(hide)continue;
      // One surgical couch, diagnostic chair or instrument unit opposite
      // the original refuge. Never fill the wall with a shared side door.
      if(n>=30&&n<=44){
        const [u,v,w,d]=({
          30:[2.24,.33,1.29,1.73],31:[2.50,.59,.84,1.92],34:[2.18,.26,1.25,1.4],
          35:[2.23,.24,1.37,1.7],36:[2.13,.17,1.24,1.24],39:[2.46,.49,.89,2.2],
          40:[2.24,.21,1.27,1.34],41:[2.07,.42,1.28,1.19],44:[2.22,.67,1.34,1.32]
        })[n];
        p.kind=[31,39].includes(n)?"unit":"cart";at(p,u,v,w,d);
      }
    }
    switch(n){
      case 1:
        at(items[0],-3.10,.08,1.86,3.17);
        at(items[1],-4.84,.62,.24,2.45);
        at(items[2],4.07,1.66,1.1,2.55);
        at(items[3],6.06,-.62,1.17,2.69);
        break;
      case 2:add("printer",-3.79,3.28,1.92,.93);add("archiveCart",2.76,-2.85,1.33,.76);break;
      case 3:at(items[1],2.96,.33,1.25,2.35);add("coldBox",2.58,-2.39,1.76,1);break;
      case 4:
        at(items[2],4.28,-.81,1.16,4.96);
        add("issue",-4.64,3.51,4.6,1.1,"unit");
        add("medCart",4.28,2.97,1.16,.77);
        break;
      case 5:
        at(items[1],-6.53,.22,1.22,2.63);
        at(items[2],6.03,.24,1.29,2.58);
        at(items[3],9.65,.41,1.2,2.46);
        for(const u of [-8.25,7.93])add("screen",u,.69,.12,2.87,"unit");
        add("crash",-4.29,.66,1.09,1.49);
        add("oxygen",4.13,1.08,1.04,1.68,"unit");
        add("stretcher",-4.65,-2.73,2.65,1.03,"bed");
        add("admit",4.34,-2.92,3,1.04);
        add("erStock",-6.69,3.31,4.59,.93,"unit");
        add("wash",6.95,3.22,3.63,1.02);
        break;
      case 6:at(items[1],2.68,.62,1.41,2.29);add("scale",-2.49,2.73,.87,.89);break;
      case 7:at(items[1],3.7,-.82,1.28,2.77);add("staffLockers",-3.99,2.33,1.16,2.94,"unit");break;
      case 8:at(items[2],2.61,-.09,1.1,3.42);add("wash",3.47,3.15,3.32,.99);break;
      case 9:
        for(const p of props.filter(q=>!q.roomName&&q.kind==="bench"&&Math.abs(q.x)===6))p.model="lobbySeats";
        break;
      case 10:case 11:
        at(items[0],-3.19,.16,2.2,n===10?3.76:4.53);
        at(items[1],4.22,n===10?.8:-.39,1.07,3.13);
        add(n===10?"injector":"coilRack",2.47,n===10?-2.4:2.47,1.06,1.37);
        break;
      case 12:at(items[2],2.42,.75,1.18,3.18);add("sampleCart",2.93,-2.28,1.52,.79);break;
      case 13:
        for(const [k,u] of [[1,-3.61],[2,3.61]])at(items[k],u,-1.65,2.38,2.08);
        for(const u of [-4.71,4.71])add("dining",u,1.61,2.38,2.08,"bench");
        at(items[3],7.92,.29,1.21,3.28);add("bin",7.84,-2.44,.84,.89);
        add("canteen",-4.44,3.75,4.71,.82);break;
      case 14:add("wash",2.86,3.52,3.31,.97);break;
      case 15:add("cargoCart",3.69,-2.92,2.14,1.03);break;
      case 16:add("phlebotomy",2.16,2.88,1.01,1.06);break;
      case 17:add("crash",-2.69,2.68,1.04,1.16);break;
      case 18:add("screen",-3.04,.58,.105,2.66,"unit");break;
      case 19:case 20:case 26:
        at(items[1],3.65,n===26?.91:-.15,1.36,n===20?1.34:2.94);
        add("rowSeats",n===19?-3.12:-2.91,n===26?1.92:2.18,n===26?2.88:2.42,.78,"bench");
        if(n===20)add("rowSeats",2.97,2,2.96,.78,"bench");
        break;
      case 21:case 22:case 28:case 29:{
        const accessible=n===29;
        const first=accessible?-1.42:n===21?-.58:n===28?-2.06:-2.83;
        const span=accessible?2.48:n===21?1.58:n===28?1.72:1.97;
        const count=n===22||n===28?2:1;
        for(let j=0;j<=count;j++){
          const v=first+span*j;
          add("divider",3.30,v,1.64,.065,"unit");
          if(j===count)continue;
          add("openLeaf",2.49,v+.32,.07,.57,"unit");
          if(j===0)at(items[1],3.64,v+.61*span,.89,.7);
          else add("wc",3.64,v+.61*span,.89,.7);
        }
        if(n===21)for(const v of [-2.6,-1.41])add("urinal",3.78,v,.59,.77);
        if(n===28)add("infantShelf",-3.61,-2.45,.85,1.13);
        add("bin",-2.08,2.48,.61,.69);
        break;
      }
      case 23:at(items[1],2.69,.59,1.51,2.47);add("phlebotomy",2.35,-2.54,1.23,.94);break;
      case 24:
        // Two parallel shelf runs with a clear central walk to checkout.
        at(items[1],4.34,0,.94,4.8);
        for(const s of [-1,1])add("grocery",s*1.84,0,.7,3.54,"unit");
        add("drinks",-4.02,2.78,1.18,1.83,"unit");
        add("basket",2.29,-3,.99,.83);break;
      case 25:
        at(items[1],4.21,.44,1.18,3.56);
        add("screens",3.58,-2.65,1.86,.85,"unit");break;
      case 27:at(items[1],3.6,.66,1.23,3.67);break;
      // These small bays share side doors. Fit instruments against the
      // back wall, away from the path between the adjacent rooms.
      case 32:case 33:case 37:case 38:case 42:case 43:case 47:case 48:{
        const u=items[0].x>r.x?-2.15:2.15;
        const model=({32:"spirometer",33:"caseFiles",37:"eyeChair",38:"entChair",42:"gauze",
          43:"suture",47:"battery",48:"linen"})[n];
        if(r.links.length===1)add(model,Math.sign(u)*2.34,0,1.41,1.01,[47,48].includes(n)?"unit":"cart");
        else add(model,u,1.93,1.41,1.01,n===33?"unit":"cart");
        break;
      }
    }
  }
  // Keep the second vehicle at the front entrance. The rear of the
  // relocated van faces the clear path to the existing west opening.
  Object.assign(props.find(p=>p.kind==="ambulance"&&p.x<0),{x:-55,z:-19,dir:1});
}

// These are the centres of the painted paths, in host metres. Keep the
// lobby bends outside the two seat rows and the reception counter.
export const outpatientPaths={
  registration:[[.08,39.81],[.08,28.77],[20.75,28.77],[20.75,30.1]],
  triage:[[20.75,28.36],[.49,28.36],[.49,8.09],[3.39,8.09],[3.39,-.44],[-3.33,-.44],
    [-3.33,-7.48],[-6.23,-7.48],[-6.23,-22.65],[-20,-22.65],[-20,-30]],
  emergency:[[-48.23,-9.984],[-32,-9.984],[-32,-11.42]],
  west:[[-47.18,-9.984],[-47.18,.382],[-11.54,.382]],
  imaging:[[-14.1,-11.39],[-14.1,-9.55],[10.6,-9.55],[10.6,-11.41]],
  ct:[[0,-11.38],[0,-.73]],
  laboratory:[[.37,-9.21],[25.5,-9.21],[25.5,-11.43]],
  pharmacy:[[2.98,1.13],[2.98,9.46],[21.5,9.46],[21.5,10.42]],
  left:[[-11,-.277],[-43,-.277]],right:[[11,-.277],[43,-.277]],
  ambulance:[[-55,-15.74],[-51.621,-15.74],[-51.621,-10.056],[-48.23,-10.056]]
};
