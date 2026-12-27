// Sample the same cross sections used by loft. Trim, cables and plackets
// stay on the garment as the spine bends and the waist seam deforms.
export function surfaceAt(rows,x,y,side=1){
  let i=1;
  while(i<rows.length-1&&y>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],v=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));
  const dim=j=>(a[j]||0)*(1-v)+(b[j]||0)*v;
  return dim(3)+side*dim(2)*Math.sqrt(Math.max(0,1-(x/dim(1))**2));
}
