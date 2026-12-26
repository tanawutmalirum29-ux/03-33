"""Real WebGL scene lifetime fixture, separate from gameplay/balance.
Render the same actual createScene instance across 3 fresh game objects and 4
authored floor views. Synthetic camera placement is for graphics only.
Requires npm ci, Python Playwright, Chromium. Reports resource counts and JS
heap estimates, not physical RAM, GPU timing, or sustained FPS.
"""
import json, os, subprocess, tempfile, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(sys.argv[1]) if len(sys.argv)>1 else None
source=r"""
import {createScene} from "./src/scene.js";
import {newGame} from "./src/game.js";
import {sites} from "./src/dorm-plan.js";
const canvas=document.querySelector("canvas"),world=createScene(canvas);
world.resize(true);
const rows=[],points=[sites["ล็อบบี้"].stand,sites[207].stand,sites[303].stand,sites["ปั๊มน้ำ"].stand];
window.runLifecycle=()=>{
 for(let round=1;round<=3;round++){
   const game=newGame([0],{dormV2:true,spawnRandom:()=>.4});game.dorm.power=63;
   game.dorm.done.push("unlock","fireKey");game.ghost.active=false;
   for(const p of points){
     const me=game.players[0];Object.assign(me,p,{light:true,yaw:0,pitch:0});
     for(let frame=0;frame<2;frame++){
       world.profileStart();const t=performance.now();
       const ok=world.render(100000+round*1000+frame*16,game,0,{exposure:1.2,light:true,bob:0,yaw:0,pitch:0,reduceHaunt:true,perspective:1});
       const cpuMs=performance.now()-t,stats=world.profileEnd();
       if(!ok)throw Error("frame not rendered");
       if(frame)rows.push({round,floor:p.floor,...stats,cpuSubmitMs:cpuMs,jsHeapBytes:performance.memory?.usedJSHeapSize??null});
     }
   }
   // The same renderer returns to menu between fresh rounds, not recreated.
   world.render(110000+round*1000,null,0,{exposure:1.05});
 }
 return rows;
};
"""
with tempfile.TemporaryDirectory(prefix="dorm-lifecycle-") as tmp:
    tmp=Path(tmp);(tmp/"entry.js").write_text(source)
    subprocess.run(["node","--input-type=module","-e",
      "import {build} from 'esbuild'; import fs from 'node:fs'; await build({stdin:{contents:fs.readFileSync(process.argv[1],'utf8'),resolveDir:process.cwd(),sourcefile:'lifecycle.js'},bundle:true,format:'iife',outfile:process.argv[2]});",str(tmp/"entry.js"),str(tmp/"qa.js")],check=True)
    (tmp/"index.html").write_text('<html><style>html,body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script src="./qa.js"></script></html>')
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),headless=True,args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        try:
            page=b.new_page(viewport={"width":384,"height":216});errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto((tmp/"index.html").as_uri(),wait_until="domcontentloaded",timeout=120000)
            page.wait_for_function("!!window.runLifecycle",timeout=120000)
            rows=page.evaluate("window.runLifecycle()")
            assert len(rows)==12 and not errors,errors
            result={"environment":"Chromium SwiftShader 384×216 software; same createScene, 3 rounds x 4 floors; synthetic camera positions; not real device or sustained FPS",
                    "pageErrors":errors,"rows":rows}
            if out:out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+"\n")
            print(json.dumps(result))
        finally:b.close()
