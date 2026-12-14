// The carousel's release (motion.ts): its velocity and where it goes.
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { decideSnap, easing, releaseVelocity } from "./motion.ts";

const STEP = 383; // a 369px card and the 14px gap, at 393 wide
const decide = (dx: number, v: number, furthest = Math.abs(dx)) => decideSnap({ from: 0, dx, v, step: STEP, furthest, distance: 0.3, velocity: 0.5 });
const moves = (xs: number[], dt = 16, t0 = 0) => xs.map((x, i) => ({ t: t0 + i * dt, x }));

test("a fast flick ending with a still touchmove keeps its speed", () => {
  // 80px in 5 moves of 16ms, then iOS's last touchmove at the same spot.
  const s = [...moves([300, 284, 268, 252, 236, 220]), { t: 96, x: 220 }];
  const r = releaseVelocity(s, 100);
  assert.ok(Math.abs(r.v + 1) < 0.01, `v ${r.v}`);
  assert.match(r.how, /1 still move skipped/);
  assert.equal(decide(-80, r.v).n, 1);
});

test("a finger that sat still before lifting has no speed", () => {
  const s = moves([300, 280, 260, 240]);
  assert.equal(releaseVelocity(s, 48 + 120).v, 0);
});

test("a slow 200px drag goes on by the projection", () => {
  const s = moves(Array.from({ length: 41 }, (_, i) => 300 - i * 5)); // 0.31px/ms
  const v = releaseVelocity(s, 640 + 10).v;
  const d = decide(-200, v);
  assert.equal(d.n, 1);
  assert.match(d.why, /past half/);
});

test("a 120px drag released while moving goes on", () => {
  assert.equal(decide(-120, -0.3).n, 1);
});

test("a hesitant short drag springs back", () => {
  assert.equal(decide(-60, 0).n, 0);
  assert.equal(decide(-60, -0.1).n, 0);
});

test("a drag that came back springs back", () => {
  assert.equal(decide(-130, 0.2, 160).n, 0);
});

test("a decisive short flick to the previous note goes back", () => {
  assert.equal(decide(70, 1.2).n, -1);
});

test("never more than one card from where it started", () => {
  assert.equal(decide(-300, -5).n, 1);
});

test("a swipe that catches a snap moves one card on from the snap's target", () => {
  // Caught early, 40% of the way to the next card: the snap's target is the start, and the swipe goes one further.
  const d = decideSnap({ from: 1, dx: -120, v: -2, step: STEP, furthest: 120, distance: 0.3, velocity: 0.5 });
  assert.equal(d.n, 2);
});

test("the unfold's curve: ends fixed, fast start, solved to the curve", () => {
  const f = easing("cubic-bezier(0.25, 1, 0.5, 1)");
  assert.equal(f(0), 0);
  assert.equal(f(1), 1);
  assert.ok(f(0.1) > 0.3, "eases out: a third of the way by a tenth of the time");
  // Against the curve sampled finely by its parameter.
  const g = easing("cubic-bezier(0.645, 0.045, 0.355, 1)");
  const bez = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  for (const x of [0.1, 0.5, 0.8]) {
    let best = 0;
    for (let t = 0; t <= 1; t += 1e-5) if (Math.abs(bez(0.645, 0.355, t) - x) < Math.abs(bez(0.645, 0.355, best) - x)) best = t;
    assert.ok(Math.abs(g(x) - bez(0.045, 1, best)) < 1e-4, `at ${x}`);
  }
  assert.equal(easing("linear")(0.3), 0.3);
});
