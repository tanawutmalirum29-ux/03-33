// One byte per cell. Keep the original west/south edge order when
// rebuilding the hospital adjacency lists and the original A* order in dorm.
import {inflateSync} from "fflate";

export function readGrid(encoded, size) {
  const bytes = inflateSync(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
  if (bytes.length !== size) throw new Error("Invalid navigation grid size");
  return bytes;
}
