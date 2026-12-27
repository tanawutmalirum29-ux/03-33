import * as T from "three";
import {height} from "./stairs.js";
import {elevation,ceiling,isHospitalFloor} from "./hospital-plan.js";
import {sight} from "./floor.js";
import {questFailures} from "./quest-completion.js";

const MAX_LINKS=8,MAX_ENDPOINTS=16,MAX_SHOCKS=8,SEGMENTS=80,SPARK_DIRECTIONS=6;
const BREAK_SECONDS=.42,PULSE_SECONDS=.72;
const finite=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)&&Number.isFinite(q.floor);
const idOf=l=>String(l.id??l.owner)+":"+String(l.source?.id??"")+":"+String(l.target?.id??"");
const number=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const clock=q=>number(q?.remaining,number(q?.ttl));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const fract=n=>n-Math.floor(n);
const noise=(i,seed)=>fract(Math.sin(i*47.641+seed*18.71)*43758.5453123)*2-1;
const unitPulse=(u,p)=>p<0||p>1.1?0:Math.max(0,1-Math.abs(u-p)*13)**2;
const pointY=(game,q)=>height({...q,v2:!!game.dorm})+.95;

// Ordinary room slabs draw only the active floor outside a stairwell.
// Clip this long world line to that floor as well, so a cable cannot show
// through a deliberately unrendered floor or its invisible walls.
export function taskLinkFloorBand(game,viewer){
  const floor=viewer.floor;
  if(isHospitalFloor(floor)){
    const y=elevation(floor);
    return [y-.06,y+(Number.isFinite(ceiling(floor))?ceiling(floor):4)+.025];
  }
  const y=height({x:0,z:0,floor,v2:!!game.dorm});
  return [y-.06,y+3.8+.025];
}

// Batched perspective-correct camera-facing ribbons. WebGL native lines
// are only one pixel on many phones. A ribbon permits a bright white core
// and a soft cyan halo using one material and one draw per batch, with
// real depth testing (no x-ray outline or light sources).
function makeRibbonBatch(scene,maxSegments,name){
  const maxVertices=maxSegments*4;
  const positions=new Float32Array(maxVertices*3),tangents=new Float32Array(maxVertices*3);
  const style=new Float32Array(maxVertices*4),index=new Uint16Array(maxSegments*6);
  for(let s=0;s<maxSegments;s++){
    const i=s*4,j=s*6;index.set([i,i+2,i+1,i+1,i+2,i+3],j);
  }
  const geo=new T.BufferGeometry();
  const attr=(a,n)=>new T.BufferAttribute(a,n).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position",attr(positions,3));geo.setAttribute("tangentDir",attr(tangents,3));geo.setAttribute("ribbon",attr(style,4));
  geo.setIndex(new T.BufferAttribute(index,1));geo.setDrawRange(0,0);
  const mat=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{floorBand:{value:new T.Vector2(-100,100)},viewer:{value:new T.Vector3()},visibleRange:{value:100}},
    vertexShader:`
      attribute vec3 tangentDir;attribute vec4 ribbon;
      varying vec3 vWorld;varying vec3 vStyle;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        vec3 td=mat3(modelViewMatrix)*tangentDir;
        vec3 n=cross(td,mv.xyz);
        float len=max(length(n),.00001);
        n=len>.00002?n/len:vec3(0.,1.,0.);
        mv.xyz+=n*ribbon.x*ribbon.y;
        vWorld=position;vStyle=vec3(ribbon.x,ribbon.z,ribbon.w);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vWorld;varying vec3 vStyle;
      uniform vec2 floorBand;uniform vec3 viewer;uniform float visibleRange;
      void main(){
        if(vWorld.y<floorBand.x||vWorld.y>floorBand.y)discard;
        float dist=distance(vWorld,viewer);
        if(dist>visibleRange)discard;
        float x=abs(vStyle.x);
        float glow=pow(max(0.,1.-x),1.75);
        float core=1.-smoothstep(.06,.23,x);
        float pulse=clamp(vStyle.y,0.,1.0);
        vec3 col=mix(vec3(.018,.39,1.0),vec3(.8,.98,1.),core);
        col=mix(col,vec3(.98,1.,1.),pulse*.45);
        float attenuation=1.-smoothstep(visibleRange*.88,visibleRange,dist);
        float a=(.52*glow+.86*core)*(1.+pulse*.46)*vStyle.z*attenuation;
        gl_FragColor=vec4(col,clamp(a,0.,1.));
      }`,
  });
  const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=12;scene.add(mesh);
  let count=0;
  function start(){
    count=0;mesh.visible=false;geo.setDrawRange(0,0);
  }
  function append(ax,ay,az,bx,by,bz,width,energyA,energyB,alpha,atx,aty,atz,btx,bty,btz){
    if(count>=maxSegments)return;
    const dX=bx-ax,dY=by-ay,dZ=bz-az;
    if(dX*dX+dY*dY+dZ*dZ<1e-7)return;
    const s=count++*4;
    for(let v=0;v<4;v++){
      const p=v+s,i=p*3,j=p*4,end=v>=2;
      positions[i]=end?bx:ax;positions[i+1]=end?by:ay;positions[i+2]=end?bz:az;
      tangents[i]=end?(btx??dX):(atx??dX);tangents[i+1]=end?(bty??dY):(aty??dY);tangents[i+2]=end?(btz??dZ):(atz??dZ);
      style[j]=v%2?1:-1;style[j+1]=width;style[j+2]=end?energyB:energyA;style[j+3]=alpha;
    }
  }
  function finish(game,viewer,range){
    if(!count)return;
    mat.uniforms.floorBand.value.fromArray(taskLinkFloorBand(game,viewer));
    mat.uniforms.viewer.value.set(viewer.x,pointY(game,viewer),viewer.z);
    mat.uniforms.visibleRange.value=range;
    geo.attributes.position.needsUpdate=geo.attributes.tangentDir.needsUpdate=geo.attributes.ribbon.needsUpdate=true;
    geo.setDrawRange(0,count*6);mesh.visible=true;
  }
  function dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();}
  return {mesh,start,append,finish,dispose};
}

// Local visual history, never sent to another actor. Route points are
// interpolated from the two authorized station coordinates, with animated
// jitter around a straight line, not player positions.
function beam(game,l,batch,t,pulseAge,breakAge,points){
  const a=l.source,b=l.target,dx=b.x-a.x,dy=pointY(game,b)-pointY(game,a),dz=b.z-a.z,dist=Math.hypot(dx,dy,dz);
  if(dist<.07)return;
  const y=pointY(game,a),n=clamp(Math.ceil(dist/.48),5,SEGMENTS),len=Math.hypot(dx,dz);
  const nx=len>1e-5?dz/len:1,nz=len>1e-5?-dx/len:0,seed=number(Number(l.owner),0)+a.x*.024+a.z*.031;
  const frame=Math.floor(t*15),blend=fract(t*15),pulse=pulseAge>=0?pulseAge/PULSE_SECONDS:-1;
  const fading=breakAge>=0?clamp(1-breakAge/BREAK_SECONDS,0,1):1;
  if(fading<=0)return;
  for(let i=0;i<=n;i++){
    const u=i/n,amp=Math.min(.32,dist*.11)*Math.sin(Math.PI*u),k=i*3;
    const j=(noise(i,seed+frame)*(1-blend)+noise(i,seed+frame+1)*blend)*amp;
    const jy=(noise(i+71,seed+frame)*(1-blend)+noise(i+71,seed+frame+1)*blend)*amp*.75;
    points[k]=a.x+u*dx+nx*j;
    points[k+1]=y+u*dy+jy;
    points[k+2]=a.z+u*dz+nz*j;
  }
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n;
    // Cut a widening gap down the middle, then fade both disconnected
    // pieces. It is a visual effect only, never delays logical detaching.
    if(breakAge>=0&&Math.abs((u+v)*.5-.5)<.055+.30*(1-fading))continue;
    const k=i*3,j=k+3,prev=Math.max(0,k-3),next=Math.min(n*3,j+3);
    const pA=unitPulse(u,pulse),pB=unitPulse(v,pulse),w=.108+.068*Math.max(pA,pB);
    batch.append(points[k],points[k+1],points[k+2],points[j],points[j+1],points[j+2],w,pA,pB,fading*(.75+.25*Math.sin(t*29+i*1.71)**2),
      points[j]-points[prev],points[j+1]-points[prev+1],points[j+2]-points[prev+2],
      points[next]-points[k],points[next+1]-points[k+1],points[next+2]-points[k+2]);
  }
}
function spark(game,q,batch,t,{strength=1,shock=false}={}){
  const y=pointY(game,q),seed=q.x*.06+q.z*.046,phase=t*(shock?21:12);
  for(let i=0;i<SPARK_DIRECTIONS;i++){
    const a=i*Math.PI/3+phase*.145+noise(i,seed)*.5,rad=(.12+.12*strength)*(.7+.3*Math.sin(phase+i*2.5));
    const dx=Math.sin(a)*rad,dz=Math.cos(a)*rad,dy=(noise(i+1,seed+Math.floor(phase))*.14+.10)*strength;
    const middleX=q.x+dx*.56+dz*.15,middleZ=q.z+dz*.56-dx*.15,middleY=y+dy*.48+.035;
    const alpha=(.52+.4*Math.sin(phase*1.27+i)**2)*Math.min(1,strength),w=shock?.067:.045;
    batch.append(q.x,y,q.z,middleX,middleY,middleZ,w,.8,.25,alpha);
    batch.append(middleX,middleY,middleZ,q.x+dx,y+dy,q.z+dz,w,.25,.12,alpha*.78);
  }
}
function makePins(scene){
  const geo=new T.RingGeometry(.14,.24,24),glyph=new T.Shape();
  glyph.moveTo(-.015,.15);glyph.lineTo(-.10,-.015);glyph.lineTo(-.025,-.015);glyph.lineTo(-.05,-.16);glyph.lineTo(.105,.025);glyph.lineTo(.026,.025);glyph.lineTo(.05,.15);glyph.closePath();
  const bolt=new T.ShapeGeometry(glyph),pins=[];
  for(let i=0;i<MAX_SHOCKS;i++){
    const mat=new T.MeshBasicMaterial({color:0x58dfff,transparent:true,opacity:.95,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false});
    const g=new T.Group();g.name="taskLinkShockNotice";g.add(new T.Mesh(geo,mat),new T.Mesh(bolt,mat));
    for(const m of g.children){m.renderOrder=10001;m.frustumCulled=false;}
    scene.add(g);g.visible=false;pins.push({g,mat});
  }
  return {pins,hide(){for(const p of pins)p.g.visible=false;},dispose(){for(const p of pins){p.mat.dispose();p.g.removeFromParent();}geo.dispose();bolt.dispose();}};
}

export function createTaskLinkVisual(scene){
  const cables=makeRibbonBatch(scene,MAX_LINKS*SEGMENTS,"taskLinkCables");
  const sparks=makeRibbonBatch(scene,(MAX_ENDPOINTS+MAX_SHOCKS)*SPARK_DIRECTIONS*2,"taskLinkSparks");
  const pins=makePins(scene),history=new Map(),seen=new WeakMap(),points=new Float32Array((SEGMENTS+1)*3);
  let lastRole=null,lastMap=null,lastTime=-Infinity;
  function hide(reset=false){
    cables.start();sparks.start();pins.hide();
    if(reset){history.clear();lastRole=lastMap=null;}
  }
  function update(game,viewer,camera,projected,{time=0,hunter=false,allowed=true,range=70}={}){
    hide();
    if(!game||game.result||!viewer||!finite(viewer)||!allowed||viewer.hidden||viewer.transit||!projected){hide(true);return;}
    // A caller's role and its recipient projection must agree. Never use
    // human data to render on a hunter/spectator camera, even locally.
    const role=hunter?"hunter":"human";
    if(projected.role!==role){hide(true);return;}
    const map=game.hospital?"hospital":game.dorm?"dorm":"classic";
    if(lastRole!==role||lastMap!==map||time<lastTime||time-lastTime>1.5)history.clear();
    lastRole=role;lastMap=map;lastTime=time;
    if(!seen.has(projected))seen.set(projected,time);
    const elapsed=Math.max(0,time-seen.get(projected));
    if(hunter){
      history.clear();
      let n=0;
      // Only the already-recipient-filtered endpoints, never links/source/
      // target from the authoritative game. Extra LOS and floor guards.
      for(const q of projected.endpoints||[]){
        if(n>=MAX_ENDPOINTS)break;
        if(!finite(q)||q.floor!==viewer.floor||Math.hypot(viewer.x-q.x,viewer.z-q.z)>range||!sight(viewer,q,game))continue;
        spark(game,q,sparks,time,{strength:1+clamp(number(q.progress),0,1)*.7});n++;
      }
    }else{
      let n=0;
      // Terminal records retained briefly by host preserve the final
      // 100% pulse if the link ends in that same simulation event.
      for(const l of [...(projected.links||[]),...(projected.endedLinks||[])]){
        if(n>=MAX_LINKS)break;
        if(!finite(l.source)||!finite(l.target))continue;
        const key=idOf(l),known=history.get(key),done=(projected.endedLinks||[]).includes(l),
          count=number(l.transferred,number(l.applied,number(l.earned))),seq=number(l.eventSeq);
        const old=known||{link:l,count,seq,pulseAt:-Infinity,breakAt:-Infinity};
        if(count>old.count)old.pulseAt=time;
        if(!known&&done&&l.endReason==="completed"&&count>0)old.pulseAt=time;
        old.link=l;old.count=count;old.seq=seq;old.seen=time;old.terminal=done;
        if(done){if(!Number.isFinite(old.breakAt))old.breakAt=l.endReason&&l.endReason!=="completed"?time:Math.max(time,old.pulseAt+PULSE_SECONDS*.85);}
        else old.breakAt=-Infinity;
        history.set(key,old);n++;
      }
      for(const [key,h] of history){
        if(h.seen!==time&&!Number.isFinite(h.breakAt))h.breakAt=time;
        if(Number.isFinite(h.breakAt)&&time-h.breakAt>BREAK_SECONDS){if(!h.terminal||h.seen!==time)history.delete(key);continue;}
        const pulseAge=time-h.pulseAt,breakAge=Number.isFinite(h.breakAt)?time-h.breakAt:-1;
        beam(game,h.link,cables,time,pulseAge,breakAge,points);
        for(const q of [h.link.source,h.link.target])if(q.floor===viewer.floor&&Math.hypot(q.x-viewer.x,q.z-viewer.z)<=range){
          spark(game,q,sparks,time,{strength:breakAge>=0?Math.max(.05,1-breakAge/BREAK_SECONDS):1+.5*unitPulse(q===h.link.target?1:0,pulseAge/PULSE_SECONDS)});
        }
      }
    }
    let i=0;
    const notices=hunter?(projected.shockNotices|| (projected.shockNotice?[projected.shockNotice]:[])):(projected.shocks||[]);
    for(const q of notices){
      if(i>=MAX_SHOCKS)break;
      const remaining=clock(q)-elapsed;
      if(!finite(q)||remaining<=0||q.floor!==viewer.floor)continue;
      // Sparks are always occluded like a normal world effect. Position
      // notices intentionally pierce walls for exactly their given TTL;
      // skip the extra pin if the existing quest-failure pin already
      // marks that same fixed spot.
      // Survivors can see the static source machine burst, not a stream
      // of moving player coordinates. Hunters have deliberately never
      // received the opposite endpoint, so their local burst can only
      // use the authorized fixed worker shock point.
      const source=!hunter?(projected.endedLinks||[]).find(l=>l.endReason==="detached"&&l.source?.floor===q.floor&&Math.hypot(l.source.x-q.x,l.source.z-q.z)<2.6)?.source:null;
      const burstAt=finite(source)?source:q;
      if(remaining>4.2&&Math.hypot(burstAt.x-viewer.x,burstAt.z-viewer.z)<=range&&sight(viewer,burstAt,game))
        spark(game,burstAt,sparks,time,{strength:1.9*Math.min(1,(remaining-4.2)/.35),shock:true});
      if(hunter&&camera&&!questFailures(game).some(p=>p.floor===q.floor&&Math.hypot(p.x-q.x,p.z-q.z)<.30)){
        const {g,mat}=pins.pins[i];g.visible=true;
        g.position.set(q.x,pointY(game,q)+.34,q.z);g.quaternion.copy(camera.quaternion);
        g.scale.setScalar(clamp(g.position.distanceTo(camera.position)/12,1,3));mat.opacity=Math.min(.95,.42+remaining*.2);
      }
      i++;
    }
    cables.finish(game,viewer,range);sparks.finish(game,viewer,range);
  }
  function dispose(){hide(true);cables.dispose();sparks.dispose();pins.dispose();}
  return {hide,update,dispose};
}
