// The host is the only authority on film skips. The identity includes both
// the round and film phase so a delayed vote can't skip a later cinematic.
export const filmId = (round, result) => round + ":" + (result === "postscript" ? "postscript" : result ? "ending" : "intro");

export function createFilmVotes(id, members) {
  const eligible = new Set(members);
  const voted = new Set();
  return {
    id,
    cast(slot, forFilm) {
      if (forFilm !== id || !eligible.has(slot) || voted.has(slot)) return false;
      voted.add(slot);
      return true;
    },
    members(slots) {
      const next = new Set(slots);
      let changed = next.size !== eligible.size;
      for (const slot of eligible) if (!next.has(slot)) changed = true;
      if (!changed) return false;
      eligible.clear();
      for (const slot of next) eligible.add(slot);
      for (const slot of voted) if (!eligible.has(slot)) voted.delete(slot);
      return true;
    },
    snapshot() {
      return { id, voted: [...voted].sort((a, b) => a - b), total: eligible.size };
    },
    unanimous() {
      return eligible.size > 0 && voted.size === eligible.size;
    }
  };
}
