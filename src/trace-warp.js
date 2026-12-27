import * as T from "three";
import { height } from "./stairs.js";

// All timing is cosmetic. Only an increment of the server's arrival sequence
// can start a landing. Closing a warning, cancelling or stunning cannot do it.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const fall=.23,after=.55;
export function landingPose(age){
  if(age<0||age>=fall+after)return null;
  const drop=clamp(age/fall),impact=clamp((age-fall)/after);
  return {lift:4.905*fall*fall*(1-drop*drop),drop,impact,
    recoil:Math.sin(Math.PI*smooth(impact))*(1-impact)**2};
}

const vertex=`varying vec2 coord;
void main(){
  coord=uv*2.-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const sealFragment=`varying vec2 coord;
uniform float phase,burst,alpha,spin;
float band(float d,float w){return 1.-smoothstep(w,w+max(.009,fwidth(d)),abs(d));}
void main(){
  float r=length(coord),a=atan(coord.y,coord.x+.00001);
  float scratch=.008*sin(13.*a+spin)+.006*cos(7.*a-spin);
  float edge=.87+scratch;
  float rim=band(r-edge,.012)+.36*band(r-.8,.006);
  float sweep=step(fract(.25-a/6.283185),phase)*band(r-.74,.023);
  float inner=band(r-.63,.009)*smoothstep(-.15,.18,cos(9.*a+spin));
  float teeth=band(sin(16.*a),.085)*band(r-.541,.046);
  float cuts=band(sin(4.*a-spin),.06)*band(r-.63,.15);
  float haze=exp(-14.*abs(r-.79))+.43*exp(-6.*r*r);
  float ink=max(max(inner,teeth),cuts);
  float heat=max(sweep,.7*rim)+ink*.74;
  vec3 col=mix(vec3(.055,.008,.042),vec3(.91,.058,.14),min(1.,heat+.38*haze));
  col+=vec3(.55,.37,.18)*max(sweep,burst*rim);
  float shade=1.-smoothstep(.65,.96,r);
  gl_FragColor=vec4(col,alpha*min(.98,heat+.48*haze+.46*shade));
}`;

// Tapered strips wind in 3D around the open centre of the destination.
// Vary the coil radius along the height so the middle never hides a body.
function strands(){
  const vertices=[],indices=[];
  for(let j=0;j<6;j++){
    for(let i=0;i<=32;i++){
      const n=vertices.length/3;
      for(const side of [-1,1])vertices.push(j,i/32,side);
      if(i<32)indices.push(n,n+1,n+2,n+1,n+3,n+2);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  return geo;
}
const coilVertex=`uniform float spin,burst;
varying vec2 uvAt;
void main(){
  float strip=position.x,h=position.y,side=position.z;
  float t=strip*1.0472+spin*(.84+.16*cos(strip))+(h-.5)*(3.7+sin(strip*3.));
  float spread=sin(h*3.141593);
  float rad=.8-.45*spread+.083*sin(4.*h+strip+spin);
  float width=(.026+.093*mod(strip,2.))*spread;
  vec2 v=vec2(cos(t),sin(t))*rad+vec2(-sin(t),cos(t))*side*width;
  float y=h*(.87+.13*cos(2.*strip))*(1.-.7*burst);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v.x,y,v.y,1.);
  uvAt=vec2(side,h);
}`;
const coilFragment=`varying vec2 uvAt;
uniform float alpha,spin,phase;
void main(){
  float rim=1.-abs(uvAt.x),k=uvAt.y;
  float coal=.5+.5*sin(26.*k-3.*spin+uvAt.x);
  float line=pow(max(0.,rim),7.);
  vec3 c=mix(vec3(.043,.003,.042),vec3(.96,.075,.16),coal*.64+line*.54);
  c+=vec3(.42,.24,.12)*line*phase;
  gl_FragColor=vec4(c,alpha*(.46+.54*coal)*smoothstep(0.,.34,rim)*sin(3.14159*k));
}`;

// Each ember has a fixed launch angle, speed and phase. On impact its
// height follows a ballistic arc and it fades before it reaches the floor.
function embers(){
  const pts=[];
  for(let i=0;i<40;i++)pts.push(i*2.39996,(i*17%41)/41,(i*29%43)/43);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  return g;
}
const ashVertex=`uniform float spin,burst,progress;
varying float intensity;
void main(){
  float t=progress*.55,seed=position.z;
  float h=fract(position.y+spin*.104);
  float ang=position.x+spin+3.*h;
  float rad=.22+.46*seed;
  float y=h*(1.22+1.18*seed);
  intensity=sin(h*3.14159);
  if(burst>.5){
    ang=position.x;
    rad=.21+t*(1.13+1.44*position.y);
    y=.062+t*(1.28+1.69*seed)-4.905*t*t;
    intensity=(1.-progress)*smoothstep(0.,.06,y);
  }
  vec4 p=modelViewMatrix*vec4(cos(ang)*rad,y,sin(ang)*rad,1.);
  gl_PointSize=clamp((7.+seed*18.)/max(.1,-p.z),1.25,8.);
  gl_Position=projectionMatrix*p;
}`;
const ashFragment=`uniform float alpha;
varying float intensity;
void main(){
  vec2 xy=gl_PointCoord-.5;
  float d=1.-smoothstep(.02,.25,dot(xy,xy));
  gl_FragColor=vec4(1.,.16+.46*d,.11+.18*d,d*intensity*alpha);
}`;

// Screen-space edge wisps let first-person hunters feel the pull and
// impact without taking control of the camera, reticle or flashlight.
const edgeFragment=`varying vec2 coord;
uniform float strength,spin,burst;
void main(){
  float r=length(coord),a=atan(coord.y,coord.x+.0001);
  float edge=smoothstep(.48,1.28,r);
  float streak=pow(.5+.5*sin(27.*a+4.*sin(9.*a+spin)-r*5.+spin),6.);
  float fleck=.5+.5*sin(56.*a+6.*cos(11.*a-spin)+r*7.);
  float flare=streak*fleck+.34*burst;
  vec3 col=mix(vec3(.05,.004,.056),vec3(.88,.14,.25),flare);
  gl_FragColor=vec4(col,edge*strength*(.56+.44*streak));
}`;

export function createTraceWarp(scene){
  const plane=new T.PlaneGeometry(2,2),threads=strands(),dust=embers();
  const shader=(uniforms,vertexShader,fragmentShader)=>new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  });
  function build(name){
    const u={phase:{value:0},spin:{value:0},alpha:{value:0},burst:{value:0},progress:{value:0}};
    const root=new T.Group();root.name=name;root.visible=false;
    const seal=new T.Mesh(plane,shader(u,vertex,sealFragment));
    const coil=new T.Mesh(threads,shader(u,coilVertex,coilFragment));
    const sparks=new T.Points(dust,shader(u,ashVertex,ashFragment));
    seal.rotation.x=-Math.PI/2;seal.position.y=.036;
    coil.frustumCulled=sparks.frustumCulled=false;
    root.add(seal,coil,sparks);scene.add(root);
    return {root,u,coil,seal,sparks};
  }
  const warnings=[build("trace.warning"),build("trace.warning")];
  const hunters=[build("trace.hunter"),build("trace.hunter")];
  const screen={strength:{value:0},spin:{value:0},burst:{value:0}};
  const edge=new T.Mesh(plane,shader(screen,`varying vec2 coord;
    void main(){coord=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,edgeFragment));
  edge.frustumCulled=edge.visible=edge.material.depthTest=false;edge.renderOrder=90;edge.name="trace.edge";scene.add(edge);
  const records=[{},{}];
  function observe(game,t){
    for(let i=0;i<2;i++){
      const q=i?game?.partner:game?.ghost,r=records[i];
      if(!q||game.result||q.obscured||q.hearts===0||q.practiceAbsent||!Number.isFinite(q.x+q.z)){
        r.seq=undefined;r.at=null;continue;
      }
      const seq=q.traceArrivalSeq??0;
      if(r.slot!==q.slot||r.life!==q.respawnSeq||r.seq==null||seq<r.seq)r.at=null;
      else if(seq>r.seq)r.at={x:q.x,y:height(q),z:q.z,floor:q.floor,time:t};
      r.seq=seq;r.life=q.respawnSeq;r.slot=q.slot;
    }
  }
  function hide(){
    edge.visible=false;
    for(const w of warnings)w.root.visible=false;
    for(const h of hunters)h.root.visible=false;
  }
  function draw(fx,at,phase,spin,alpha,radius,h,progress,quiet){
    const {root,seal,coil,sparks,u}=fx;
    root.position.set(at.x,at.y,at.z);root.visible=true;
    u.phase.value=phase;u.alpha.value=alpha;u.spin.value=quiet?0:spin;
    u.burst.value=Number(progress>0);u.progress.value=progress;
    seal.scale.setScalar(radius);
    coil.scale.set(radius,h,radius);
    coil.visible=!quiet&&progress<.45;
    sparks.visible=!quiet;
  }
  function warning(index,q,remaining,quiet){
    const p=clamp(1-remaining/q.duration),focus=smooth((p-.64)/.36);
    draw(warnings[index],q,p,4*p+5*p*p,.83+.15*p,.81+.11*p-.31*focus,1.5+p*1.16,0,quiet);
  }
  // Called only for a visible hunter or their own camera. The other
  // players never get a private cast origin from the warning catalogue.
  function body(i,actor,model,owner,t,quiet){
    const rec=records[i],at=rec.at;
    const cast=owner&&actor.traceChannel;
    let strength,spin,flash=0;
    if(cast){
      const p=clamp(1-cast.remaining/cast.duration),pull=smooth((p-.33)/.67);
      spin=p*4+p*p*5;strength=.17+.78*pull;
      if(model.visible&&!quiet)model.position.y+=.18*pull;
      draw(hunters[i],{x:actor.x,y:height(actor),z:actor.z},p,spin,.4+.47*p,.96-.4*pull,2.43,0,quiet||!model.visible);
    }else if(at&&at.floor===actor.floor){
      const pose=landingPose(t-at.time);
      if(!pose){rec.at=null;return;}
      const {lift,drop,impact,recoil}=pose;
      spin=9+drop*1.9+impact*.7;
      strength=.8*(1-smooth(impact*1.5));
      flash=drop*(1-smooth(impact*4));
      if(model.visible&&!quiet&&!actor.frozen&&!actor.stun&&!actor.attack){
        model.position.y+=lift;
        // The pivot remains at the soles. A short bow absorbs the landing.
        model.rotation.x+=Math.cos(model.rotation.y)*recoil*.33;
        model.rotation.z-=Math.sin(model.rotation.y)*recoil*.33;
      }
      draw(hunters[i],at,1,spin,.95*(1-smooth(impact)),quiet ? .8 : .52+1.08*(1-(1-impact)**3),2.45-1.65*drop,impact,quiet||!model.visible);
    }else return;
    if(owner&&!quiet&&strength>.01){
      edge.visible=true;screen.strength.value=strength;screen.spin.value=spin;screen.burst.value=flash;
    }
  }
  return {observe,hide,warning,body};
}
