"""Validate real auto-loadout cohort, write Thai per-role report and raw archive.
Usage: python scripts/report-auto-cohorts.py OUT DEST LABEL --tier expert --baseline OLD
The output folder must contain one revision, never fill a new run with older data.
"""
import argparse, collections, hashlib, json, pathlib, zipfile

p=argparse.ArgumentParser()
p.add_argument("source",type=pathlib.Path)
p.add_argument("dest",type=pathlib.Path)
p.add_argument("label")
p.add_argument("--tier",action="append",choices=["normal","hard","expert"],required=True)
p.add_argument("--baseline",type=pathlib.Path)
a=p.parse_args()
tiers={"normal":("easy",.6),"hard":("normal",.6),"expert":("hard",.8)}
maps=("dorm","hospital"); sides=("survivors","hunter","control")
names={"warden":"มอร์แกน","doll":"เอเวลิน","cursedDoll":"ลิลิธ","blackout":"น็อกซ์","shadow":"เวสเปอร์","osman":"ออสมัน"}
rows=[]; paths=[]; changes=[]
def geometry(row):return [v[:3] for v in row["start"]]
for higher in dict.fromkeys(a.tier):
 lower,threshold=tiers[higher]
 for m in maps:
  for i in range(6):
   group=[]
   for side in sides:
    f=a.source/f"{higher}-0-{m}-{i}-{side}.json"
    row=json.loads(f.read_text()); paths.append(f)
    assert (row["higher"],row["lower"],row["map"],row["block"],row["i"],row["expert"])==(higher,lower,m,0,i,side),f
    assert len(row["survivors"])==4 and len(row["opponents"])==1 and row["winner"] in sides[:2]+("draw",) and row["result"],f
    assert all("performance" in actor and "score" in actor for actor in row["survivors"]+row["opponents"]),f
    group.append(row)
    if a.baseline:
     old=json.loads((a.baseline/f.name).read_text())
     assert (old["seed"],old["roles"],old["type"],geometry(old))==(row["seed"],row["roles"],row["type"],geometry(row)),f
     if old!=row:
      changes.append((f.name,old["winner"],row["winner"],old["escaped"],row["escaped"],old["opponents"][0]["catches"],row["opponents"][0]["catches"]))
   assert all((x["seed"],x["roles"],x["type"],geometry(x))==(group[0]["seed"],group[0]["roles"],group[0]["type"],geometry(group[0])) for x in group),(higher,m,i)
   rows+=group
assert len(rows)==36*len(set(a.tier))
a.dest.mkdir(parents=True,exist_ok=True)
archive=a.dest/f"{a.label}-auto-full-data.zip"
with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_DEFLATED) as z:
 for f in paths:z.write(f,f.name)
 for name in ("source-tree.txt","script-sha256.txt"):
  f=a.source/name
  assert f.is_file(),name
  z.write(f,name)
sha=hashlib.sha256(archive.read_bytes()).hexdigest()
t=["# เกมจริง Standard 4v1 — เปิร์กอัตโนมัติ", "",
   f"Source tree: `{(a.source/'source-tree.txt').read_text().strip()}` · ตรวจครบ {len(rows)} เกม/{len(rows)//3} ชุดคู่เทียบ seed, อาชีพ, ตำแหน่งเริ่มเดียวกัน. เปิร์กที่แนะนำอาจต่างตามระดับจริง; ไม่ถือเสมอเป็นชนะ.", "",
   "| คู่ระดับ | แมพ | ฝั่ง | ชนะ | เสมอ | แพ้ | ชนะควบคุมระดับล่าง | เกณฑ์ |", "|---|---|---|---:|---:|---:|---:|---|"]
for higher in dict.fromkeys(a.tier):
 lower,threshold=tiers[higher]
 for m in ("all",*maps):
  for side in sides[:2]:
   selected=[r for r in rows if r["higher"]==higher and r["expert"]==side and (m=="all" or r["map"]==m)]
   ctrl=[r for r in rows if r["higher"]==higher and r["expert"]=="control" and (m=="all" or r["map"]==m)]
   n=len(selected);wins=sum(r["winner"]==side for r in selected);ties=sum(r["winner"]=="draw" for r in selected);cw=sum(r["winner"]==side for r in ctrl)
   ok=wins/n>threshold if higher=="expert" else wins/n>=threshold
   t.append(f"| {higher}/{lower} | {m} | {side} | {wins}/{n} ({100*wins/n:.1f}%) | {ties} | {n-wins-ties} | {cw}/{len(ctrl)} | {'ผ่าน' if ok else 'ยังไม่ผ่าน'} |")
 t+=["",f"## {higher}/{lower} รายอาชีพ — ผู้รอดชีวิต","| แมพ | อาชีพ | นัด | ชนะทีม | หนี | งาน | สกิล | ถ่วงเวลา(วิ) | คะแนน | ควบคุม | เปลี่ยนแปลง |","|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
 for m in maps:
  data=[r for r in rows if r["higher"]==higher and r["map"]==m]
  jobs=sorted({p["job"] for r in data for p in r["survivors"]})
  for j in jobs:
   actual=[(r,p) for r in data if r["expert"]=="survivors" for p in r["survivors"] if p["job"]==j]
   ctrl=[p for r in data if r["expert"]=="control" for p in r["survivors"] if p["job"]==j]
   assert len(actual)==len(ctrl)>0
   n=len(actual);players=[p for _,p in actual]
   wins=sum(r["winner"]=="survivors" for r,_ in actual);esc=sum(p["status"]=="escaped" for p in players)
   def total(key):return sum(p["performance"].get(key,0) for p in players)
   score=sum(p["score"] for p in players);bs=sum(p["score"] for p in ctrl);pct=f"{100*(score-bs)/bs:+.1f}%" if bs else "—"
   t.append(f"| {m} | {players[0]['name']} | {n} | {wins}/{n} | {esc} | {total('quests'):g} | {total('skill'):g} | {total('delaySeconds'):g} | {score:g} | {bs:g} | {pct} |")
 t+=["",f"## {higher}/{lower} รายอาชีพ — ผู้ล่า","| แมพ | ผู้ล่า | นัด | ชนะ | เสมอ | ตี | สกิล | ล้ม | ตาย | ไล่(วิ) | คะแนน | ควบคุม | เปลี่ยนแปลง |","|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
 for m in maps:
  data=[r for r in rows if r["higher"]==higher and r["map"]==m]
  for hunter in sorted({r["type"] for r in data}):
   actual=[r for r in data if r["expert"]=="hunter" and r["type"]==hunter]
   ctrl=[r for r in data if r["expert"]=="control" and r["type"]==hunter]
   assert len(actual)==len(ctrl)>0
   n=len(actual);players=[r["opponents"][0] for r in actual];wins=sum(r["winner"]=="hunter" for r in actual);ties=sum(r["winner"]=="draw" for r in actual)
   def total(key):return sum(p["performance"].get(key,0) for p in players)
   score=sum(p["score"] for p in players);bs=sum(r["opponents"][0]["score"] for r in ctrl);pct=f"{100*(score-bs)/bs:+.1f}%" if bs else "—"
   t.append(f"| {m} | {names.get(hunter,hunter)} | {n} | {wins}/{n} | {ties} | {total('heartsHit'):g} | {total('skill'):g} | {total('downs'):g} | {total('deaths'):g} | {total('chaseSeconds'):g} | {score:g} | {bs:g} | {pct} |")
if a.baseline:
 t+=["",f"## เปรียบเทียบผลเดิมโดยตรง — {len(rows)-len(changes)}/{len(rows)} JSON ตรงทุกฟิลด์","| เกม | ผลก่อน | ผลหลัง | หนีก่อน | หนีหลัง | ตีก่อน | ตีหลัง |","|---|---|---|---:|---:|---:|---:|"]
 t += ["| "+" | ".join(map(str,c))+" |" for c in changes]
t+=["","## รายการเกมจริง","| คู่ระดับ | แมพ | seed | ฝั่งทดสอบ | ผู้ล่า/เปิร์ก | ผล | หนี | งาน | เวลา |","|---|---|---:|---|---|---|---:|---:|---:|"]
for r in rows:t.append(f"| {r['higher']}/{r['lower']} | {r['map']} | {r['seed']} | {r['expert']} | {r['type']} / {r['start'][-1][3]} | {r['winner']} | {r['escaped']} | {r['work']} | {r['seconds']} |")
t+=["","ตัวเลขมาจาก host simulation ที่จบจริง ไม่ใช่ผลอุปกรณ์จริงหรืออัตราการสำเร็จสกิลต่อโอกาส (จำนวนสกิลในเกมเต็มเป็นจำนวนครั้งเท่านั้น). ไม่เปลี่ยนเกณฑ์เดิม. ชุดนี้แยกจาก fixed-loadout, staged skills, Full 8v2 และ varied.",f"ข้อมูลดิบ [{archive.name}]({archive.name}) SHA-256 `{sha}`."]
(a.dest/f"{a.label}-auto-full.th.md").write_text("\n".join(t)+"\n")
print(f"Verified {len(rows)} complete matches; changed JSON: {len(changes)}")
