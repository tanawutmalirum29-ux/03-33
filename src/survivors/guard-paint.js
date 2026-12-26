// The portrait uses the same coordinates as the facial cross sections.
export function guardPortrait({c,draw,line,oval,fade,path,rand},p){
  c.scale(146/p.temple,127/p.temple);c.translate(0,-p.eye);
  fade(0,118,37,52,"#f3a36e6a");
  fade(0,94,51,17,"#2a1314e8");
  fade(0,115,5,19,"#ffddab73");
  fade(0,129,5,3,"#ffc69b98");
  fade(0,133,13,3,"#4a1e15ae");
  fade(0,150,13,3,"#49202192");
  fade(0,157,12,6,"#f5bc888a");
  fade(0,169,37,8,"#371d1dba");
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    fade(34,118,12,45,"#52241d7a");
    fade(25,127,15,12,"#ae4c4164");
    fade(22,121,12,5,"#ffd4a976");
    fade(17,110,17,9,"#301412da");
    fade(17,115,10,4,"#7c382c77");
    fade(7,122,4,10,"#69281982");
    fade(7.5,129,3.3,2.7,"#f7bc8d73");
    oval("#431c15",5.5,131.8,2.55,1.12,-.18);
    line("#60281e9f",.48,[[9,132],[12,130,9,127]]);
    line("#63291b74",.55,[[10,131],[16,135,19,145]]);
    line("#ffbb8671",.55,[[11,131],[17,135,20,145]]);
    fade(21,146,17,14,"#27191b5a");
    fade(10,160,25,9,"#211a1e62");
    for(let i=0;i<830;i++){
      const x=rand()*35,y=135+rand()*32;
      if(x>16||y>151)oval("#1a12134a",x,y,.13,.31,.42);
    }
    line("#441f1980",.6,[[3,105],[5,101,4,98]]);
    draw("#271a17",[[5,106],[9,101,23,99,29,104],[24,102,12,105,6,107]]);
    for(let i=0;i<50;i++){
      const x=5+rand()*20,y=105-2.5*Math.sin(Math.PI*(x-5)/22)+rand()*1.8;
      line("#271917ac",.36,[[x,y],[x+1.4,y-2],[x+3,y-2]]);
    }
    const eye=[[8.7,112.7],[12,109,18.8,109.1,23.9,111.4],[20,114.6,13,114.5,8.7,112.7]];
    draw("#d8baa3",eye);
    c.save();path(eye);c.clip();
    oval("#241211",15.6,111.8,3.53,3.69);
    oval("#563022",15.6,111.9,2.76,3.08);
    oval("#130e10",15.6,111.7,1.93,2.2);
    fade(15,109,10,2.9,"#13090ad9");
    oval("#fff2db",15.6-s*1.3,111.1,.62,.61);
    oval("#dfb588a5",16.9,112.9,.42,.32);
    c.restore();
    line("#281516",.8,eye.slice(0,2));
    line("#612921",.48,[[9,112.8],[15,115,21,114,24,111.4]]);
    line("#522216c9",.51,[[9,110],[14,106.9,21,107.8,24,110]]);
    line("#ffc59489",.55,[[10,114.3],[17,116.4,22,113.9]]);
    line("#72342299",.52,[[12,116],[19,119,26,114]]);
    for(let j=0;j<2;j++)line("#59221872",.38,[[24,112+j],[28,112+j*2,30,114+3*j]]);
    c.restore();
  }
  draw("#743325",[[-16,146],[0,135,16,146],[0,144,-16,146]]);
  draw("#aa5d49",[[-15,146],[-9,150,10,150,15,146],[0,143,-15,146]]);
  line("#49201c",.83,[[-15,146],[-6,144,0,144.8],[8,144,15,146]]);
  fade(-1,146.4,9,1.5,"#ffc4a4b2");
}

export function croppedHair({line,rand,fade}){
  fade(650,408,297,75,"#ad705064");
  for(let i=0;i<2850;i++){
    const x=rand()*438+430,y=190+rand()*238,d=3+rand()*12;
    line(i%4?"#0b0a0d93":"#ae8c7649",.65+rand()*1.7,[[x,y],[x+(rand()-.5)*9,y+d]]);
  }
  fade(650,226,348,69,"#100b0ce0");
}

// Separate islands for raised objects. Keep the pin, pocket and shirt
// in their own colours when seen edge-on or from behind the ID card.
export const insignia={
  security:{x:450,y:1247,sx:184,sy:78},
  name:{x:451,y:1338,sx:182,sy:35},
  id:{x:650,y:1247,sx:111,sy:172},
  shield:{x:451,y:1386,sx:114,sy:136},
  radio:{x:774,y:1247,sx:78,sy:240},
  flag:{x:576,y:1428,sx:75,sy:92}
};

export function guardPatches({c,fill,oval,draw,line,text,use}){
  const gold="#d9b671",dark="#172237",white="#ede7d6";
  function island(area,width,height,base,paint){
    c.save();use(area);c.scale(1/width,1/height);
    fill(base,-2,-2,width+4,height+4);paint();c.restore();
  }
  island(insignia.security,92,39,dark,()=>{
    line(gold,1.4,[[2,2],[90,2],[90,37],[2,37],[2,2]]);
    line(gold,.94,[[3,19],[89,19]]);
    text("THAI SECURITY",46,15,9,gold);
    text("SECURITY",46,32,13,white);
  });
  island(insignia.name,91,17,"#28272b",()=>{
    text("03 · 33   /   GUARD",45,12,8,"#b9ab91");
  });
  island(insignia.id,55,86,"#ddd9d0",()=>{
    fill("#263954",2,10,51,1.3);fill("#b22b29",3,2,9,7);fill(white,3,3,9,5);fill("#182558",3,4,9,3);
    text("SECURITY",32,8,6,dark);
    fill("#b4c0cf",8,14,39,43);
    fill("#966348",23,38,9,10);
    oval("#b87850",27.5,32,9.6,12);
    oval("#2b1b19",27.5,23,10.2,5.5);
    for(const x of [24,31])oval("#281613",x,31,2,.71);
    line("#37231b",1.5,[[24,38],[27,36,31,38]]);
    draw("#48586d",[[10,57],[12,49],[22,44],[27.5,48],[33,44],[43,49],[45,57]]);
    text("ID  03-33",27,65,6,dark);
    for(const y of [68,71])fill("#7c756a",8,y,39,.9);
    text("THAILAND",27,81,6,dark);
  });
  island(insignia.shield,56,68,dark,()=>{
    line(gold,2,[[2,2],[54,2],[54,66],[2,66],[2,2]]);
    text("SECURITY",28,16,8,white);
    oval("#485830",28,38,13,15);
    for(const s of [-1,1])for(let i=0;i<8;i++){
      const a=i*.27;
      oval(gold,28+s*17*Math.sin(a),38+18*Math.cos(a),1.4,3,-s*(a+.5));
    }
    draw(gold,[[28,23],[32,33],[38,36],[34,46],[28,49],[22,46],[18,36],[24,33]]);
    oval(dark,28,39,4,5);
  });
  island(insignia.radio,39,120,"#141315",()=>{
    text("SECURITY",19.5,8,5,white);
    fill("#454444",2,11,35,27);fill("#807f67",4,13,31,23);
    text("03.33",19,27,9,"#252b24");
    for(let j=0;j<4;j++)for(let i=0;i<3;i++){
      fill("#403e40",3+i*12,41+j*8,9,5.8);
      fill("#a59b8a",5+i*12,43+j*8,4,.95);
    }
  });
  island(insignia.flag,42,52,dark,()=>{
    fill("#ad322b",2,2,38,24);fill(white,2,6,38,16);fill("#283452",2,10,38,8);
    text("THAILAND",21,36,6,white);oval(gold,21,43,4,4);
  });
}
