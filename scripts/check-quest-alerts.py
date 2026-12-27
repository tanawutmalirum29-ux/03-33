"""Local host and projected views, with the production controls and map SVG.
CHROMIUM_PATH=/usr/bin/chromium python scripts/check-quest-alerts.py
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

with ThreadingHTTPServer(("127.0.0.1",0),partial(Files,directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=["--no-sandbox"])
    page=browser.new_page(has_touch=True,viewport={"width":844,"height":390})
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.goto(f"http://127.0.0.1:{server.server_port}/package.json")
    page.set_content('''<!doctype html><html lang="th"><meta charset="utf-8">
      <link rel="stylesheet" href="/public/style.css"><link rel="stylesheet" href="/public/work.css">
      <link rel="stylesheet" href="/public/ward.css"><body></body></html>''')
    page.evaluate('''async () => {
      const html=await (await fetch('/public/index.html')).text();
      const doc=new DOMParser().parseFromString(html,'text/html');
      const $=id=>document.getElementById(id);
      document.body.replaceChildren(doc.getElementById("hud"),doc.getElementById("panels"));
      $("hud").hidden=false;
      for(const el of $("hud").children)if(!["questExposure","dormWork","questPanel","timer"].includes(el.id))el.hidden=true;
      $("timer").textContent="03:33";
      const {newGame,stateFor,step}=await import('/src/game.js');
      const {target}=await import('/src/dorm-quests.js');
      const {workPanel}=await import('/src/dorm-ui.js');
      const {createQuestUI}=await import('/src/quest-ui.js');
      const {questAttempt,questView}=await import('/src/quest-work.js');
      const {showQuestExposure}=await import('/src/quest-alarm-ui.js');
      const {tickQuestCompletions}=await import('/src/quest-completion.js');
      const {updateJournal}=await import('/src/journal.js');
      let g,p,spec;
      const refresh=()=>{
        const view=stateFor(g,0);
        board.update(view,view.dorm?view.players[0]:null);
        panel.update(view.questView);
        showQuestExposure(document,view.questExposure);
      };
      const tick=input=>step(g,{0:{forward:0,right:0,yaw:p.yaw,pitch:0,...input}},.05);
      const board=workPanel(work=>{tick({work});refresh()},()=>{},()=>{});
      const panel=createQuestUI(document,cmd=>{questAttempt(g,p,spec,cmd);refresh()});
      window.alarmFixture=hospital=>{
        panel.close();board.update(null,null);
        g=newGame([0,1,8,9],{...(hospital?{map:"hospital"}:{dormV2:true}),ghostSlot:8,secondGhost:{slot:9}});
        p=g.players[0];
        for(const hunter of [g.ghost,g.partner])Object.assign(hunter,{active:true,delay:0,wakeRemaining:0,floor:hospital?13:4});
        if(hospital){
          spec={id:"sample:wires",type:"wires",title:"ต่อสายไฟห้องฉุกเฉิน",x:3,z:8,floor:11,seconds:6,checkSight:false};
          Object.assign(p,{x:3,z:8,floor:11});
          questAttempt(g,p,spec,true);refresh();
          const v=questView(g,p);
          return "#questChoices [data-option='"+v.options.findIndex(opt=>opt.label!==v.clueKey)+"']";
        }
        const q=target(g,"tools");
        Object.assign(p,q.stand,{yaw:Math.atan2(q.dx,q.dz)});
        tick({use:true});refresh();
        return "#workKeys button:nth-child("+(p.work.buttons.findIndex(s=>!p.work.readout.endsWith(s))+1)+")";
      };
      window.checkMap=slot=>{
        updateJournal(stateFor(g,slot),slot,0,true);
        return document.querySelectorAll("#plan [data-quest-failure]").length;
      };
      window.advance=dt=>{tickQuestCompletions(g,dt);refresh()};
    }''')
    for width,height in [(568,320),(844,390),(390,844),(1280,720)]:
        page.set_viewport_size(dict(width=width,height=height))
        for hospital in [True,False]:
            name="hospital" if hospital else "dorm"
            selector=page.evaluate("h=>alarmFixture(h)",hospital)
            warning=page.locator("#questExposure")
            assert warning.is_hidden()
            page.locator(selector).tap()
            assert warning.is_visible() and "ผู้ล่าเห็นตำแหน่งของคุณ" in warning.inner_text()
            assert "8 วิ" in warning.inner_text()
            assert warning.evaluate("e=>e.parentElement.id")==("questPanel" if hospital else "workDesk")
            rect=warning.bounding_box()
            assert rect["y"]>=0 and rect["y"]+rect["height"]<=height,(name,width,rect)
            assert warning.evaluate("e=>e.parentElement.scrollWidth<=e.parentElement.clientWidth+1")
            if folder:=os.environ.get("SCREENSHOT_DIR"):
                Path(folder).mkdir(parents=True,exist_ok=True)
                page.wait_for_timeout(350)
                page.screenshot(path=str(Path(folder)/f"{name}-{width}.png"))
            page.locator("#questCancel" if hospital else "#workClose").tap()
            assert warning.is_visible() and warning.evaluate("e=>e.parentElement.id")== "hud"
            page.evaluate("advance(2)")
            assert "6 วิ" in warning.inner_text()
            for slot in (8,9):
                assert page.evaluate("slot=>checkMap(slot)",slot)==1,(name,slot)
            if folder and width==1280:
                page.evaluate("""() => {
                    const $=id=>document.getElementById(id);
                    $("panels").hidden=$("box").hidden=$("paused").hidden=false;
                    $("box").classList.add("guide");$("box").dataset.section="paused";
                    $("back").hidden=true;
                }""")
                page.locator("#plan").screenshot(path=str(Path(folder)/f"{name}-hunter.png"))
                page.evaluate('document.getElementById("panels").hidden=true')
            assert page.evaluate("checkMap(1)")==0
            page.evaluate("advance(6)")
            assert warning.is_hidden()
            assert page.evaluate("checkMap(8)")==0
            print(name,width,height,"OK",flush=True)
    # Solve the real ward drill menu with a simulated practice clock and the
    # public clue for each device. Recreate the DOM to detach the match panel.
    page.evaluate('''async () => {
      const html=await (await fetch('/public/index.html')).text();
      const doc=new DOMParser().parseFromString(html,'text/html');
      const $=id=>document.getElementById(id);
      document.body.replaceChildren(doc.getElementById("hud"),doc.getElementById("panels"));
      $("panels").hidden=$("box").hidden=$("wardMenu").hidden=false;
      $("hud").hidden=true;
      const {setupWardDrills}=await import("/src/ward-drills.js");
      const {createQuestUI}=await import("/src/quest-ui.js");
      const {nextDuct}=await import("/src/dorm-vent.js");
      const {orderedDeviceOptions}=await import("/src/hospital-quest-control.js");
      let now=10000,v=null;
      Object.defineProperty(performance,"now",{value:()=>now});
      const ui=createQuestUI(document,c=>drills.input(c));
      const drills=setupWardDrills({update(next){v=next;ui.update(next)},close(){ui.close()}},()=>{});
      window.runDrills=()=>{
        const overflow=[],root=$("questPanel");
        let done=0,ticks=0;
        const clicks=s=>root.querySelector(s).click();
        for(const btn of $("wardGrid").children){
          btn.click();
          for(let i=0;i<180&&drills.active;i++){
            ticks++;
            const c=v.control,index=v.options.findIndex(opt=>opt.label===v.clueKey);
            if(v.notice)throw Error(v.notice+" "+v.type+JSON.stringify(c));
            if(root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+1)overflow.push([v.type,c.phase,root.scrollWidth-root.clientWidth,root.scrollHeight-root.clientHeight]);
            now+=250;drills.tick(.25);
            if(c.phase==="work")clicks("#questWorkAction");
            else if(c.phase==="pipe")clicks("[data-pipe='"+nextDuct(c)+"']");
            else if(c.phase==="dial")clicks(orderedDeviceOptions(v.options)[c.position].label===v.clueKey?"#questDeviceConfirm":"#questDialNext");
            else if(c.phase==="browse"&&c.selected)clicks("#questDeviceConfirm");
            else clicks("[data-option='"+index+"']");
          }
          if(!btn.classList.contains('passed')||document.activeElement!==btn||$("questPanel").parentNode!==$("hud"))throw Error("did not finish "+btn.value);
          done++;
        }
        return {done,ticks,overflow:overflow.slice(0,6)};
      }
    }''')
    for width,height in [(568,320),(390,844),(844,390),(1280,720)]:
        page.set_viewport_size(dict(width=width,height=height))
        result=page.evaluate("runDrills()")
        assert result["done"]==14 and not result["overflow"],(width,result)
        print("ward drills",width,height,result["done"],"OK",flush=True)
    assert not errors,errors
    browser.close()
    server.shutdown()
