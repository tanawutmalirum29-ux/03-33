// Shared by the live room and terminal scoreboard browser checks.
import assert from "node:assert/strict";

export async function checkResultCards(page) {
  const badges = page.locator(".roundPerkHead");
  assert(await badges.evaluateAll(nodes => nodes.every(b =>
    b.querySelector("svg use") && !b.textContent.trim() && b.hasAttribute("aria-label")
  )), "perks should have an icon and an accessible label only");
  assert.doesNotMatch(await page.locator("#finish").innerText(),
    /ทางออก:|ทางหนี|หนีออกทาง|เฮลิคอปเตอร์|โดนตี|หัวใจ|ถูกจับ|จับคนได้|จับ \d+ ครั้ง/);
  await checkTeamLayout(page, "#roundSummary");
}

export async function checkTeamLayout(page, selector) {
  const state = await page.locator(selector).evaluate(root => {
    const [left, right] = root.querySelectorAll(".teamList");
    const box = document.getElementById("box");
    const fixed = () => [...root.querySelectorAll(".teamHead"),
      box.querySelector(root.id === "roster" ? ".roomFooter" : ".resultActions")
    ].map(el => el.getBoundingClientRect().toJSON());
    const before = fixed();
    left.scrollTop = left.scrollHeight;
    const held = left.scrollTop;
    const separate = right.scrollTop === 0;
    right.scrollTop = right.scrollHeight;
    const result = {
      separate: separate && held === left.scrollTop,
      fixed: JSON.stringify(before) === JSON.stringify(fixed()),
      fits: box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1,
      columns: left.offsetLeft < right.offsetLeft,
      offsets: [left.scrollTop, right.scrollTop],
      cards: [left, right].map(list => list.children.length),
    };
    left.scrollTop = right.scrollTop = 0;
    return result;
  });
  assert(state.separate && state.fixed && state.fits && state.columns, JSON.stringify(state));
  const {width, height} = page.viewportSize();
  if (width === 568 && height === 320 && state.cards[1] === 2) {
    assert(state.offsets[0] > 0, JSON.stringify(state));
    if (selector === "#roster") assert(state.offsets[1] > 0, JSON.stringify(state));
    else assert.equal(state.offsets[1], 0, "both hunter results should be visible");
  }
  if (width >= 1024 && height >= 720)
    assert.deepEqual(state.offsets, [0, 0], "desktop should fit the full roster");
}
