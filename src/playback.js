import { director, sequence, postscriptSequence } from "./cinema.js";
import { captionQueue } from "./narration.js";
import { ambience, silenceEffects, sound } from "./audio.js";

const $ = id => document.getElementById(id);
export const captions = captionQueue();
let advance, current, previous, waiting, previousMode;
function display(line) {
  if (line === previous && previousMode === !!advance) return;
  previousMode=!!advance;
  previous = line;
  $("subtitle").hidden = !line || !advance;
  const live=$("missionCaption");
  live.hidden=!line||!!advance;
  live.textContent=line&&!advance?(line.speaker?line.speaker+": ":"")+line.text:"";
  $("subtitle").classList.toggle("dialogue", !!line?.speaker);
  $("hud").classList.toggle("reading", !!line && !advance);
  $("speaker").textContent = line?.speaker || "";
  $("line").textContent = line?.text || "";
}
export function readLines(dt, paused) {
  display(paused ? null : captions.advance(dt));
}
export function stopFilm() {
  advance = current = null;
  waiting = false;
  $("cinema").hidden = true;
  captions.clear();
  display(null);
  silenceEffects();
  ambience(performance.now(), false, false, 0);
}
export function startFilm(game, team, phase="") {
  stopFilm();
  advance = director(phase==="postscript"?postscriptSequence(game):sequence(game),sound);
  $("cinema").hidden = false;
  $("hud").hidden = $("waitingForHost").hidden = true;
  $("injury").style.opacity = 0;
  $("shutter").style.opacity = 1;
  $("skip").hidden = $("skip").disabled = false;
  $("skip").querySelector("span").textContent = team ? "ข้าม 0/…" : "ข้าม";
  $("skip").setAttribute("aria-label", team ? "ข้ามคัตซีน" : "ข้าม");
  $("waitingForHost").textContent = "รอคัตซีนของโฮสต์จบ";
}
export const playing = () => !!advance;
export const shot = () => current;
export function playFilm(now, dt, waitForHost) {
  if (waiting) return;
  const frame = advance(dt);
  if (!frame) {
    if (!waitForHost) return true;
    waiting = true;
    $("waitingForHost").hidden = false;
    $("shutter").style.opacity = 1;
    display(null);
    return;
  }
  current = frame;
  display(frame.line);
  $("shutter").style.opacity = frame.fade;
  ambience(now,frame.walking,false,frame.danger || 0);
}
