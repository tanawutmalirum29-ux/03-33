// Face coordinates are relative to the midpoint of the eyes in the atlas.
// Keep the shadow beneath the lashes narrow enough to leave the iris lit.
export function medicPortrait({c,draw,line,fade,oval,path,rand}){
  fade(0,-19,159,206,"#ffdebd62");
  fade(0,-131,142,53,"#461d1999");
  fade(0,169,123,24,"#632d217a");
  fade(0,151,48,25,"#ffe1bb68");
  fade(0,83,31,12,"#572520ac");
  fade(0,48,14,46,"#ffdfbe62");
  fade(-3,67,11,10,"#ffebce97");
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    fade(141,2,45,154,"#532a2380");
    fade(87,35,57,27,"#ffdbbc57");
    fade(89,54,52,46,"#bd48484b");
    fade(18,51,11,32,"#7e423337");
    fade(22,72,13,11,"#ffdbc459");
    oval("#572821",16,78,5.7,2.7,-.23);
    line("#66342a84",1.5,[[24,79],[32,75,25,67]]);
    fade(62,-4,55,34,"#56271ed1");
    fade(61,10,44,13,"#a6514152");
    fade(60,18,31,6,"#ffe1c254");
    c.translate(60,0);c.rotate(-.066);
    const eye=[[-30,2],[-15,-14,11,-13,30,0],[17,7,-7,13,-30,2]];
    draw("#dfcbb5",eye);
    c.save();path(eye);c.clip();
    oval("#1d1110",-1,-1,13.1,13.3);
    oval("#573123",-1,-1,11,11.7);
    for(let i=0;i<38;i++){
      const a=i*.165,x=Math.cos(a),y=Math.sin(a);
      line("#c88b524c",.82,[[-1+x*6,y*6],[-1+x*10,y*10]]);
    }
    oval("#140e0e",-1,-1,7.2,7.6);
    fade(0,-8,42,14,"#190c0cdb");
    oval("#fff5e6",-1-4*s,-3.6,2.4,2.4);
    oval("#f4d9b9bd",4*s,3.3,1.37,1.13);
    c.restore();
    draw("#301914",[[-30,3],[-15,-15,9,-19,34,-2],[28,1],[11,-11,-12,-11,-30,3]]);
    line("#562d23c4",1.35,[[30,0],[17,7,-7,13,-30,2]]);
    line("#6c3629ae",1.6,[[-25,-5],[-4,-22,16,-17,26,-7]]);
    line("#ffd9b989",1.25,[[-20,-6],[1,-17,14,-13,23,-7]]);
    for(let j=0;j<8;j++){
      const x=14+2*j,y=-8+j*.85;
      line("#1f1113be",1.1,[[x,y],[x+4,y-1,x+6,y-4]]);
    }
    // Taper single hairs past the tail of the softly arched brow.
    draw("#40261ed9",[[-36,-24],[-23,-32,3,-34,15,-33],[25,-32,33,-27,40,-22],
      [24,-26,20,-27,12,-26],[-15,-26,-33,-18],[-36,-19]]);
    for(let j=0;j<46;j++){
      const x=j*1.5-36,y=-22-6*Math.cos((x-6)/23)+rand()*4;
      line("#281614ac",1.25,[[x,y],[x+3,y-5,x+7,y-7+(x+36)*.123]]);
    }
    c.restore();
  }
  c.save();c.translate(0,118);
  fade(0,12,37,9,"#64281d52");
  fade(0,-3,51,12,"#9c413f80");
  draw("#9b4840",[[-49,-4],[-25,-4,-16,-12,-7,-8],[0,-5,7,-8],[21,-12,28,-3,49,-4],[18,4,-22,4,-49,-4]]);
  draw("#be6459",[[-49,-4],[-22,16,24,15,49,-4],[10,0,-9,0,-49,-4]]);
  line("#592522",2.3,[[-48,-4],[-20,0,-13,-1,0,0],[14,-1,18,0,48,-4]]);
  fade(-4,5,25,4,"#ffe0c58c");c.restore();
}
