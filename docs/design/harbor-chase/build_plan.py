"""Generate the proposed chase overlay from authored harbor plans. No runtime."""
import json, math, html
from pathlib import Path
from collections import deque, Counter
D=Path(__file__).parent
H=D.parent/'dead-harbor'
def load(f): return json.loads((H/f).read_text())
M=load('master/harbor-layout.json')
P=load('development-plan.json')
A=load('zone-a-office/office-layout.json')
C=load('zone-c-power/power-layout.json')
G=load('zone-g-warehouse/warehouse-layout.json')
L=load('zone-l-ship/ship-layout.json')
Y=load('zone-e-h-container-yards/container-yards.json')
Z={z['id']:z for z in M['zones']}
# position, axis of obstacle, width (meters), existing wall/door or reserved freestanding frame,
# distinct source object references and art direction. No new crossing of water or locked zone.
rows=[]
def add(zone,kind,x,z,axis,w,anchor,note,variant=None,ident=None,wing=0):
    n=1+sum(1 for p in rows if p['kind']==kind and p.get('variant')!='B')
    id=ident or ('HW' if kind=='vault' else 'HP')+f'{n:02}'
    along=(1,0) if axis=='x' else (0,1)
    across=(0,1) if axis=='x' else (1,0)
    profiles=[q['id'] for q in P['profiles'] if zone in q['open_zones']]
    pads=[[round(x+sign*1.4*across[0],3),round(z+sign*1.4*across[1],3)] for sign in (-1,1)]
    p=dict(id=id,zone=zone,kind=kind,map=[x,z],world=[round(x-120,3),0,round(z-90,3)],axis=axis,width_m=w,landing_map=pads,level_y=0,anchor=anchor,description_th=note,profiles=profiles,variant=variant,wing_each_m=wing)
    if kind=='vault':p.update(sill_m=.85 if 'window' in anchor else .65,opening_height_m=1.55,allowed_roles=['survivor','hunter'])
    else:p.update(board_height_m=1.05,board_thickness_m=.18,pivot_side='negative_axis',break_time_source='ROMAN_WALL.breakTime',initial_state='READY')
    rows.append(p)
# A/C: new wall openings only above intact floor. P at optional side room door, never main doors.
add('A','vault',35.6,20,'x',1.4,'A outer N / window','หน้าต่างผู้จัดการ ↔ ลานเหนือ')
add('A','vault',10,31,'z',1.4,'A outer W / new broken wall','ปลายโถงกลาง ↔ ลานบริการตะวันตก')
add('A','vault',40.6,42,'x',1.4,'A outer S / new window','ห้องพักพนักงาน ↔ ลานใต้')
add('A','pallet',38.7,32.975,'x',1.8,'A D9','ประตูห้องพัก; ใช้ HW03 เป็นทางอ้อม')
add('B','vault',76.5,27,'x',1.5,'B02/B03 fixed low rail','ช่องระหว่างรถ 2–3; ราวเตี้ยยึดพื้น ไม่ยึดรถ',wing=.75)
add('B','vault',94.5,27,'x',1.5,'B05/B06 fixed low rail','ช่องระหว่างรถ 5–6',wing=.75)
add('B','pallet',70.5,27.5,'x',2.4,'B01/B02 floor frame','ไม้พับระหว่างรถ 1–2; อ้อมหัวหรือท้ายรถ',wing=.3)
add('B','pallet',88.5,28.5,'x',2.4,'B04/B05 floor frame','ไม้พับระหว่างรถ 4–5',wing=.3)
add('C','vault',125,27.5,'z',1.4,'C outer W / new window','ช่องบริการห้องเครื่องกำเนิด ↔ ลานนอก')
add('C','vault',155,37.4,'z',1.4,'C outer E / new window','ช่องบริการห้องแบต ↔ ลานนอก')
add('C','pallet',142.125,37,'z',1.8,'C D6','ประตูห้องแบต; ออก HW07 ได้')
add('D','vault',209,32,'z',1.5,'D02/D04 new low service divider','แผงเตี้ยระหว่างกองอุปกรณ์ ไม่แตะถัง',wing=1.15)
add('D','pallet',193.5,32,'z',2.4,'D01/D03 floor frame','ช่องซ่อมรถยก ไม่ทับทางหาฟิวส์',wing=1.3)
add('E','vault',16,64,'z',1.5,'E01/E03 low fence','ทางตัดตะวันตกเหนือ',wing=1.0)
add('E','vault',41.5,58.5,'x',1.5,'E01/E02 low divider','ช่องทางเหนือระหว่างตู้; ทางหลัก 64 ยังเปิด',wing=1.3)
add('E','vault',30,76.5,'x',1.5,'E04/E07 low barrier','ทางตัดในลานระหว่างกลุ่มตู้',wing=1.3)
add('E','vault',62,82,'x',1.5,'E06 east service rail','ทางด้านตะวันออกของตู้',wing=1.0)
add('E','pallet',21,71.5,'x',2.4,'E03/E04 floor frame','ช่องฝั่งตะวันตก; ไม่กั้นปากตู้ E04-11',wing=1.6)
add('E','pallet',50,73,'x',2.4,'E05/E06 floor frame','ช่องฝั่งตะวันออก; อ้อมปลายตู้',wing=1.6)
add('E','pallet',30,89,'z',2.4,'E07/E08 floor frame','แนวทางตัดใต้; อ้อมด้านตะวันตก/กลาง',wing=.8)
add('F','vault',104,65,'z',1.5,'F01 fixed low service divider','เครนตะวันตก; ไม่ยึดตัวเครน',wing=1.5)
add('F','vault',141,88,'z',1.5,'F02 fixed low service divider','ขอบเครนตะวันออก ไม่ทับฐานหรือ F03',wing=1.3)
add('F','pallet',97,80,'x',2.4,'F west independent cover frame','จุดหลบด้านตะวันตกใต้ฐานเครน; สร้างแผงกำบังสองข้าง',wing=1.5)
add('G','vault',163,61.4,'z',1.4,'G outer W / new window','ห้องตรวจสินค้า ↔ ลานนอก (ใช้ได้ทั้งสองแบบ)')
add('G','vault',203.75,68.7,'x',1.5,'G R03/R04 low divider','ช่องชั้นวางเหนือฝั่งตะวันออก','A',wing=1)
add('G','vault',201.45,69.2,'x',1.5,'G R03/R04 low divider','ช่องชั้นวางเหนือฝั่งตะวันออก','B',ident=rows[-1]['id'],wing=1)
add('G','vault',203.75,82,'x',1.5,'G R07/R08 low divider','ช่องชั้นวางใต้ฝั่งตะวันออก','A',wing=1)
add('G','vault',206.65,80.3,'x',1.5,'G R07/R08 low divider','ช่องชั้นวางใต้ฝั่งตะวันออก','B',ident=rows[-1]['id'],wing=.8)
add('G','pallet',177.25,68.75,'x',2.4,'G R01/R02 floor frame','ช่องเหนือด้านตะวันตก','A',wing=.55)
add('G','pallet',173.55,67.4,'x',2.4,'G R01/R02 floor frame','ช่องเหนือด้านตะวันตก','B',ident=rows[-1]['id'],wing=.7)
add('G','pallet',177.25,82,'x',2.4,'G R05/R06 floor frame','ช่องใต้ด้านตะวันตก','A',wing=.55)
add('G','pallet',179.4,81,'x',2.4,'G R05/R06 floor frame','ช่องใต้ด้านตะวันตก','B',ident=rows[-1]['id'],wing=.75)
add('H','vault',28,114.5,'x',1.5,'H01/H02 low fence','ช่องเหนือระหว่างตู้',wing=1.3)
add('H','vault',21,124.5,'x',1.5,'H03/H04 low fence','แนวตะวันตก ห่างสถานี P17',wing=1.3)
add('H','vault',50.5,126,'x',1.5,'H05 east rail','ทางด้านตะวันออก',wing=.8)
add('H','pallet',39,124.5,'x',2.4,'H04/H05 floor frame','ช่องกลางด้านตะวันออก ไม่ทับ P17',wing=1.6)
add('H','pallet',21,130,'x',2.4,'H03/H04 floor frame','ทางตัดตะวันตกก่อนถึงตู้ทะลุ H06',wing=1.6)
add('I','vault',86,117.5,'x',1.5,'I01/I02 low cargo rail','ระหว่างกองพาเลตกับรอก',wing=1.3)
add('I','vault',114,128,'x',1.5,'I03 south low cargo rail','ทางตัดหลังลังสินค้า ไม่อยู่บนริมขอบท่า',wing=1)
add('I','pallet',103.5,117.5,'x',2.4,'I02/I03 floor frame','ช่องระหว่างรอกกับลัง; อ้อมผ่านถนนใต้',wing=1.5)
add('K','vault',214,123,'z',1.5,'K01/K02 independent rail','ด้านข้างโรงเก็บ ไม่วางใกล้ทางลงเรือ',wing=.7)
add('L','vault',93.5,164.5,'x',1.4,'L1/L2 deck low cargo rail','หัวเรือสู่ดาดฟ้าขนสินค้า; ไม่ใช่ราวริมทะเล',wing=.5)
add('L','vault',131,164,'z',1.4,'L2/L3 interior deck divider','ขอบลานสินค้าห่างสะพานและประตูห้องควบคุม',wing=.5)
# J and lower L: deliberately none.

def active(profile,variant):return [p for p in rows if profile in p['profiles'] and p['variant'] in (None,variant)]
def inside(x,z,r,pad=0):
 a,b,w,h=r;return a-pad<=x<=a+w+pad and b-pad<=z<=b+h+pad
def pt_in_poly(x,z,points):
 hit=False
 for (a,b),(c,d) in zip(points,points[1:]+points[:1]):
  if (b>z)!=(d>z) and x<(c-a)*(z-b)/(d-b)+a:hit=not hit
 return hit
def rects_for(variant):
 # Reservations treated conservatively as solid; container pass-through not relied on.
 out=[]
 for o in M['objects']:
  if o['zone'] not in ['E','H'] and o['kind']!='loading_pad':out.append((o['id'],o['rect']))
 for z in Y['zones']:
  out += [(c['id'],c['rect_global']) for c in z['containers']]
 out += [(p['id'],p['rect_global']) for p in A['props']+C['props']]
 v=next(v for v in G['variants'] if v['id']==variant)
 out += [('G '+r['id'],r['rect_global']) for r in v['racks']+v['cargo']]
 out += [('G '+r['id']+' prop',[r['prop'][0]+163,r['prop'][1]+55,*r['prop'][2:]]) for r in v['rooms']]
 out += [(p['id'],p['rect_global']) for p in L['deck_props']+L['hatches']]
 return out
def line_rect(x,z,axis,width,thick=.18):
 return [x-width/2,z-thick/2,width,thick] if axis=='x' else [x-thick/2,z-width/2,thick,width]
def water_ok(x,z):return z<=144 or inside(x,z,Z['J']['rect']) or pt_in_poly(x,z,M['ship_hull_polygon_global'] if 'ship_hull_polygon_global' in M else M['ship_hull_polygon']) or any(inside(x,z,o['rect']) for o in M['water_access'])
def padchecks():
 failures=[]; total=0
 for variant in ('A','B'):
  props=rects_for(variant)
  for p in active('full',variant):
   x,z=p['map'];axis=p['axis'];off=(1,0) if axis=='x' else (0,1)
   for q in p['landing_map']:
    for n in (-.3,0,.3):
     a,b=q[0]+off[0]*n,q[1]+off[1]*n;total+=1
     bad=[id for id,r in props if inside(a,b,r,.32)]
     if bad or not water_ok(a,b):failures.append([variant,p['id'],[round(a,2),round(b,2)],bad])
 return total,failures

total,failures=padchecks()
print('landing samples',total,'failures',failures)
if failures: raise SystemExit('Resolve landing collisions before generating.')
# Approximate per-zone walking grid: all proposed obstacle spans down, fixed
# low barriers closed to walking, permanent vault links allowed for both roles.
# Existing room walls have actual doors cut through them. The test uses source
# rectangular reservations and does not synthesize the missing runtime/navmesh.
def zone_routes(zone,variant):
    x,z,w,h=Z[zone]['rect']
    step=.5; border=3; x0=x-border; z0=z-border
    nx=round((w+border*2)/step)+1; nz=round((h+border*2)/step)+1
    pts=[p for p in active('full',variant) if p['zone']==zone]
    obstacles=[r for _,r in rects_for(variant) if r[0]<=x+w+border and r[0]+r[2]>=x-border and r[1]<=z+h+border and r[1]+r[3]>=z-border]
    # Segment wall around existing doors: no assumed free wall passage.
    def wall(a,b,doors,thick=.25):
        ax,az=a; bx,bz=b; axis='x' if az==bz else 'z'
        lo,hi=sorted([ax,bx] if axis=='x' else [az,bz])
        fixed=az if axis=='x' else ax
        cuts=[]
        for p,width in doors:
            v,f=(p[0],p[1]) if axis=='x' else (p[1],p[0])
            if abs(f-fixed)<.08 and lo<=v<=hi:cuts.append((max(lo,v-width/2),min(hi,v+width/2)))
        cur=lo
        for l,r in sorted(cuts)+[(hi,hi)]:
            if l>cur:obstacles.append(line_rect((cur+l)/2 if axis=='x' else fixed,fixed if axis=='x' else (cur+l)/2,axis,l-cur,thick))
            cur=max(cur,r)
    if zone in ('A','C'):
        j=A if zone=='A' else C
        doors=[(d['point_global'],d['width_m']) for d in j['doors']]
        for a in j['walls']:
            wall([a['start_local'][0]+x,a['start_local'][1]+z],[a['end_local'][0]+x,a['end_local'][1]+z],doors,a['thickness_m'])
    if zone=='G':
        doors=[(d['point_global'],d['width_m']) for d in G['master_gates']]
        for a,b in [([x,z],[x+w,z]),([x,z+h],[x+w,z+h]),([x,z],[x,z+h]),([x+w,z],[x+w,z+h])]:wall(a,b,doors,.35)
        v=next(v for v in G['variants'] if v['id']==variant)
        for r in v['rooms']:
            a,b,c,d=r['rect_global'];ds=[(r['door_point_global'],r['door_width_m'])]
            # bounded room perimeter; skip outer-facing sides which already have master walls.
            for p,q in [([a,b-.125],[a+c,b-.125]),([a,b+d+.125],[a+c,b+d+.125]),([a-.125,b],[a-.125,b+d]),([a+c+.125,b],[a+c+.125,b+d])]:
                if (p[0]==q[0] and min(abs(p[0]-x),abs(p[0]-x-w))<.5) or (p[1]==q[1] and min(abs(p[1]-z),abs(p[1]-z-h))<.5):continue
                wall(p,q,ds)
    for p in pts:
        # Wall/door placements do not create new floor props; closed pallet
        # at a door is represented as a horizontal/vertical span.
        if 'outer' not in p['anchor']:
            obstacles.append(line_rect(*p['map'],p['axis'],p['width_m']+2*p['wing_each_m']))
    grid=set()
    radius=.26
    for i in range(nx):
     for k in range(nz):
      a,b=x0+i*step,z0+k*step
      if a<radius or a>240-radius or b<radius or b>180-radius:continue
      if zone=='L':
       if not all(pt_in_poly(a+dx,b+dz,M['ship_hull_polygon']) for dx,dz in [(radius,0),(-radius,0),(0,radius),(0,-radius)]):continue
      elif b>144-radius:continue
      if not any(inside(a,b,r,radius) for r in obstacles):grid.add((i,k))
    def snap(q):
        i,k=round((q[0]-x0)/step),round((q[1]-z0)/step)
        cells=sorted(((a,b) for a in range(i-1,i+2) for b in range(k-1,k+2) if (a,b) in grid),key=lambda c:(x0+c[0]*step-q[0])**2+(z0+c[1]*step-q[1])**2)
        return cells[0] if cells else None
    links={}
    for p in pts:
        if p['kind']!='vault':continue
        a,b=map(snap,p['landing_map'])
        if a and b:links.setdefault(a,[]).append(b);links.setdefault(b,[]).append(a)
    # Ground region boundary connected to main open road network; for ship
    # use the two actual gangway landing points (inside hull).
    seeds=([snap([122,157]),snap([151,160])] if zone=='L' else [c for c in grid if c[0] in [0,nx-1] or c[1] in [0,nz-1]])
    queue=deque(c for c in seeds if c is not None);seen=set(queue)
    while queue:
        a,b=queue.popleft()
        for n in [(a+1,b),(a-1,b),(a,b+1),(a,b-1)]+links.get((a,b),[]):
            if n in grid and n not in seen:seen.add(n);queue.append(n)
    report=[]
    for p in pts:
        for side,q in enumerate(p['landing_map']):
            report.append(dict(id=p['id'],side=side,connected=snap(q) in seen))
    return {'zone':zone,'variant':variant,'grid_step_m':step,'radius_m':radius,'samples':len(report),'failed':[v for v in report if not v['connected']]}
route_reports=[zone_routes(z,'A') for z in Z if z!='J']+[zone_routes('G','B')]
print('local all-down routes',sum(r['samples'] for r in route_reports),'failures',[(r['zone'],r['variant'],r['failed']) for r in route_reports if r['failed']])
if any(r['failed'] for r in route_reports):raise SystemExit('Resolve local route failures')
profiles={}
for profile in P['profiles']:
 pts=active(profile['id'],'A')
 profiles[profile['id']]={'zones':profile['open_zones'],'vaults':sum(p['kind']=='vault' for p in pts),'pallets':sum(p['kind']=='pallet' for p in pts),'ids':[p['id'] for p in pts]}
data={'schema':'03-33.harbor-chase.v1','status':'design-only','sources':[str(f.relative_to(D.parent)) for f in [H/'master/harbor-layout.json',H/'development-plan.json',H/'zone-a-office/office-layout.json',H/'zone-c-power/power-layout.json',H/'zone-e-h-container-yards/container-yards.json',H/'zone-g-warehouse/warehouse-layout.json',H/'zone-l-ship/ship-layout.json']],'units':'meters; x east, z south, map origin NW; Three worldX=mapX-120, worldZ=mapZ-90','variants':'Select exactly one warehouse variant, never duplicate same ID','profiles':profiles,'placements':rows,'guardrails':{'never_place':['roads R01–R14','pier J and gangways GW1/GW2','rescue dock K-DK and boats','ship lower level and deck edge','closed zones','mission, CCTV or Osman camera interaction space','exit interaction radius'],'no_pallets_in':['J','K','L'],'no_stun':True,'state_machine':['READY','DROPPING','DOWN','BREAKING','BROKEN'],'no_reset_midround':True}}
(D/'placements.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
(D/'geometry-audit.json').write_text(json.dumps({'status':'source-plan landing samples and local all-down grid with permanent vault links; not real collider/navmesh','samples':total,'failures':failures,'local_all_down_route_reports':route_reports,'profiles':profiles,'notes':['Both G variants checked. Source group reservations are conservative. J and gangways deliberately clear. Local zone perimeter seeded from exterior; full cross-zone navigation, final support geometry, quest/escape triggers and scope boundaries require blockout checks; no verified gameplay.']},ensure_ascii=False,indent=2)+'\n')
# Draw a clean overview plus closer zone sheets. Grid and labels are generated from the same JSON.
def svg(profile='full',variant='A',zone=None):
 pts=active(profile,variant)
 if zone:pts=[p for p in pts if p['zone']==zone]
 x0,z0,w,h=Z[zone]['rect'] if zone else (0,0,240,180)
 # include outside land at windows
 if zone:x0-=4;z0-=4;w+=8;h+=8
 scale=min(17 if zone else 7.5,1740/w,1320/h)
 margin=80;ox=margin;oy=145; W=max(1040,math.ceil(w*scale)+160); H=math.ceil(h*scale)+245
 out=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',f'<rect width="{W}" height="{H}" fill="#112231"/>']
 def text(x,y,s,n=22,c='#f2f6eb',weight=400,anchor='start'):
  out.append(f'<text x="{x:.2f}" y="{y:.2f}" font-family="Noto Sans Thai,sans-serif" font-size="{n}" font-weight="{weight}" fill="{c}" text-anchor="{anchor}">{html.escape(str(s))}</text>')
 def xy(x,z):return ox+(x-x0)*scale,oy+(z-z0)*scale
 def rect(r,fill,stroke='none',sw=1,opacity=1):
  x,z,a,b=r;X,Y=xy(x,z);out.append(f'<rect x="{X:.2f}" y="{Y:.2f}" width="{a*scale:.2f}" height="{b*scale:.2f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}"/>')
 text(80,48,'03:33 · DEAD HARBOR / CHASE PLAN',25,'#8ddbc4',700)
 text(80,92,f'ท่าเรือมรณะ · {profile.upper() if not zone else zone+" "+Z[zone]["name_th"]} · โกดัง {variant}',32,weight=700)
 text(80,126,f'{sum(p["kind"]=="vault" for p in pts)} จุดปีน  /  {sum(p["kind"]=="pallet" for p in pts)} ไม้พับ   |   เหนือ ↑   ·   2D เท่านั้น',20,'#a6c8d0')
 out.append(f'<defs><clipPath id="clip"><rect x="{ox}" y="{oy}" width="{w*scale}" height="{h*scale}"/></clipPath></defs><g clip-path="url(#clip)">')
 rect([0,0,240,144],'#465b59');rect([0,144,240,36],'#17465c')
 for road in M['roads']:rect(road['rect'],'#71817c')
 open_zones=profiles[profile]['zones']
 for id,z in Z.items():
  if id=='L':
   hull=' '.join(f'{a:.2f},{b:.2f}' for a,b in [xy(*q) for q in M['ship_hull_polygon']]);out.append(f'<polygon points="{hull}" fill="{'#375657' if id in open_zones else '#212e35'}" stroke="#a9bec0"/>')
  else:rect(z['rect'],'#375657' if id in open_zones else '#212e35','#a9bec0',1.2,.9)
 for o in M['water_access']:rect(o['rect'],'#86958b','#b8cec2')
 for id,r in rects_for(variant):rect(r,'#263c45','#6c9297',.7)
 if zone in ('A','C'):
  plan=A if zone=='A' else C
  origin=Z[zone]['rect'][:2]
  for wall in plan['walls']:
   a,b=wall['start_local'],wall['end_local']; px,pz=xy(a[0]+origin[0],a[1]+origin[1]);qx,qz=xy(b[0]+origin[0],b[1]+origin[1])
   out.append(f'<line x1="{px}" y1="{pz}" x2="{qx}" y2="{qz}" stroke="#d0ddd4" stroke-width="2"/>')
  for door in plan['doors']:
   x,z=xy(*door['point_global']);out.append(f'<circle cx="{x}" cy="{z}" r="4" fill="#f3f6ee"/>')
 for id,z in Z.items():
  if id not in open_zones:rect(z['rect'],'#0e1c25',opacity=.65)
  x,z0a=z['rect'][:2];X,Zp=xy(x+1,z0a+1)
  if not zone:text(X,Zp+16,id+' · '+z['name_th']+(' (ปิด)' if id not in open_zones else ''),14,'#dbeee5' if id in open_zones else '#91a2aa',700)
 for exit in M['exits']:
  if exit['id'] not in next(p['escape_ids'] for p in P['profiles'] if p['id']==profile):continue
  X,Zp=xy(*exit['point']);out.append(f'<circle cx="{X}" cy="{Zp}" r="9" fill="#7de3a3" stroke="#112231" stroke-width="2"/>');text(X+13,Zp+4,exit['id'],14,'#c7ffd5',700)
 for p in pts:
  x,z=p['map'];X,Zp=xy(x,z);color='#64d8f6' if p['kind']=='vault' else '#ffce61';s=p['width_m']*scale/2
  dx,dz=(s,0) if p['axis']=='x' else (0,s)
  if zone and p['wing_each_m']:
   wing=p['wing_each_m']*scale;wx,wz=(wing,0) if p['axis']=='x' else (0,wing)
   out.append(f'<line x1="{X-dx-wx}" y1="{Zp-dz-wz}" x2="{X+dx+wx}" y2="{Zp+dz+wz}" stroke="#cbd6c6" stroke-width="5"/>')
  out.append(f'<line x1="{X-dx}" y1="{Zp-dz}" x2="{X+dx}" y2="{Zp+dz}" stroke="{color}" stroke-width="5" stroke-linecap="round"/>')
  for q in p['landing_map']:
   qx,qz=xy(*q);out.append(f'<circle cx="{qx}" cy="{qz}" r="2.8" fill="{color}"/>')
  # compact, short label with dark halo
  radius=10 if zone else 9
  out.append(f'<circle cx="{X}" cy="{Zp}" r="{radius}" fill="{color}" stroke="#10222d" stroke-width="2"/>')
  if p['id'] in ('HP02','HP03'):text(X-10,Zp+20,p['id'],14 if zone else 12,color,700,'end')
  else:text(X+13,Zp-7,p['id'],14 if zone else 12,color,700)
 out.append('</g>')
 text(80,H-62,'ฟ้า HW = ช่องปีนสองฝ่าย   ·   เหลือง HP = ไม้พับ (คนปีน / ผีทำลายหรืออ้อม)',18,'#d5e8e5')
 text(80,H-30,'จุดเขียว = ทางหนี   |   ผังเสนอเท่านั้น ยังไม่สร้าง collider หรือทดสอบเกมจริง',17,'#a6c8d0')
 out.append('</svg>')
 return '\n'.join(out)
for prof in profiles:(D/f'map-{prof}.svg').write_text(svg(prof))
for zone in Z:
 if zone!='J':(D/f'zone-{zone.lower()}.svg').write_text(svg(zone=zone))
(D/'zone-g-alternative.svg').write_text(svg(variant='B',zone='G'))
print(profiles)
