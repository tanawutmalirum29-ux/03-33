import {scoreAwards, scoreBreakdown, scoreTotal} from "./score-system.js";

// Zero is a real result only with recorded facts. A missing or incompatible
// score must not enter a ranking or take an award from another player.
function entry(row, hunter, index) {
  const facts = row.performance;
  const recorded = facts && typeof facts === "object" && !Array.isArray(facts) &&
    Object.values(facts).every(n => Number.isFinite(n) && n >= 0);
  const total = recorded ? scoreTotal(facts, hunter) : null;
  const available = Number.isSafeInteger(total) && row.score === total;
  return {
    row, index, hunter, total: available ? total : null,
    breakdown: available ? scoreBreakdown(facts, hunter) : null,
    awards: [], mvp: false,
  };
}

export function roundRanking(outcome) {
  const survivors = outcome.survivors.map((p, i) => entry(p, false, i));
  const hunters = outcome.hunters.map((p, i) => entry(p, true, i));
  const eligible = team => team.filter(p => p.total !== null).map(p => p.row);
  // Award ties use the original terminal roster order, even when the two
  // players have different overall scores. Never sort the network payload.
  const awards = scoreAwards({survivors: eligible(survivors), hunters: eligible(hunters)});
  const lookup = new Map([...survivors, ...hunters].map(p => [p.row, p]));
  for (const {row, label} of awards) {
    const player = lookup.get(row);
    player.awards.push(label);
    if (label.startsWith("MVP ")) player.mvp = true;
  }
  const ranked = (a, b) => (b.total ?? -1) - (a.total ?? -1) || a.index - b.index;
  return {survivors: survivors.sort(ranked), hunters: hunters.sort(ranked), awards};
}
