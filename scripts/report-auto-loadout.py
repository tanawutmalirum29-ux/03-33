"""Validate resumable full adjacent-tier games and report results in Thai."""
import argparse, collections, hashlib, json, pathlib, zipfile
p=argparse.ArgumentParser();p.add_argument("source",type=pathlib.Path);p.add_argument("dest",type=pathlib.Path);p.add_argument("label");p.add_argument("--blocks",type=int,default=1);p.add_argument("--suite",choices=("lower","expert"),default="lower");a=p.parse_args()
tiers=[("normal","easy",.6),("hard","normal",.6)] if a.suite=="lower" else [("expert","hard",.8)]
maps=("dorm","hospital"); sides=("survivors","hunter","control")
rows=[];paths=[]
for higher,lower,goal in tiers:
 for block in range(a.blocks):

  for m in maps:
   for i in range(6):
    group=[]
    for side in sides:
     f=a.source/f"{higher}-{block}-{m}-{i}-{side}.json"
     r=json.loads(f.read_text());paths.append(f)
     assert (r["higher"],r["lower"],r["block"],r["map"],r["i"],r["expert"])==(higher,lower,block,m,i,side)
     assert len(r["survivors"])==4 and len(r["opponents"])==1 and r["winner"] in ("survivors","hunter","draw") and r["result"]
     assert r["loadout"]=="auto-major+recommended-minor"
     group.append(r)
    assert all(all(r[k]==group[0][k] for k in ("roles","type","seed")) and [p[:3] for p in r["start"]]==[p[:3] for p in group[0]["start"]] for r in group)
    rows.extend(group)
assert len(rows)==36*len(tiers)*a.blocks
a.dest.mkdir(parents=True,exist_ok=True)
archive=a.dest/f"{a.label}-auto-loadout-data.zip"
with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_DEFLATED) as z:
 for f in paths:z.write(f,f.name)
 z.write(a.source/"source-tree.txt","source-tree.txt")
 if (a.source/"observer-hashes.txt").exists():z.write(a.source/"observer-hashes.txt","observer-hashes.txt")
sha=hashlib.sha256(archive.read_bytes()).hexdigest()
t=["# เกมเต็ม Standard — เปิร์กแนะนำอัตโนมัติ","",f"Source tree: {(a.source/'source-tree.txt').read_text().strip()}; ตรวจครบ {len(rows)} เกม/{len(rows)//3} ชุดจับคู่ seed, ตำแหน่งเริ่ม, อาชีพและผู้ล่าตรงกัน. ทุกเกม 4v1 จนจบ; ผลเสมอไม่ใช่ชนะ. เลือก major โดย policy arena ตามอาชีพ/ระดับ/บริบท และ minor สองช่องตามคำแนะนำเดิม. Major อาจต่างตามระดับที่ทดสอบโดยเจตนา; ไม่ปะปนกับผล fixed perk.","",
"| คู่ระดับ | แมพ | ฝั่ง | ชนะ | เสมอ | แพ้ | ควบคุมระดับล่าง ชนะ | เกณฑ์ |","|---|---|---|---:|---:|---:|---:|---|"]
for h,l,goal in tiers:
 for m in ("all",*maps):
  for side in sides[:2]:
   r=[x for x in rows if x["higher"]==h and x["expert"]==side and (m=="all" or x["map"]==m)]
   c=[x for x in rows if x["higher"]==h and x["expert"]=="control" and (m=="all" or x["map"]==m)]
   if not r:continue
   win=sum(x["winner"]==side for x in r);tie=sum(x["winner"]=="draw" for x in r);cw=sum(x["winner"]==side for x in c)
   ok=win/len(r)>goal if h=="expert" else win/len(r)>=goal
   t.append(f"| {h}/{l} | {m} | {side} | {win}/{len(r)} ({100*win/len(r):.1f}%) | {tie} | {len(r)-win-tie} | {cw}/{len(c)} | {'ผ่าน' if ok else 'ยังไม่ผ่าน'} |")
for h,l,_ in tiers:
 v=[r for r in rows if r["higher"]==h]
 if not v:continue
 t+=["",f"## {h}/{l} คะแนนรายอาชีพ แยกแมพ","| แมพ | ฝั่ง | อาชีพ | จำนวน | คะแนนทดสอบ | ควบคุม | เปลี่ยนแปลง |","|---|---|---|---:|---:|---:|---:|"]
 for m in ("all",*maps):
  for side,field,key in (("survivors","survivors","job"),("hunter","opponents","type")):
   for role in sorted({x[key] for r in v for x in r[field]}):
    groups=[[x for r in v if r["expert"]==mode and (m=="all" or r["map"]==m) for x in r[field] if x[key]==role] for mode in (side,"control")]
    assert len(groups[0])==len(groups[1])
    if not groups[0]:continue
    n=len(groups[0]);s,c=(sum(x["score"] for x in g) for g in groups)
    change=f"{100*(s-c)/c:+.1f}%" if c else "—"
    t.append(f"| {m} | {side} | {role} | {n} | {s:.1f} | {c:.1f} | {change} |")
t+=["","## ผลทุกเกม","| คู่ระดับ | seed | แมพ | ชุด | ฝั่งทดสอบ | ผู้รอดชีวิต | ผู้ล่า | ผล | หนีได้ | งาน | เวลาจบ (วิ) |","|---|---:|---|---:|---|---|---|---|---:|---:|---:|"]
for r in rows:t.append(f"| {r['higher']}/{r['lower']} | {r['seed']} | {r['map']} | {r['i']} | {r['expert']} | {', '.join(r['roles'])} | {r['type']} | {r['winner']} | {r['escaped']}/4 | {r['work']} | {r['seconds']} |")
t+=["","## เปิร์กจริงทุกเกม","| คู่ระดับ | แมพ/ชุด | ฝั่งทดสอบ | major และ minor คน (ลำดับ slot) | major และ minor ผี |","|---|---|---|---|---|"]
for r in rows:
 t.append(f"| {r['higher']}/{r['lower']} | {r['map']}/{r['i']} | {r['expert']} | {'; '.join(q[3]+'+'+'/'.join(q[4]) for q in r['start'][:-1])} | {r['start'][-1][3]}+{'/'.join(r['start'][-1][4])} |")
t+=["","ผลนี้เป็น host simulation จนจบ ไม่ใช่ผลมือถือจริง ไม่ใช้แทนด่านสั้นหรือเกณฑ์สกิล รายละเอียดความสามารถและคะแนนดิบรวมอยู่ใน ZIP.",f"ข้อมูลดิบ [{archive.name}]({archive.name}) SHA-256 {sha}."]
(a.dest/f"{a.label}-auto-loadout.th.md").write_text("\n".join(t)+"\n")
