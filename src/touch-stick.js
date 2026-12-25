// Coordinates in the game's logical (landscape) canvas, even when the whole
// surface is rotated 90 degrees in a phone's portrait fallback.
import { logicalDelta } from "./landscape.js";

export function logicalPoint(x, y, rect, turned = false) {
  const dx = x - rect.left, dy = y - rect.top;
  return turned
    ? { x: dy, y: rect.width - dx, width: rect.height, height: rect.width }
    : { x: dx, y: dy, width: rect.width, height: rect.height };
}

export function movementSide(point) {
  return point.x >= 0 && point.x < point.width / 2 && point.y >= 0 && point.y <= point.height;
}

export function stickMotion(dx, dy, turned = false, radius = 31) {
  const [x, y] = logicalDelta(dx, dy, turned);
  const d = Math.hypot(x, y);
  // Preserve the original movement and sprint sensitivity. Scale the visible
  // thumb travel separately so it remains inside the pad on small screens.
  const k = Math.max(37, d);
  return { right: x / k, forward: -y / k, run: d > 49,
    thumbX: x / k * radius, thumbY: y / k * radius };
}
