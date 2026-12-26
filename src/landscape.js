// In portrait, browsers without an orientation API get a clockwise-rotated
// game surface. Undo that rotation for relative mouse and touch movement.
export function logicalDelta(x, y, turned) {
  return turned ? [y, -x] : [x, y];
}

// A finger moves content in the opposite direction of scrollTop.
export function panelScrollDelta(dx, dy, turned) { return -logicalDelta(dx, dy, turned)[1]; }

// Screen orientation is independent of fullscreen. Never enter fullscreen
// just to rotate; browsers that require it for locking use the CSS fallback.
export async function enterLandscape(orientation) {
  try {
    await orientation?.lock?.("landscape");
  } catch {
    // The CSS fallback remains playable.
  }
}

export function fullscreenElement(doc) {
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

export async function toggleFullscreen(root) {
  const doc = root.ownerDocument;
  if (fullscreenElement(doc)) {
    const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
    if (!exit) throw Error("Fullscreen exit unavailable");
    await exit.call(doc);
  } else {
    const enter = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!enter) throw Error("Fullscreen unavailable");
    await enter.call(root);
  }
}

// In iPad WebKit, visualViewport can remain stuck at keyboard/fullscreen
// dimensions even after the browser has returned to its normal viewport.
// Use the measured dynamic CSS viewport as the ordinary game surface instead.
// Only text editing needs the keyboard-reduced visual viewport and its offset.
const editingText=doc=>["code","playerName","roomName","inviteFallback"].includes(doc.activeElement?.id);
function dynamicArea(win,doc){
  if(editingText(doc)||!win.CSS?.supports?.("width","100dvw")||!win.CSS?.supports?.("height","100dvh"))return null;
  const probe=doc.getElementById?.("screenProbe"),width=probe?.offsetWidth,height=probe?.offsetHeight;
  return [width,height].every(n=>Number.isFinite(n)&&n>=1)?{width,height,left:0,top:0}:null;
}
export function visibleScreen(win, doc) {
  const dynamic=dynamicArea(win,doc);
  if(dynamic)return dynamic;
  const vv = win.visualViewport;
  const root = doc.documentElement;
  const width = vv ? vv.width : root.clientWidth || win.innerWidth;
  const height = vv ? vv.height : root.clientHeight || win.innerHeight;
  if (![width, height].every(n => Number.isFinite(n) && n >= 1)) return null;
  return { width, height, left: Number.isFinite(vv?.offsetLeft) ? vv.offsetLeft : 0,
    top: Number.isFinite(vv?.offsetTop) ? vv.offsetTop : 0 };
}

export function setupLandscape(onResize, unlock, win = window, doc = document) {
  const root = doc.documentElement;
  const entry = doc.getElementById("entry");
  const home = doc.getElementById("home");
  const panels = doc.getElementById("panels");
  const buttons = [doc.getElementById("wide"), doc.getElementById("pauseWide")];
  const status = doc.getElementById("screenStatus");
  let accepted = false, portrait = false, previous = "", busy = false, statusTimer;
  function sync() {
    if (doc.hidden) return;
    const dynamic = dynamicArea(win, doc);
    const area = dynamic || visibleScreen(win, doc);
    if (!area) return;
    // Keep this orientation during room-code keyboard entry; the keyboard can
    // make the visible viewport wider than it is tall without rotating iPad.
    if (!editingText(doc)) portrait = area.height > area.width;
    if (!portrait) accepted = true;
    const turned = accepted && portrait;
    const full = !!fullscreenElement(doc);
    const next = JSON.stringify([area, !!dynamic, turned, accepted, full, panels.hidden]);
    if (previous === next) return;
    previous = next;
    for (const [name, value] of Object.entries(area)) {
      // Keep sizing live in CSS even if an app switch pauses JS or events.
      const unit=dynamic&&(name==="width"?"100dvw":name==="height"?"100dvh":null);
      root.style.setProperty("--screen-" + name, unit||value+"px");
    }
    entry.hidden = accepted;
    home.inert = !accepted || !panels.hidden;
    panels.inert = !accepted;
    root.classList.toggle("turned", turned);
    for (const button of buttons) {
      const label = full ? "ออกจากเต็มจอ" : "เต็มจอ";
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(full));
      button.title = label;
      if (button.id === "pauseWide") button.textContent = label;
    }
    onResize();
  }
  doc.getElementById("enter").onclick = () => {
    // Recheck at click time: a physical rotation may have already solved it.
    sync();
    if (!portrait) return;
    accepted = true;
    unlock();
    sync();
    void enterLandscape(win.screen.orientation);
  };
  async function toggle() {
    if (busy) return;
    busy = true;
    status.hidden = true;
    try {
      await toggleFullscreen(root);
    } catch {
      status.textContent = "เบราว์เซอร์ไม่อนุญาตให้เปลี่ยนโหมดเต็มจอ";
      status.hidden = false;
      win.clearTimeout(statusTimer);
      statusTimer = win.setTimeout(() => { status.hidden = true; }, 3000);
    } finally {
      busy = false;
      sync();
    }
  }
  for (const button of buttons) button.onclick = toggle;
  for (const name of ["resize", "orientationchange", "pageshow", "focus"]) win.addEventListener(name, sync);
  for (const name of ["fullscreenchange", "webkitfullscreenchange", "visibilitychange", "focusin", "focusout"]) doc.addEventListener(name, sync);
  for (const name of ["resize", "scroll"]) win.visualViewport?.addEventListener(name, sync);
  win.screen.orientation?.addEventListener?.("change", sync);
  sync();
  // The game calls this before rendering too, so delayed/missed iOS events
  // cannot leave the old fullscreen dimensions stuck on screen.
  return sync;
}
