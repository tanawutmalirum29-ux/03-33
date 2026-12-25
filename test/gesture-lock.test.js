import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/);
const style = html.match(/<style>([\s\S]*?)<\/style>/);
const external = html.indexOf('<link rel="stylesheet"');
const game = html.indexOf('<script defer src="game.js">');

test("viewport and inline protections are present before external CSS and deferred game code", () => {
  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/);
  for (const setting of ["initial-scale=1", "minimum-scale=1", "maximum-scale=1", "user-scalable=no", "viewport-fit=cover"]) {
    assert(viewport[1].split(", ").includes(setting));
  }
  assert(viewport.index < style.index && style.index < script.index && script.index < external && external < game);
  assert.match(style[1], /-webkit-touch-callout: none/);
  assert.match(style[1], /-webkit-user-select: none/);
  assert.match(style[1], /touch-action: none/);
  assert.match(style[1], /overscroll-behavior: none/);
  assert.match(style[1], /#code[^{}]*\{[^}]*font-size: 16px/);
  assert.match(css, /#number\s*\{[^}]*user-select: none/);
});

function earlyListeners() {
  const listeners = new Map();
  runInNewContext(script[1], {
    document: { addEventListener(name, fn, options) { listeners.set(name, { fn, options }); } },
  });
  return (name, props = {}, edit = false) => {
    const { fn, options } = listeners.get(name);
    assert.equal(options.capture, true);
    assert.equal(options.passive, false);
    const event = {
      cancelable: true,
      target: { closest(selector) { return edit && (selector.includes("#code") || selector.includes("#popupCard")) ? {} : null; } },
      ...props,
      preventDefault() { this.defaultPrevented = true; },
    };
    fn(event);
    return Boolean(event.defaultPrevented);
  };
}

test("early guard blocks browser gestures but does not consume ordinary gameplay input", () => {
  const dispatch = earlyListeners();
  for (const event of ["gesturestart", "gesturechange", "gestureend", "dblclick", "contextmenu", "selectstart", "dragstart"]) {
    assert(dispatch(event), event);
  }
  assert(dispatch("touchmove", { touches: [{}, {}] }));
  assert(dispatch("touchmove", { touches: [{}] }));
  assert(!dispatch("touchmove", { touches: [{}] }, true));
  assert(dispatch("wheel", { ctrlKey: true }));
  assert(dispatch("wheel", { metaKey: true }));
  assert(!dispatch("wheel"));
  for (const key of ["+", "-", "=", "0", "Add", "Subtract"]) assert(dispatch("keydown", { key, ctrlKey: true }));
  assert(!dispatch("keydown", { key: "w" }));
  assert(!dispatch("keydown", { key: "v", metaKey: true }, true));
  assert(!dispatch("gesturestart", { cancelable: false }));
});

test("the room-code input still supports editing, selection and pasting", () => {
  const dispatch = earlyListeners();
  for (const event of ["contextmenu", "selectstart", "dragstart", "dblclick"]) assert(!dispatch(event, {}, true));
  // Even on the input, a two-finger gesture should not zoom the game.
  assert(dispatch("touchmove", { touches: [{}, {}] }, true));
});

test("late native selection is cleared except while entering a room code", () => {
  const listeners = new Map();
  let clears = 0;
  const selection = { isCollapsed: false, removeAllRanges() { clears++; } };
  const document = {
    activeElement: { id: "home" },
    getSelection() { return selection; },
    addEventListener(name, fn) { listeners.set(name, fn); },
  };
  runInNewContext(script[1], { document });
  listeners.get("selectionchange")();
  assert.equal(clears, 1);
  for(const id of ["code","playerName","roomName"]){
    document.activeElement={id};listeners.get("selectionchange")();assert.equal(clears,1);
  }
});

test("menus, choices, form errors and confirmation use the game panels", () => {
  assert.doesNotMatch(html, /<(select|dialog|option)\b/);
  assert.match(html, /id="choiceList" role="listbox"/);
  assert.match(html, /id="join" novalidate/);
  for (const file of ["main","panels","lobby-ui"]) {
    const code = readFileSync(new URL("../src/"+file+".js",import.meta.url),"utf8");
    assert.doesNotMatch(code,/\b(alert|confirm|prompt|reportValidity|showModal)\s*\(/);
  }
});
