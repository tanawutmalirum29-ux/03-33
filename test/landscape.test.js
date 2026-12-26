import test from "node:test";
import assert from "node:assert/strict";
import { setupLandscape, visibleScreen, toggleFullscreen, panelScrollDelta } from "../src/landscape.js";

function fixture(w, h) {
  const eventTarget = () => {
    const listeners = new Map();
    return { addEventListener(n, cb) { listeners.set(n, cb); },
      fire(n) { listeners.get(n)?.(); } };
  };
  const els = new Map(["entry","home","panels","wide","pauseWide","screenStatus","enter"].map(id =>
    [id, { id, hidden: true, attrs: {}, setAttribute(k,v) { this.attrs[k]=v; } }]));
  const values = {}, calls = [];
  const root = {
    style: { setProperty(k,v) { values[k]=v; } },
    classList: { toggle(k,v) { values[k]=v; } },
    async requestFullscreen() { calls.push("full"); doc.fullscreenElement=root; },
  };
  const doc = { ...eventTarget(), documentElement:root, getElementById(id) { return els.get(id); },
    async exitFullscreen() { calls.push("exit"); doc.fullscreenElement=null; } };
  root.ownerDocument=doc;
  const win = { ...eventTarget(), visualViewport: { ...eventTarget(), width:w, height:h, offsetTop:0, offsetLeft:0 },
    screen: { orientation: { ...eventTarget(), async lock(mode) { calls.push(mode); } } },
    setTimeout() {}, clearTimeout() {} };
  const sync=setupLandscape(()=>calls.push("resize"),()=>calls.push("unlock"),win,doc);
  return { els, values, calls, root, doc, win, sync };
}
test("already landscape: iPad can play immediately, no implicit fullscreen/orientation call", () => {
  const { els, values, calls }=fixture(1180,686);
  assert.equal(els.get("entry").hidden,true);
  assert.equal(els.get("home").inert,false);
  assert.equal(values.turned,false);
  assert.deepEqual(calls,["resize"]);
});
test("portrait entry closes automatically with actual rotation, or rotates with explicit action without fullscreen", async()=>{
  const f=fixture(390,844);
  assert.equal(f.els.get("entry").hidden,false);
  f.win.visualViewport.width=844; f.win.visualViewport.height=390;
  f.win.visualViewport.fire("resize");
  assert.equal(f.els.get("entry").hidden,true);
  f.els.get("enter").onclick();
  assert(!f.calls.includes("landscape"));
  const g=fixture(390,844);
  g.els.get("enter").onclick();
  assert.equal(g.els.get("entry").hidden,true);
  assert.equal(g.values.turned,true);
  assert(g.calls.includes("landscape"));
  assert(!g.calls.includes("full"));
});
test("fullscreen is independent, exits via standard or WebKit event, and follows reduced visible area",async()=>{
  const f=fixture(1180,686);
  await f.els.get("wide").onclick();
  assert(f.calls.includes("full"));
  assert(!f.calls.includes("landscape"));
  assert.equal(f.els.get("wide").attrs["aria-pressed"],"true");
  await f.els.get("pauseWide").onclick();
  assert(f.calls.includes("exit"));
  f.win.visualViewport.height=600; f.win.visualViewport.offsetTop=3;
  f.doc.fire("webkitfullscreenchange");
  assert.equal(f.values["--screen-height"],"600px");
  assert.equal(f.values["--screen-top"],"3px");
  assert.equal(f.els.get("wide").attrs["aria-pressed"],"false");
  await f.els.get("wide").onclick();
  f.doc.fullscreenElement=null; // browser's own fullscreen dismissal
  f.win.visualViewport.height=0;
  f.doc.fire("fullscreenchange");
  assert.equal(f.values["--screen-height"],"600px");
  f.win.visualViewport.height=550;
  f.sync(); // missed/delayed browser event
  assert.equal(f.values["--screen-height"],"550px");
  assert.equal(f.els.get("pauseWide").attrs["aria-pressed"],"false");
  assert.equal(f.els.get("entry").hidden,true);
});
test("legacy WebKit fullscreen API and unsupported browser",async()=>{
  const calls=[], doc={webkitFullscreenElement:null,webkitExitFullscreen(){calls.push("exit");}};
  const root={ownerDocument:doc,webkitRequestFullscreen(){calls.push("enter");}};
  await toggleFullscreen(root);doc.webkitFullscreenElement=root;
  await toggleFullscreen(root);
  assert.deepEqual(calls,["enter","exit"]);
  await assert.rejects(toggleFullscreen({ownerDocument:{}}));
});
test("invalid/hidden geometry is ignored; keyboard does not rotate logical scene",()=>{
  const f=fixture(390,844);
  f.els.get("enter").onclick();
  f.doc.activeElement={id:"code"};f.win.visualViewport.height=300;
  f.sync();assert.equal(f.values.turned,true);
  f.doc.hidden=true;f.win.visualViewport.height=0;f.sync();
  assert.equal(visibleScreen(f.win,f.doc),null);
  assert.equal(f.values["--screen-height"],"300px");
});

test("normal viewport uses the live CSS area despite stale positive iPad visualViewport dimensions",()=>{
  const f=fixture(768,169);
  const probe={offsetWidth:768,offsetHeight:444};
  f.win.CSS={supports:()=>true};
  f.els.set("screenProbe",probe);
  f.win.visualViewport.offsetTop=60;
  f.sync();
  assert.deepEqual(visibleScreen(f.win,f.doc),{width:768,height:444,left:0,top:0});
  assert.equal(f.values["--screen-height"],"100dvh");
  assert.equal(f.values["--screen-width"],"100dvw");
  assert.equal(f.values["--screen-top"],"0px");
  assert(!f.values.turned);
  // Actual split-screen/rotation is honored; the stale visual viewport
  // does not keep landscape if the dynamic viewport has become portrait.
  probe.offsetWidth=390;probe.offsetHeight=844;f.sync();
  assert(f.values.turned);
  probe.offsetWidth=1180;probe.offsetHeight=686;f.sync();
  assert(!f.values.turned);
});

test("all text inputs intentionally use keyboard-reduced geometry, restore CSS bounds on blur",()=>{
  const f=fixture(390,844);
  f.win.CSS={supports:()=>true};f.els.set("screenProbe",{offsetWidth:390,offsetHeight:844});
  f.sync();f.els.get("enter").onclick();assert(f.values.turned);
  for(const id of ["code","playerName","roomName"]){
    f.doc.activeElement={id};f.win.visualViewport.height=175;f.win.visualViewport.offsetTop=17;
    f.sync();assert.equal(f.values["--screen-height"],"175px");assert.equal(f.values["--screen-top"],"17px");assert(f.values.turned);
    f.doc.activeElement=null;f.sync();
    assert.equal(f.values["--screen-height"],"100dvh");assert.equal(f.values["--screen-top"],"0px");assert(f.values.turned);
  }
});

test("modal swipe follows logical vertical axis on real and rotated screen",()=>{
  assert.equal(panelScrollDelta(0,-80,false),80);
  assert.equal(panelScrollDelta(80,0,true),80);
  assert.equal(panelScrollDelta(-80,0,true),-80);
  assert.equal(panelScrollDelta(0,100,true),0);
});

test("direct invite in portrait waits for the orientation gesture before making a modal interactive",()=>{
 const f=fixture(360,713);f.els.get("panels").hidden=false;f.sync();
 assert.equal(f.els.get("entry").hidden,false);assert.equal(f.els.get("panels").inert,true);
 f.els.get("enter").onclick();assert.equal(f.els.get("entry").hidden,true);
 assert.equal(f.els.get("panels").inert,false);assert.equal(f.els.get("home").inert,true);
});
