import * as T from "three";
import { surface } from "./materials.js";

// One repeatable tile shared by the hood, mantle, hanging strips and smoke.
// R = thread relief, G = soot, B = billows, A = broken fibres. Private
// seed so opening a portrait cannot change the procedural level textures.
function weave(){
  const size=512, pixels=new Uint8Array(size*size*4);
  let seed=333;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=period=>{
    const field=Float32Array.from({length:period**2},()=>rand()-.5);
    const at=(i,j)=>field[(i%period)+(j%period)*period];
    return (x,y)=>{
      const u=x*period/size,v=y*period/size,i=Math.floor(u),j=Math.floor(v);
      const a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b);
      return ((1-s)*at(i,j)+s*at(i+1,j))*(1-t)+((1-s)*at(i,j+1)+s*at(i+1,j+1))*t;
    };
  };
  const [cloud,eddy,stain,grain,lint]=[4,9,19,45,119].map(noise);
  const byte=v=>Math.round(255*T.MathUtils.clamp(v,0,1));
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++){
    const a=cloud(x,y),b=eddy(x,y),c=stain(x,y),d=grain(x,y),e=lint(x,y),f=rand()-.5;
    const warp=Math.sin(x*Math.PI/2+3*c+b),weft=Math.sin(y*Math.PI/2+2*d+a);
    pixels[i++]=byte(.5+.13*(warp+weft)+.14*warp*weft+.32*e+.54*f);
    pixels[i++]=byte(.5+.36*a+.34*b+.48*c+.33*d+.21*e);
    pixels[i++]=byte(.5+.68*a+.46*b+.28*c+.22*d+.12*e+.04*f);
    pixels[i++]=byte(.5+.44*d+.47*e+.32*f+.20*grain(x*3,y));
  }
  const map=new T.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export function blackoutMaterials(uniforms,white){
  const map=weave(),veil={value:new T.Vector4()};
  const inputs={...uniforms,veil,wholeVeil:{value:0},sootMap:{value:map}};
  const plain=surface(white,0,inputs),neon=surface(white,4,inputs),shroud=surface(map,0,inputs);
  for(const mat of [plain,neon,shroud])mat.defines.BLACKOUT_BODY=1;
  shroud.defines.BLACKOUT_CLOTH=1;
  shroud.side=T.DoubleSide;
  // All quads have coincident corners in object space. Only this shader
  // expands them, so switching to an echo silhouette cannot reveal squares.
  const ash=new T.ShaderMaterial({
    uniforms:{image:{value:map},exposure:uniforms.exposure,ownView:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 tint;
      uniform float ownView;
      varying vec2 point, sampleUV;
      varying float opacity;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        point=uv*2.-1.;
        float c=cos(tint.y),s=sin(tint.y);
        sampleUV=mat2(c,s,-s,c)*point*.42+vec2(.23,.37)*tint.y;
        // Gradually clear billboards near a retracted shoulder camera.
        // The owner gets a stricter fade and less coverage even at full boom.
        float closeFade=smoothstep(mix(.55,1.15,ownView),mix(1.65,2.65,ownView),length(p.xyz));
        opacity=tint.z*closeFade*mix(1.,.32,ownView);
        p.xy+=point*tint.x*mix(1.,.78,ownView);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D image;
      uniform float exposure;
      varying vec2 point, sampleUV;
      varying float opacity;
      void main(){
        // Negative opacity marks the small hot flecks in a cloak burst.
        if(opacity<0.){
          float r=dot(point,point);
          gl_FragColor=vec4(1.,.20+.54*exp(-38.*r),.04,-opacity*exp(-8.*r));
          return;
        }
        vec4 n=texture2D(image,sampleUV);
        float density=texture2D(image,sampleUV*.76+n.gb*.25).b;
        float cloud=smoothstep(.28,.86,density*.76+n.b*.24);
        float fade=1.-smoothstep(.02,1.,dot(point,point));
        vec3 smoke=mix(vec3(.025,.022,.032),vec3(.25,.265,.285),cloud*.85+n.g*.15);
        gl_FragColor=vec4(smoke*exposure,opacity*fade*cloud);
      }`
  });
  return {plain,neon,shroud,ash};
}
