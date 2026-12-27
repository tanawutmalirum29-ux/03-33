// A single input moves a dial one detent. Both map bots use visible ticks.
export const turnDial=(position,step,size)=>(position+step+size)%size;
export function dialDirection(position,target,size){
  const delta=(target-position+size)%size;
  return !delta?0:delta<=size/2?1:-1;
}
