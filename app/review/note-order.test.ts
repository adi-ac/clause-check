// The notes' order on the page and the note a decision moves on to (note-order.ts, Dec 20), on all six samples.
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { samples } from "../../lib/samples.ts";
import { isFlag, nextUndecided, noteOrder, orderResults } from "./note-order.ts";

/** Margin's notes column, top to bottom, as Playwright measured it before this change (the notes' translateY at 1440,
 *  1024 and 768, the same at each): noteOrder must list them the same way. */
const STACKED: Record<string, string> = {
  northwind: "r3 r1 r2 r8 r4 r10 r5 r7 r6 r9",
  polytomic: "r5 r7 r4 r8 r1 r2 r10 r3 r6 r9",
  schematic: "r4 r7 r10 r8 r1 r2 r5 r3 r6 r9",
  "1password": "r4 r7 r10 r8 r3 r5 r6 r9 r1 r2",
  greenhouse: "r10 r8 r4 r1 r2 r5 r3 r6 r7 r9",
  traceable: "r10 r8 r1 r4 r2 r5 r3 r9 r6 r7",
};

/** The notes that need a decision (flagged or not found), in the page's order. */
const NEEDS: Record<string, string> = {
  northwind: "r3 r1 r2 r4 r5 r7 r6",
  polytomic: "r5 r7 r4 r1 r10 r3 r6 r9",
  schematic: "r4 r7 r10 r8 r1 r2 r5 r6",
  "1password": "r4 r7 r10 r8 r5 r6 r9 r1 r2",
  greenhouse: "r10 r4 r5 r7",
  traceable: "r10 r1 r5 r9 r6 r7",
};

const order = (id: string) => {
  const s = samples.find((x) => x.id === id)!;
  return noteOrder(s.documents, orderResults(s.run.results));
};
const ids = (rs: { ruleId: string }[]) => rs.map((r) => r.ruleId).join(" ");

test("the notes' order is the order Margin stacks them", () => {
  assert.deepEqual(samples.map((s) => s.id).sort(), Object.keys(STACKED).sort());
  for (const id of Object.keys(STACKED)) assert.equal(ids(order(id)), STACKED[id], id);
});

test("the notes that need a decision, in the page's order", () => {
  for (const id of Object.keys(NEEDS)) assert.equal(ids(order(id).filter(isFlag)), NEEDS[id], id);
});

test("a decision opens the next undecided note below, else the first from the top", () => {
  for (const id of Object.keys(NEEDS)) {
    const page = order(id);
    const needs = NEEDS[id].split(" ");
    // One decision on its own: the next that needs one below it, the last wrapping to the first.
    needs.forEach((r, i) => assert.equal(nextUndecided(page, r, { [r]: true })?.ruleId, needs[(i + 1) % needs.length], `${id} ${r}`));
    // Down the page one by one: each opens the next, and the last opens nothing (the note stays open).
    const after: Record<string, boolean> = {};
    needs.forEach((r, i) => {
      after[r] = true;
      assert.equal(nextUndecided(page, r, after)?.ruleId, needs[i + 1], `${id} in turn ${r}`);
    });
    // The notes below all decided: a decision goes back to the first undecided from the top, skipping decided ones.
    if (needs.length >= 3) {
      const below = Object.fromEntries(needs.slice(2).map((r) => [r, true]));
      assert.equal(nextUndecided(page, needs[1], { ...below, [needs[1]]: true })?.ruleId, needs[0], `${id} wraps`);
    }
  }
});

test("Adi's recording: on Northwind, Send to counsel on the cap (r3) opens r1, not r4", () => {
  const page = order("northwind");
  assert.equal(nextUndecided(page, "r3", { r3: true })?.ruleId, "r1");
  // Queue keeps the rules' order: from r3 its next is r4.
  const s = samples.find((x) => x.id === "northwind")!;
  assert.equal(nextUndecided(orderResults(s.run.results), "r3", { r3: true })?.ruleId, "r4");
});

test("passed notes are never opened by a decision", () => {
  for (const id of Object.keys(NEEDS)) {
    const page = order(id);
    for (const r of page.filter(isFlag)) {
      const next = nextUndecided(page, r.ruleId, { [r.ruleId]: true });
      if (next) assert.ok(isFlag(next), `${id} ${r.ruleId} → ${next.ruleId}`);
    }
  }
});
