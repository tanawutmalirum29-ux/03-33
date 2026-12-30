"""Validate actual 8v2 outcomes, not the 90-second interim sample."""
import argparse,collections,hashlib,json,pathlib,zipfile
p=argparse.ArgumentParser();p.add_argument("source",type=pathlib.Path);p.add_argument("dest",type=pathlib.Path);p.add_argument("label");a=p.parse_args()
rows=[json.loads(f.read_text()) for f in sorted(a.source.glob("*.json"))]
assert len(rows)==18
assert len({(r["map"],r["i"],r["expert"]) for r in rows})==18
assert all(len(r["survivors"])==8 and len(r["opponents"])==2 and r["winner"] in ("survivors","hunter","draw") for r in rows)
for m in ("dorm","hospital"):
 for i in (0,1,2):
  q=[r for r in rows if r["map"]==m and r["i"]==i]
  assert len(q)==3 and {r["expert"] for r in q}=={"survivors","hunter","control"}
  assert all(r["seed"]==q[0]["seed"] and r["start"]==q[0]["start"] and r["roles"]==q[0]["roles"] and r["types"]==q[0]["types"] for r in q)
a.dest.mkdir(parents=True,exist_ok=True)
archive=a.dest/f"{a.label}-full8v2-complete-data.zip"
with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_DEFLATED) as z:
 for f in sorted(a.source.glob("*.json")):z.write(f,f.name)
 z.write(a.source/"source-tree.txt","source-tree.txt")
sha=hashlib.sha256(archive.read_bytes()).hexdigest()
t=["# เกม Full 8v2 จบจริง — 18 เกม","",f"Source tree: {(a.source/'source-tree.txt').read_text().strip()}. 3 ชุดทีม × 2 แมพ × 3 ฝั่งทดสอบ/ควบคุม; ทุกเกมมีผู้รอดชีวิต 8 คนและผู้ล่า 2 คน, ตรวจ seed/ตำแหน่งเริ่มเทียบตรงกัน. แยกจากชุดเกม Standard และตัวอย่าง 90 วินาที.","","| แมพ | ระดับผู้เชี่ยวชาญฝั่ง | ชนะ | เสมอ | แพ้ |","|---|---|---:|---:|---:|"]
for m in ("all","dorm","hospital"):
 for side in ("survivors","hunter"):
  r=[x for x in rows if x["expert"]==side and (m=="all" or x["map"]==m)]
  win=sum(x["winner"]==side for x in r);tie=sum(x["winner"]=="draw" for x in r)
  t.append(f"| {m} | {side} | {win}/{len(r)} ({100*win/len(r):.1f}%) | {tie} | {len(r)-win-tie} |")
t+=["","| แมพ | ชุด | ฝั่ง | ผู้ล่า | ผล | ออกได้ | งาน | เวลาจบ (วิ) |","|---|---:|---|---|---|---:|---:|---:|"]
for r in rows:t.append(f"| {r['map']} | {r['i']} | {r['expert']} | {', '.join(r['types'])} | {r['winner']} | {r['escaped']}/8 | {r['work']} | {r['seconds']} |")
t+=["","## คะแนนรายอาชีพเทียบควบคุม","| ฝั่ง | อาชีพ | คะแนนทดสอบรวม | ควบคุมรวม | เปลี่ยนแปลง |","|---|---|---:|---:|---:|"]
for side,field,key in (("survivors","survivors","job"),("hunter","opponents","type")):
 for role in sorted({a[key] for r in rows for a in r[field]}):
  sums={}
  for mode in (side,"control"):
   sums[mode]=sum(a["score"] for r in rows if r["expert"]==mode for a in r[field] if a[key]==role)
  gain=f"{100*(sums[side]-sums['control'])/sums['control']:+.1f}%" if sums["control"] else "—"
  t.append(f"| {side} | {role} | {sums[side]:.1f} | {sums['control']:.1f} | {gain} |")
t+=["","ผลนี้เป็นเกมจริงที่รัน Headless ผ่าน host ไม่ใช่ iPad หรือเครือข่าย WAN. ขนาดตัวอย่างจำกัด; ไม่แทน benchmark หลัก.",f"ข้อมูลดิบ [{archive.name}]({archive.name}) SHA-256 {sha}."]
(a.dest/f"{a.label}-full8v2-complete.th.md").write_text("\n".join(t)+"\n")
