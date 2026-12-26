// Atlas coordinates are generated in the same units as the garment patterns.
// Each panel has a gutter for the mip chain. Solid-colour pieces use white.
export const size=1536;
export const white=[1514/size,1-1514/size];
export function layout(p){
  const panel=(x,y,sx,sy)=>({x,y,sx,sy});
  function tunic(rows,y,height,center){
    const sx=178/Math.max(...rows.map(row=>row[1]));
    const sy=height/(rows.at(-1)[0]-rows[0][0]);
    return panel(center,y-rows[0][0]*sy,sx,sy);
  }
  const arm=730/(p.wrist-p.arm[0][0]),leg=625/(p.ankle-p.hip);
  return {
    face:panel(216,202-127*p.eye/p.temple,146/p.temple,127/p.temple),
    shirt:tunic(p.torso,460,350,216),back:tunic(p.torso,460,350,650),
    seat:tunic(p.seat,861,345,216),rear:tunic(p.seat,861,345,650),
    cap:panel(650,18,176,160),hair:panel(650,228,174,170),
    bag:panel(650,1380,161,113),belt:panel(1100,797,151,12),
    arm:panel(1030,36-p.arm[0][0]*arm,128,arm),sleeve:panel(1360,36-p.arm[0][0]*arm,128,arm),
    leg:panel(1030,855-p.hip*leg,130,leg),calf:panel(1360,855-p.hip*leg,130,leg),
    shoe:panel(216,1256,173,221)
  };
}
export function uv(area,x,y){
  return [(area.x+x*area.sx)/size,1-(area.y+y*area.sy)/size];
}
