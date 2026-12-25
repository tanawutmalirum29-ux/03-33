// In portrait, browsers without an orientation API get a clockwise-rotated
// game surface. Undo that rotation for relative mouse and touch movement.
export function logicalDelta(x, y, turned) {
  return turned ? [y, -x] : [x, y];
}

export async function enterLandscape(root, orientation) {
  try {
    const fullscreen = root.requestFullscreen || root.webkitRequestFullscreen;
    if (fullscreen && !root.ownerDocument.fullscreenElement) await fullscreen.call(root);
  } catch {
    // A browser may still allow the lock outside fullscreen.
  }
  try {
    await orientation?.lock?.("landscape");
  } catch {
    // The layout already follows the viewport and remains playable.
  }
}

export function setupLandscape(touch, onResize, unlock) {
  const entry = document.getElementById("entry");
  const portrait = matchMedia("(orientation: portrait)");
  let accepted = !(touch || portrait.matches);
  function sync() {
    entry.hidden = accepted;
    document.getElementById("home").inert = !accepted || !document.getElementById("panels").hidden;
    document.documentElement.classList.toggle("turned", accepted && portrait.matches);
    onResize();
  }
  function enter() {
    accepted = true;
    unlock();
    sync();
    enterLandscape(document.documentElement, screen.orientation).then(sync);
  }
  document.getElementById("enter").onclick = enter;
  document.getElementById("wide").onclick = enter;
  portrait.addEventListener("change", sync);
  sync();
}
