from pathlib import Path
import json,html,collections
P=Path(__file__).parent
W,D=55,40
origin=[163,55]
gates=[('D1','เหนือ',[27.5,0],5,'N'),('D2','ตะวันออก',[55,20],4,'E'),('D3','ใต้',[27.5,40],5,'S'),('D4','ตะวันตก',[0,20],4,'W')]
def glob(r):return [r[0]+origin[0],r[1]+origin[1],*r[2:]]
def overlap(a,b):
 x,z,w,d=a;u,v,s,t=b;return min(x+w,u+s)>max(x,u)+1e-8 and min(z+d,v+t)>max(z,v)+1e-8
def inside(r,b):
 x,z,w,d=r;u,v,s,t=b;return x>=u and z>=v and x+w<=u+s and z+d<=v+t
def room(id,n,r,door,side,prop,quest):return dict(id=id,name_th=n,rect_local=r,door_point_local=door,door_side=side,door_width_m=2,prop=prop,quest=quest)
variants=[
dict(id='A',title='แบบ A · โกดังแถวตรง',subtitle='แนวทางหลักอ่านง่าย / ช่องตัดหลายแนว',rooms=[
 room('G1','ห้องตรวจสินค้า',[.35,.35,13.65,7.4],[8,7.875],'S',[1.2,1.35,5.4,1.3],'P09'),
 room('G2','ห้องเก็บหลักฐาน',[41,.35,13.65,7.4],[47,7.875],'S',[48.2,1.35,5.0,1.3],'P18')],
 racks=[[3,11,9.5,5.5],[16,11,7.5,5.5],[31.5,11,7.5,5.5],[42.5,11,9.5,5.5],
        [3,24,9.5,5.5],[16,24,7.5,5.5],[31.5,24,7.5,5.5],[42.5,24,9.5,5.5]],
 cargo=[[5,33,8,2.2],[41,33,8,2.2]],cargo_label=[27.5,35.2],
 note='ชั้นวาง 2 แถว แถวละ 4 กลุ่ม · ห้องตรวจและหลักฐานอยู่ด้านเหนือ'),
dict(id='B',title='แบบ B · โกดังสลับแนว',subtitle='ทางเดินสลับมุม / เปลี่ยนจังหวะการไล่ล่า',rooms=[
 room('G1','ห้องตรวจสินค้า',[.35,.35,11.4,7.4],[7,7.875],'S',[1.2,1.35,5.4,1.3],'P09'),
 room('G2','ห้องเก็บหลักฐาน',[43.25,32.25,11.4,7.4],[48,32.125],'N',[48.4,38.15,4.8,1.1],'P18')],
 racks=[[3.5,10,5.0,7.4],[12.6,9.7,10.7,4.0],[32,8.8,4.4,8.1],[40.5,12.2,10.5,4.3],
        [3.5,23.2,10.8,4.2],[18.5,24.2,4.8,8.0],[31.4,23.2,10.3,4.2],[45.5,22.9,4.8,5.8]],
 cargo=[[2.2,33.4,9.4,2.2],[34.5,34.4,5.5,2.2]],cargo_label=[27.5,36.6],
 note='วางชั้นตั้ง–นอนสลับกัน · ห้องหลักฐานย้ายไปมุมตะวันออกเฉียงใต้')]
# All layouts retain a cross aisle between the four master doors.
cross=[[.35,17.6,54.3,4.8],[24, .35,7,39.3]]
def validate(v):
 blocks=v['racks']+v['cargo']+[r['rect_local'] for r in v['rooms']]
 for i,b in enumerate(blocks):
  assert inside(b,[.35,.35,54.3,39.3]),(v['id'],b)
  for q in blocks[i+1:]:assert not overlap(b,q),(v['id'],b,q)
  for q in cross:assert not overlap(b,q),(v['id'],b,q)
 # Verify coarse grid access conservatively with 0.75 m clearance from props/room walls.
 step=.5
 def open_at(i,j):
  x,z=(i+.5)*step,(j+.5)*step
  if not (.75<=x<=W-.75 and .75<=z<=D-.75):return False
  for a,b,w,h in blocks:
   if a-.75<x<a+w+.75 and b-.75<z<b+h+.75:return False
  return True
 targets=[(27.5,1.25),(53.75,20),(27.5,38.75),(1.25,20)]
 for room in v['rooms']:
  x,z=room['door_point_local']
  targets.append((x,z+(1.5 if room['door_side']=='S' else -1.5)))
 def cell(p):return int(p[0]/step),int(p[1]/step)
 start=cell(targets[0]);assert open_at(*start)
 seen={start};q=collections.deque([start])
 while q:
  i,j=q.popleft()
  for p in [(i+1,j),(i-1,j),(i,j+1),(i,j-1)]:
   if p not in seen and open_at(*p):seen.add(p);q.append(p)
 assert all(cell(p) in seen for p in targets),(v['id'],targets)
for v in variants:validate(v)
plan=dict(schema='03-33.harbor.warehouse-plan.v1',phase='2D alternative layouts only; not two new buildings unless separately approved',zone='G',origin_global=origin,size_m=[W,D],level_y=0,wall_height_suggested_m=5.2,coord='Local x east z south; global=(localX+163, localZ+55); Three worldX=globalX-120 worldZ=globalZ-90',master_gates=[dict(id=i,name_th=n,point_local=p,point_global=[p[0]+163,p[1]+55],width_m=w,side=s) for i,n,p,w,s in gates],cross_aisles=[dict(rect_local=r,rect_global=glob(r)) for r in cross],variants=[])
for v in variants:
 rr=[]
 for r in v['rooms']:
  rr.append(dict(r,rect_global=glob(r['rect_local']),door_point_global=[r['door_point_local'][0]+163,r['door_point_local'][1]+55]))
 plan['variants'].append(dict(id=v['id'],title_th=v['title'],rooms=rr,racks=[dict(id='R%02d'%(i+1),rect_local=r,rect_global=glob(r),suggested_height_m=2.8,orientation='E-W' if r[2]>=r[3] else 'N-S') for i,r in enumerate(v['racks'])],cargo=[dict(id='PL%02d'%(i+1),rect_local=r,rect_global=glob(r)) for i,r in enumerate(v['cargo'])],note_th=v['note']))
plan['notes_th']=['ทั้งสองแบบใช้กรอบ G เดิม 55×40 ม. และประตูภายนอก 4 ทิศตรงแม่บท; เป็นทางเลือกหรือใช้เป็นฐานของโกดังสองแห่งภายหลังเมื่อกำหนดพิกัดหลังที่สอง','ทางเดินกลางตะวันออก-ตะวันตก 4.8 ม. แนวตัดเหนือ-ใต้ 7 ม.; พื้นที่เลียบชั้นวางมีจุดตัดหลายจุด','R01–R08 คือกรอบจองชั้นวางสินค้าสูงบังสายตา ไม่ใช่ collider ทึบทั้งหมด','P09 ตรวจสินค้า ใน G1 และ P18 สมุดบันทึก ใน G2. ตรวจเส้นทางในกริดเบื้องต้นผ่าน ไม่ยืนยันบาลานซ์จู๊ค/ตัวละครในเกม']
P.joinpath('warehouse-layout.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
# One diagram per variant, same scale, consistent legend.
def render(v):
 width,height=2040,1490;ox,oy,S=100,175,25
 a=[]
 def add(s):a.append(s)
 def rect(x,y,w,h,f,c='none',sw=1,rx=0):add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{c}" stroke-width="{sw}" rx="{rx}"/>')
 def ln(x,y,u,z,c,sw=1,dash=''):add(f'<line x1="{x}" y1="{y}" x2="{u}" y2="{z}" stroke="{c}" stroke-width="{sw}" '+(f'stroke-dasharray="{dash}"' if dash else '')+'/>')
 def t(x,y,s,size=22,c='#ebf1e8',anchor='start',bold=False):add(f'<text x="{x}" y="{y}" font-family="Noto Sans Thai,sans-serif" font-size="{size}" font-weight="{"700" if bold else "400"}" fill="{c}" text-anchor="{anchor}">{html.escape(str(s))}</text>')
 def mr(r,f,c='none',sw=1,rx=0):x,z,w,d=r;rect(ox+x*S,oy+z*S,w*S,d*S,f,c,sw,rx)
 def ml(x,z,u,z2,c,sw=1,dash=''):ln(ox+x*S,oy+z*S,ox+u*S,oy+z2*S,c,sw,dash)
 def mt(x,z,s,size=20,c='#ebf1e8',anchor='middle',b=False):t(ox+x*S,oy+z*S,s,size,c,anchor,b)
 add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}">')
 rect(0,0,width,height,'#101f29')
 t(100,50,'03:33 / DEAD HARBOR  ·  ZONE G',26,'#a9cbd4',bold=True)
 t(100,105,'โกดังสินค้า · '+v['title'],38,bold=True)
 t(1475,52,'55 × 40 ม.  |  1 ชั้น',25,'#a9cbd4','end')
 t(1475,104,'N ↑ เหนือ   ·   ช่องละ 5 ม.',23,'#9ddfbe','end')
 mr([0,0,55,40],'#26363d')
 for r in cross:mr(r,'#29464a')
 for x in range(0,56,5):ml(x,0,x,D,'#52676b',.65);mt(x,-.4,x,17,'#b9cfd3')
 for z in range(0,41,5):ml(0,z,W,z,'#52676b',.65);mt(-.5,z+.18,z,17,'#b9cfd3')
 # Show stripes/half aisles and cross route.
 ml(27.5,1,27.5,39,'#84c8b2',3,'10 9');ml(1,20,54,20,'#84c8b2',3,'10 9')
 for i,r in enumerate(v['racks'],1):
  mr(r,'#9a866a','#cfb78f',2,3);x,z,w,d=r
  if w>=d:
   for j in [1,2]:ml(x+j*w/3,z,x+j*w/3,z+d,'#655d50',3)
  else:
   for j in [1,2]:ml(x,z+j*d/3,x+w,z+j*d/3,'#655d50',3)
  mt(x+w/2,z+d/2+.24,'R%02d'%i,21,'#16252c',b=True)
 for i,r in enumerate(v['cargo'],1):
  mr(r,'#829498','#bac9c4',1.3,3);mt(r[0]+r[2]/2,r[1]+r[3]/2+.25,'PL%02d'%i,18,'#16252c',b=True)
 for r in v['rooms']:
  x,z,w,d=r['rect_local'];mr(r['rect_local'],'#40525b','#e0e0d2',7,1)
  mr(r['prop'],'#b2a385','#d6ccad',1.5,3)
  mt(x+w/2,z+d/2+.3,r['id']+' '+r['name_th'],22,b=True)
  mt(x+w/2,z+d/2+1.4,r['quest'],18,'#d0e9d8')
  px,pz=r['door_point_local'];ml(px-1,pz,px+1,pz,'#71e2ae',7)
 # outer wall with four gate gaps
 for side,lo,hi,fixed,vert in [('N',0,W,0,False),('S',0,W,D,False),('W',0,D,0,True),('E',0,D,W,True)]:
  d=next(g for g in gates if g[4]==side);x,z=d[2];mid=z if vert else x;lat=d[3]/2
  for l,h in [(lo,mid-lat),(mid+lat,hi)]:
   if vert:ml(fixed,l,fixed,h,'#e7e7d7',10)
   else:ml(l,fixed,h,fixed,'#e7e7d7',10)
  if vert:ml(fixed,mid-lat,fixed,mid+lat,'#72e2b6',9)
  else:ml(mid-lat,fixed,mid+lat,fixed,'#72e2b6',9)
  if side=='N':mt(x,z-.9,'D1 ประตูเหนือ 5 ม.',19,'#80e8b9',b=True)
  elif side=='S':mt(x,z+1.25,'D3 ประตูใต้ 5 ม.',19,'#80e8b9',b=True)
  elif side=='W':mt(1,z-1.15,'D4',18,'#80e8b9',b=True)
  else:mt(54,z-1.15,'D2',18,'#80e8b9',b=True)
 mt(13,19.15,'ทางเดินกลาง 4.8 ม.',23,'#ccf0da',b=True)
 mt(27.5,4.8,'7 ม.',18,'#b9ebd0',b=True)
 mt(v['cargo_label'][0],v['cargo_label'][1],'พื้นที่รับและส่งสินค้า',21,'#e1e9df',b=True)
 sx=1515;rect(sx,175,490,1000,'#192e38','#47636e',2,14)
 t(sx+23,222,'พิกัดและจุดสร้าง',27,bold=True)
 t(sx+23,271,v['subtitle'],20,'#a6e4c5',bold=True)
 t(sx+23,322,'ห้องภายใน 2 ห้อง',25,bold=True)
 y=367
 for r in v['rooms']:
  t(sx+25,y,r['id']+' '+r['name_th'],23,'#9fe1c1',bold=True)
  q=r['rect_local'];t(sx+25,y+30,f'{q[2]:.2f} × {q[3]:.2f} ม. · {r["quest"]}',19,'#c0d5d8');y+=81
 t(sx+23,y+20,'ชั้นวางสินค้า 8 กลุ่ม',24,bold=True);y+=55
 for i,r in enumerate(v['racks']):
  t(sx+24,y+i*34,'R%02d'%(i+1),18,'#e5d4b7',bold=True);t(sx+99,y+i*34,f'X {r[0]:g}  Z {r[1]:g}   {r[2]:g} × {r[3]:g} ม.',18,'#bdd6d8')
 y+=8*34+20
 t(sx+23,y,'ประตูตรงผังแม่บททั้ง 4 จุด',23,'#9fe1c1',bold=True)
 for j,(i,n,p,w,s) in enumerate(gates):
  t(sx+24,y+37+j*34,i+' · '+n,18);t(sx+464,y+37+j*34,f'({p[0]+163:g}, {p[1]+55:g})',18,'#bcd6d8','end')
 t(100,1244,'พิกัดท้องถิ่น X → ตะวันออก / Z ↓ ใต้ · จุด (0,0) = ผังใหญ่ (163,55)',24,bold=True)
 t(100,1288,v['note'],23,'#bde2d4',bold=True)
 for i in range(4):rect(100+i*5*S,1322,5*S,18,'#dde7d9' if i%2==0 else '#324a53','#dde7d9',1)
 for i in [0,10,20]:t(100+i*S,1368,f'{i} ม.',18,'#bed5d5','middle')
 t(700,1344,'R = ชั้นวาง · PL = พาเลต · เขียว = ประตู/แนวทางเดิน',22,'#c3dcd9')
 t(100,1436,'ผังเบื้องต้นสำหรับ AI ปั้นฉาก · ใช้ JSON เป็นพิกัดอ้างอิง · ยังไม่ทดสอบ collider หรือสมดุลในเกม',21,'#91b4bd')
 add('</svg>')
 P.joinpath('warehouse-'+v['id'].lower()+'.svg').write_text('\n'.join(a))
for v in variants:render(v)
print('validated two 55×40 variants; 8 rack groups each; four exterior gates and room approaches reachable in coarse grid')
