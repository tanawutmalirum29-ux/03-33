// An antique glass-plate field camera and lens-aligned 3D projection.
// Camera location is authored by the host. Local convention is +Z forward
// along the optical axis and Y=0 at the floor (the standard hunter rig).
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export const OSMAN_CAMERA_MODEL=Object.freeze({
  lens:Object.freeze({x:0,y:1.42,z:.44}),
  release:Object.freeze({x:-.22,y:1.644,z:-.22}),
  grip:Object.freeze({x:.22,y:1.45,z:-.265}),
  tripodRadius:.42,
  portal:Object.freeze({x:0,y:1.13,z:1.2,width:1.44,height:2.26}),
});
const wood=0x795439,woodDark=0x503922,brass=0x987e50,brassLight=0xc2a36a,brassDark=0x5b492d;
const coal=0x252320,cloth=0x3b2b26,clothFold=0x211916;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const UP=new T.Vector3(0,1,0);
function batch(root,mats){
  const parts=new Map();
  function add(geometry,color,mat="plain"){
    // Use the same tint attribute as the game's actor surface shader.
    const c=new T.Color(color).convertLinearToSRGB();
    const tint=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<tint.length;i+=3)c.toArray(tint,i);
    geometry.setAttribute("tint",new T.BufferAttribute(tint,3));
    if(!parts.has(mat))parts.set(mat,[]);
    parts.get(mat).push(geometry);
  }
  const box=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>{
    const g=new T.BoxGeometry(w,h,d);g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);add(g,c);
  };
  const cylinder=(x,y,z,r1,r2,h,c,rx=0,ry=0,rz=0,segments=20)=>{
    const g=new T.CylinderGeometry(r1,r2,h,segments,1);
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);add(g,c);
  };
  const torus=(x,y,z,r,rim,c,rx=0,ry=0)=>{
    const g=new T.TorusGeometry(r,rim,7,24);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);add(g,c);
  };
  function shaft(a,b,r1,r2,c,segments=8){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);
    const g=new T.CylinderGeometry(r2,r1,dir.length(),segments,1);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP,dir.normalize()));g.translate(...start.lerp(end,.5).toArray());add(g,c);
  }
  function finish(){
    for(const [key,geos] of parts){
      const mesh=new T.Mesh(mergeGeometries(geos),mats[key]??mats.plain);
      root.add(mesh);mesh.name=root.name+":"+key;
      for(const g of geos)g.dispose();
    }
    parts.clear();
  }
  return {add,box,cylinder,torus,shaft,finish};
}
function bellows(b){
  // Actual pleated rectangular bellows, narrowing from rear plate to lens
  // carrier. Alternating valleys/ridges cast the accordion silhouette.
  const positions=[],uv=[],indices=[];
  const n=17;
  for(let i=0;i<=n;i++){
    const t=i/n,z=-.035+.276*t,ridge=i%2===0?1.0:.86;
    const w=(.205-.089*t)*ridge,h=(.155-.056*t)*ridge;
    // Corner points follow thin diagonal crease rather than simple slabs.
    const pts=[[-w,-h*.86],[-w*.9,-h],[w*.90,-h],[w,-h*.86],[w,h*.86],[w*.90,h],[-w*.9,h],[-w,h*.86]];
    for(let j=0;j<=8;j++){
      const [x,y]=pts[j%8];positions.push(x,1.42+y,z);uv.push(j/8,t);
      if(i&&j){const k=i*9+j;indices.push(k-10,k-9,k,k-10,k,k-1);}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();b.add(geo,cloth);
  // Subtle ridge seams and ageing, actual raised wooden front trim.
  for(let i=2;i<n;i+=2){
    const t=i/n,w=.205-.089*t,h=.155-.056*t,z=-.035+.276*t;
    b.box(0,1.42+h,z,w*1.81,.006,.009,clothFold);
    b.box(0,1.42-h,z,w*1.81,.006,.009,clothFold);
    for(const x of [-w,w])b.box(x,1.42,z,.006,h*1.72,.009,clothFold);
  }
}
function portalGeometry(){
  const {lens,portal:p}=OSMAN_CAMERA_MODEL,a=[lens.x,lens.y,lens.z],x=p.width*.5,y=p.height*.5;
  // Rectangular frustum starts at the actual round lens aperture, ending in
  // a vertical full-height doorway. It has volume from every viewing angle.
  const start=[[-.046,a[1]-.046,a[2]],[.046,a[1]-.046,a[2]],[.046,a[1]+.046,a[2]],[-.046,a[1]+.046,a[2]]];
  const end=[[-x,p.y-y,p.z],[x,p.y-y,p.z],[x,p.y+y,p.z],[-x,p.y+y,p.z]];
  const pos=[],idx=[],uv=[];
  const edge=[[1,0],[0,0],[0,1],[1,1]];
  for(let i=0;i<4;i++){
    const j=(i+1)%4,k=pos.length/3;pos.push(...start[i],...end[i],...end[j],...start[j]);idx.push(k,k+1,k+2,k,k+2,k+3);
    // Each ray carries the tint of its strip of the photographic plate.
    uv.push(...edge[i],...edge[i],...edge[j],...edge[j]);
  }
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function developPlate(shader){
  // The game surface shaders already write display intensities. Develop
  // these into a warm silver print before MeshBasic's output conversion.
  shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
    #ifdef USE_MAP
      vec2 filmUV=vMapUv;
      if(!gl_FrontFacing)filmUV.x=1.-filmUV.x;
      vec3 image=texture2D(map,filmUV).rgb;
      float grey=dot(image,vec3(.2126,.7152,.0722));
      vec2 q=filmUV*2.-1.;
      float vignette=1.-.34*smoothstep(.36,1.8,dot(q,q));
      float grain=fract(sin(dot(floor(filmUV*vec2(224.,352.)),vec2(12.99,78.23)))*43758.54);
      float printValue=(.065+1.28*grey+.035*grain)*vignette;
      diffuseColor.rgb*=pow(vec3(printValue),vec3(2.0));
    #endif`);
}
function makeProjection(){
  const group=new T.Group();group.name="osman-projection";group.visible=false;
  const transparent={transparent:true,depthWrite:false,side:T.DoubleSide,color:0xe9e0c5,toneMapped:false};
  const beamMaterial=new T.MeshBasicMaterial({...transparent,opacity:.095,blending:T.AdditiveBlending});
  const beam=new T.Mesh(portalGeometry(),beamMaterial);beam.name="lens-volume";beam.renderOrder=1;group.add(beam);
  const {portal:l}=OSMAN_CAMERA_MODEL,paneMaterial=new T.MeshBasicMaterial({...transparent,color:0xd9d6ca,opacity:.22});
  paneMaterial.onBeforeCompile=developPlate;
  const pane=new T.Mesh(new T.PlaneGeometry(l.width,l.height),paneMaterial);
  pane.name="portal-plane";pane.position.set(l.x,l.y,l.z);pane.renderOrder=2;group.add(pane);
  // The rear ground glass shows a centre crop of the same exposure.
  const glass=new T.Mesh(new T.PlaneGeometry(.31,.215),paneMaterial);
  const uv=glass.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setY(i,.5+(uv.getY(i)-.5)*.215/.31*l.width/l.height);
  glass.name="ground-glass";glass.position.set(0,1.42,-.235);glass.renderOrder=2;group.add(glass);
  const frameMaterial=new T.MeshBasicMaterial({...transparent,color:0xf3e9c8,opacity:.74});
  const border=new T.Group();border.name="portal-rim";border.position.set(l.x,l.y,l.z-.003);border.renderOrder=3;group.add(border);
  const w=l.width,h=l.height;
  for(const side of [-1,1]){
    const horizontal=new T.Mesh(new T.BoxGeometry(w+.025,.021,.026),frameMaterial);
    horizontal.position.set(0,side*h*.5,0);border.add(horizontal);
    const vertical=new T.Mesh(new T.BoxGeometry(.021,h-.024,.026),frameMaterial);
    vertical.position.set(side*w*.5,0,0);border.add(vertical);
  }
  // Only a few slow photographic exposure-lines, not a fullscreen shader.
  const lineMaterial=new T.MeshBasicMaterial({...transparent,color:0xf4edd5,opacity:.20,blending:T.AdditiveBlending});
  const lines=[];
  for(let i=0;i<5;i++){
    const m=new T.Mesh(new T.PlaneGeometry(w*.97,.018),lineMaterial);m.renderOrder=3;m.position.set(0,0,l.z+.003);group.add(m);lines.push(m);
  }
  const lensFlashMaterial=new T.MeshBasicMaterial({...transparent,color:0xfff3d5,opacity:0,blending:T.AdditiveBlending});
  const flash=new T.Mesh(new T.CircleGeometry(.109,24),lensFlashMaterial);
  flash.position.set(0,OSMAN_CAMERA_MODEL.lens.y,OSMAN_CAMERA_MODEL.lens.z+.005);flash.visible=false;flash.renderOrder=4;
  return {group,beam,beamMaterial,pane,paneMaterial,border,frameMaterial,lines,lineMaterial,flash,lensFlashMaterial};
}
export function makeOsmanCameraModel(mats){
  if(!mats?.plain)throw Error("Osman camera requires the world plain material");
  const root=new T.Group();root.name="osman-camera";
  const stand=new T.Group();stand.name="wood-tripod";root.add(stand);const b=batch(stand,mats);
  for(let i=0;i<3;i++){
    const a=(i*2*Math.PI/3)-Math.PI/2,dx=Math.cos(a),dz=Math.sin(a);
    const top=[dx*.071,1.16,dz*.071],foot=[dx*.37,.025,dz*.37];
    const along=t=>top.map((v,j)=>v+(foot[j]-v)*t);
    b.shaft(top,along(.58),.035,.045,wood);
    b.shaft(along(.50),foot,.024,.030,woodDark);
    for(const t of [.09,.46,.60,.88])b.shaft(along(t-.021),along(t+.021),.041,.041,brassDark);
    b.cylinder(foot[0],.025,foot[2],.047,.043,.05,brassDark);
    const bind=along(.61);b.shaft(bind,[0,.495,0],.011,.011,brassDark);
    const screw=along(.47);
    b.shaft(screw,[screw[0]+dx*.055,screw[1],screw[2]+dz*.055],.017,.018,brassLight);
  }
  b.cylinder(0,1.14,0,.143,.105,.105,brassDark,0,0,0,20);
  b.cylinder(0,1.22,0,.078,.078,.09,brassLight);
  b.box(0,1.215,.046,.31,.065,.62,woodDark);
  for(const x of [-.09,.09])b.box(x,1.253,.05,.023,.015,.57,brassLight);
  b.finish();
  const body=new T.Group();body.name="glass-plate-body";root.add(body);const c=batch(body,mats);
  c.box(0,1.42,-.124,.493,.388,.162,wood);
  // Four-frame construction (not painted rectangle): wooden rail, inset
  // ground glass, exposed dovetails, brass-capped corners & dark slide.
  c.box(0,1.42,-.219,.372,.273,.016,coal);
  c.box(0,1.42,-.228,.315,.224,.009,0x8b8d83);
  for(const side of [-1,1]){
    c.box(side*.205,1.42,-.226,.038,.337,.034,woodDark);
    c.box(0,1.42+side*.167,-.226,.445,.034,.034,woodDark);
    c.box(side*.24,1.42,-.101,.022,.375,.117,woodDark);
    for(const y of [1.253,1.586]){
      c.box(side*.228,y,-.207,.033,.036,.051,brass);
      c.box(side*.221,y,-.039,.034,.035,.038,brass);
    }
  }
  for(const x of [-.225,.225])for(const y of [1.265,1.575])c.cylinder(x,y,-.239,.006,.006,.010,brassLight,Math.PI/2);
  c.box(0,1.635,-.19,.31,.023,.05,woodDark);
  c.box(-.062,1.649,-.19,.12,.016,.025,brass);
  // Thumb release above the rear left stile and a brass grip on the right.
  const {release,grip}=OSMAN_CAMERA_MODEL;
  c.cylinder(release.x,release.y-.034,release.z,.019,.022,.035,brassDark);
  c.cylinder(release.x,release.y-.008,release.z,.017,.018,.017,brassLight);
  c.shaft([grip.x,grip.y-.08,grip.z+.011],[grip.x,grip.y+.04,grip.z+.011],.015,.015,brassLight);
  c.shaft([-.235,1.31,-.07],[-.252,1.31,-.075],.032,.033,brassLight,18);
  c.shaft([.235,1.31,-.07],[.270,1.31,-.075],.028,.029,brassLight,18);
  // Fine stained vertical-grain mouldings, hinge and slide hardware.
  for(let i=0;i<9;i++){
    const x=-.181+i*.044;
    c.box(x,1.587,-.222,.003,.026,.002,0x967251);
    c.box(x,1.259,-.222,.003,.026,.002,0x967251);
  }
  bellows(c);
  c.box(0,1.42,.256,.282,.261,.031,woodDark);
  c.box(0,1.42,.279,.253,.236,.018,wood);
  for(const x of [-.117,.117])for(const y of [1.323,1.518])c.cylinder(x,y,.293,.0065,.0065,.014,brass,Math.PI/2);
  c.cylinder(0,1.42,.310,.106,.106,.045,brassDark,Math.PI/2);
  c.cylinder(0,1.42,.356,.087,.088,.095,brass,Math.PI/2);
  for(let i=0;i<16;i++){
    const a=i*2*Math.PI/16;
    c.box(Math.cos(a)*.088,1.42+Math.sin(a)*.088,.355,.008,.010,.059,brassDark,0,0,a);
  }
  c.cylinder(0,1.42,.414,.116,.116,.044,brassLight,Math.PI/2);
  c.torus(0,1.42,.437,.097,.012,brassDark);
  c.cylinder(0,1.42,.434,.084,.084,.006,0x182024,Math.PI/2);
  c.cylinder(-.022,1.438,.439,.025,.025,.002,0x70898a,Math.PI/2,0,0,16);
  c.torus(0,1.42,.440,.060,.003,0x4b6462);
  c.shaft([.10,1.35,.266],[.169,1.302,.286],.009,.011,brassLight);
  c.finish();
  const fx=makeProjection();root.add(fx.group,fx.flash);
  root.userData.osmanCamera={body,...fx};
  root.userData.ownedMaterials=[fx.beamMaterial,fx.paneMaterial,fx.frameMaterial,fx.lineMaterial,fx.lensFlashMaterial];
  return root;
}
// Values are authoritative replicated flags (open, shutter flash and
// collapse progress 0..1); no client creates or refreshes the world.
export function poseOsmanCamera(root,state={},dt=0,t=0){
  const f=root?.userData?.osmanCamera;if(!f)return;
  const open=!!state.open,collapse=clamp(Number(state.collapse)||0,0,1);
  const flux=open?(1-collapse*.92):0;
  const shot=typeof state.flash==="number"?clamp(state.flash,0,1):state.flash?1:0;
  f.group.visible=open&&collapse<1;
  f.flash.visible=shot>0;f.lensFlashMaterial.opacity=.82*shot;
  f.flash.scale.setScalar(1+.35*shot);
  if(!f.group.visible)return;
  f.beamMaterial.opacity=(.14+.018*Math.sin(t*5))*flux;
  f.paneMaterial.opacity=(.76+.012*Math.sin(t*2.5))*flux;
  f.frameMaterial.opacity=(.64+.06*Math.sin(t*4.3))*flux;
  f.lineMaterial.opacity=.095*flux;
  // Do not move the optical end-point: collision trigger remains at the
  // authored portal during its lifetime. Only opacity and texture animate.
  for(let i=0;i<f.lines.length;i++){
    const v=((t*.084+i/f.lines.length)%1+1)%1;
    f.lines[i].position.y=OSMAN_CAMERA_MODEL.portal.height*v;
  }
}
export function setOsmanPlate(root,plate,worldId){
  const f=root.userData.osmanCamera;
  f.plate?.dispose();
  f.plate=plate;f.worldId=worldId;
  for(const m of [f.paneMaterial,f.beamMaterial]){
    m.map=plate?.texture??null;
    m.needsUpdate=true;
  }
}
export function disposeOsmanCameraModel(root){
  root.userData.osmanCamera.plate?.dispose();
  root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
  for(const m of root.userData.ownedMaterials??[])m.dispose();
  root.removeFromParent();
}
