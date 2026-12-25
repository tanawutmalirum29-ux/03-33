import * as T from "three";

// Reproducible wear, stains and cracks. All textures are made on this device.
let seed = 137;
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  paint(ctx, w, h);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function patina(ctx, w, h, amount, streaks) {
  for (let i = 0; i < 270; i++) {
    const x = random() * w,
      y = random() * h,
      r = random() * 75 + 2;
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, i % 5 ? "rgba(24,18,12,.16)" : "rgba(241,237,200,.19)");
    shade.addColorStop(1, "rgba(20,25,20,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < streaks; i++) {
    const x = random() * w,
      y = random() * h;
    ctx.fillStyle = "rgba(33,22,10," + random() * 0.31 + ")";
    ctx.fillRect(x, y, 1 + 4 * random(), 5 + 110 * Math.pow(random(), 4));
  }
  for (let i = 0; i < 180; i++) {
    let x = random() * w,
      y = random() * h;
    ctx.fillStyle = i % 3 ? "#28201740" : "#e5e1c852";
    for (let j = 0; j < 24; j++) {
      x += random() * 7 - 3.5;
      y += random() * 8 - 4;
      ctx.fillRect(x, y, random() * 5, random() * 6);
    }
  }
  const pixels = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * amount;
    for (let c = 0; c < 3; c++) pixels.data[i + c] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
}

export function surfaces() {
  return {
    wall: texture(512, 512, (c, w, h) => {
      for (const [color, y] of [
        ["#c6c3a9", 0],
        ["#3c544d", 253],
        ["#cdc9b3", 259],
        ["#43736a", 264],
        ["#243532", 488],
      ]) {
        c.fillStyle = color;
        c.fillRect(0, y, w, h - y);
      }
      patina(c, w, h, 43, 1300);
      c.strokeStyle = "#1b1a1666";
      for (let i = 0; i < 9; i++) {
        let x = random() * w,
          y = random() * h;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 0; j < 20; j++) c.lineTo((x += random() * 10 - 4), (y += random() * 8 - 2));
        c.stroke();
      }
    }),
    tile: texture(512, 512, (c, w, h) => {
      c.fillStyle = "#474e4c";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = "hsl(161 6% " + (44 + random() * 15) + "%)";
          c.fillRect(i * 128 + 2, j * 128 + 2, 126, 126);
          c.strokeStyle = "#e0e5d781";
          c.strokeRect(i * 128 + 2, j * 128 + 2, 125, 125);
        }
      patina(c, w, h, 27, 0);
    }),
    plaster: texture(256, 256, (c, w, h) => {
      c.fillStyle = "#aaa99e";
      c.fillRect(0, 0, w, h);
      patina(c, w, h, 44, 70);
    }),
    wood: texture(256, 512, (c, w, h) => {
      c.fillStyle = "#90715b";
      c.fillRect(0, 0, w, h);
      patina(c, w, h, 36, 2300);
    }),
    plain: texture(2, 2, (c) => {
      c.fillStyle = "white";
      c.fillRect(0, 0, 2, 2);
    }),
    glow: texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.2, "rgba(255,255,255,.47)");
      g.addColorStop(0.55, "rgba(255,255,255,.12)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  };
}

// Painted light pools instead of many point lights and shadow maps.
export function surface(map, mode, uniforms) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, image: { value: map }, mode: { value: mode } },
    vertexShader: `
      attribute vec3 tint;
      varying vec3 pos, norm, color, eye;
      varying float lower;
      varying vec2 vUv;
      void main() {
        vec4 p = modelMatrix * vec4(position,1.);
        lower = step(p.y,-.23);
        pos = p.xyz + vec3(0.,lower*3.8,0.);
        eye = (viewMatrix * p).xyz;
        norm = normalize(mat3(modelMatrix) * normal);
        vUv = uv; color = tint;
        gl_Position = projectionMatrix * vec4(eye,1.);
      }`,
    fragmentShader: `
      uniform sampler2D image;
      uniform float mode, lamp, power, time, exposure, restored, blind, shadowPass, glowGain;
      uniform vec4 pulse;
      varying vec3 pos, norm, color, eye;
      varying float lower;
      varying vec2 vUv;
      float fall(vec3 p) { return 1. / (1. + dot(p,p)); }
      void main(){
        vec2 uv = vUv;
        if(mode == 1.) uv = vec2((abs(norm.z) > .5 ? pos.x : pos.z)/3.4, pos.y/3.35);
        if(mode == 2.) uv = pos.xz/2.55;
        if(mode == 3.) uv = pos.xz/3.25;
        vec3 tex = texture2D(image,uv).rgb * color;
        float d = length(eye);
        float wing = step(7.1,pos.x);
        float localX = pos.x - wing*14.2;
        float x = abs(localX);
        float crossing = step(10.6,abs(pos.z+9.));
        float hall = max(crossing,1. - smoothstep(1.82,2.20,x));
        float dz = pos.z-(1.5-7.*clamp(floor((1.5-pos.z)/7.+.5),0.,3.));
        float flicker = 1. + .04*sin(time*12.) + .06*sin(time*5.);
        vec3 bulb = vec3(-localX,3.15-pos.y,-dz);
        if (crossing > .5) {
          dz = mod(pos.x+1.775,3.55)-1.775;
          bulb = vec3(-dz,3.08-pos.y,12.5-abs(pos.z+9.));
        }
        // The same circuit numbering used by the actual ceiling fixtures.
        float fixture = clamp(floor((1.5-pos.z)/7.+.5),0.,3.);
        float circuit = mod(fixture+lower+wing,3.);
        if(crossing>.5) circuit=mod(clamp(floor(pos.x/3.55+.5),0.,4.)+lower,3.);
        float energized = step(circuit,restored);
        float pool = fall(bulb * vec3(.53,.44,.82)) * (.37+.89*max(0.,dot(normalize(bulb),norm)));
        vec3 lit = vec3(.11,.15,.17);
        vec3 tint = mix(vec3(.59,1.06,1.09),vec3(1.28,.76,.44)*(.48+.34*restored),wing);
        if (crossing > .5) tint = vec3(.72,.93,.83);
        if (lower > .5) tint = mix(vec3(.59,1.,.77),vec3(1.04,.52,.38),wing);
        lit += tint*pool*hall*flicker*(.06+.94*energized);
        float window = 1. - abs(dz)/3.5;
        lit += mix(vec3(.29,.52,.69),vec3(.59,.42,.37),wing)*(1.-hall)*(.5+.56*clamp(x/6.,0.,1.))*(.54+.46*(1.-window));
        float red = fall((vec3(localX,pos.yz)-vec3(1.66,2.3,-.75))*vec3(.98,.84,1.09))
                  + fall((vec3(localX,pos.yz)-vec3(1.66,2.3,-14.75))*vec3(.98,.84,1.09));
        lit += vec3(2.25,.087,.028)*red*hall;
        lit += vec3(.02,.85,.48)*fall(pos-vec3(0.,2.5,5.1))*hall;
        float ao = smoothstep(0.,.43,pos.y)*(1.-smoothstep(3.03,3.35,pos.y));
        if (mode==2. || mode==3.) ao = min(1.,abs(x-1.82)*2.8+.13+crossing);
        lit *= .56+.44*ao;
        float cone = length(eye.xy/ max(-eye.z,.01));
        float torch = lamp*(.14*(1.-smoothstep(.38,.79,cone))+.83*(1.-smoothstep(.275,.43,cone)));
        lit += vec3(1.,.96,.83)*torch*(.48+.52*max(0.,dot(norm,normalize(-pos+cameraPosition+vec3(0.,lower*3.8,0.)))))/(1.+.026*d*d);
        vec3 result = tex * lit;
        if(mode == 2.) {
          float rough = (tex.r-.37)*.38;
          float smear = fall(vec3((bulb.x+rough)*3.1,0.,dz*.53));
          float shine = fall(vec3((localX-1.38+rough)*3.2,0.,(dz-2.18)*.64));
          result = result*.70 + (tint*.55*smear*energized+vec3(.68,.031,.011)*shine*min(red*6.,1.)) * hall * (tex.r*1.44);
        }
        if(mode == 4.) result = tex*glowGain;
        float mist = 1. - exp(-.0028*d*d);
        result = mix(result,vec3(.066,.142,.156)*power,mist*.88);
        // A passing shadow across nearby surfaces, never a second actor.
        if (shadowPass >= 0. && mode != 4.) {
          vec2 projected = eye.xy / max(0.1,-eye.z);
          float offset = projected.x - mix(-1.8,1.8,shadowPass);
          float head = length(vec2(offset, projected.y-.07));
          float shape = min(head, max(abs(offset)*.62, projected.y+.19));
          result *= .44+.56*smoothstep(.09,.24,shape);
        }
        if(blind > .5) {
          float delta = pulse.z - distance(pos.xz, pulse.xy);
          float echo = pulse.w * smoothstep(-.45,.5, delta);
          float shade = dot(result,vec3(.29,.57,.14));
          float near = 1.-smoothstep(2.6,5.5,d);
          float band = pulse.w * (exp(-abs(delta)*1.8) + .62*exp(-abs(delta-2.1)*3.)
                       + .29*exp(-abs(delta-4.3)*4.));
          shade = mix(.052,shade*1.22+.061,max(near,echo));
          result = vec3(shade + echo*.14 + band*.65);
        }
        gl_FragColor = vec4(result*exposure,1.);
      }`,
  });
}
