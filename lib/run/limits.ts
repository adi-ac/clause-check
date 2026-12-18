// The checks' two limits (Adi, Dec 18; BRIEF.md, Uploads, Limits), after ChartReader's src/lib/read/live/limits.ts, held
// in the store so they hold across every server instance:
//
// - Per visitor: 3 checks in any 24 hours (rolling). A sorted set per visitor, one member per check scored by its time;
//   a check that ends in an error gives its slot back.
// - Monthly: $25 of API spend per calendar month (UTC), counted from each call's real token usage at list prices
//   (price.ts). A check reserves RESERVE_USD before it starts and is refused if that would pass the cap; when it ends
//   (or fails) the reservation is settled to what it cost. A check whose second step never comes keeps its reservation
//   counted, so the cap errs high, never low.
import type { Store } from "./store.ts";

export const DAILY_CHECKS = 3;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const MONTHLY_CAP_USD = 25;
/** What a check is held to before it runs: the two calls' input at Opus 5.5's $4 and up to about 60,000 output tokens
 *  at $20 (the 1Password agreement, the longest sample, is about 11,000 tokens of contract). Settled to the real cost. */
export const RESERVE_USD = 1.5;

const micro = (usd: number) => Math.round(usd * 1_000_000);
const KEY = {
  visitor: (id: string) => `cc:check:visitor:${id}`,
  month: (now: number) => `cc:check:spend:${new Date(now).toISOString().slice(0, 7)}`,
};

export type Slot = { ok: true; member: string } | { ok: false; retryAt: number };

/** Takes one of the visitor's checks for the last 24 hours, or says when the next one frees. */
export async function takeSlot(store: Store, visitor: string, now: number): Promise<Slot> {
  const key = KEY.visitor(visitor);
  const member = `${now}:${Math.random().toString(36).slice(2, 10)}`;
  const [, , count, , oldest] = await store.exec([
    ["ZREMRANGEBYSCORE", key, "-inf", now - DAY_MS],
    ["ZADD", key, now, member],
    ["ZCARD", key],
    ["PEXPIRE", key, DAY_MS],
    ["ZRANGE", key, 0, 0, "WITHSCORES"],
  ]);
  if (Number(count) <= DAILY_CHECKS) return { ok: true, member };
  await store.exec([["ZREM", key, member]]);
  const oldestAt = Number((oldest as string[])[1] ?? now);
  return { ok: false, retryAt: oldestAt + DAY_MS };
}

/** Gives a slot back: the check ended in an error, not a result. */
export async function returnSlot(store: Store, visitor: string, member: string): Promise<void> {
  await store.exec([["ZREM", KEY.visitor(visitor), member]]);
}

export type Reservation = { ok: true; month: string; reserved: number } | { ok: false };

/** Reserves RESERVE_USD of this month's spend, or refuses if that would pass the cap. */
export async function reserveSpend(store: Store, now: number, capUsd = MONTHLY_CAP_USD): Promise<Reservation> {
  const month = KEY.month(now);
  const reserved = micro(RESERVE_USD);
  const [total] = await store.exec([
    ["INCRBY", month, reserved],
    ["EXPIRE", month, 40 * 24 * 60 * 60],
  ]);
  if (Number(total) <= micro(capUsd)) return { ok: true, month, reserved };
  await store.exec([["DECRBY", month, reserved]]);
  return { ok: false };
}

/** Settles a reservation to what the check actually cost (more or less than reserved). */
export async function settleSpend(store: Store, r: { month: string; reserved: number }, actualUsd: number): Promise<void> {
  const delta = micro(actualUsd) - r.reserved;
  if (delta !== 0) await store.exec([["INCRBY", r.month, delta]]);
}

/** This month's spend so far, in dollars (reservations of checks still running included). */
export async function monthSpend(store: Store, now: number): Promise<number> {
  const [value] = await store.exec([["GET", KEY.month(now)]]);
  return Number(value ?? 0) / 1_000_000;
}
