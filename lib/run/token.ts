// The run token (Dec 18, /run): step 1 of a check (the scopes) hands it back, step 2 (the findings) needs it, so one
// visitor slot and one spend reservation cover one whole check. HMAC-SHA256 over the payload, with the same secret the
// visitor's address is hashed with; it expires after an hour.
import { createHmac, timingSafeEqual } from "node:crypto";

export interface RunClaim {
  run: string;
  sample: string;
  visitor: string;
  member: string;
  month: string;
  reserved: number;
  /** What step 1 cost, so step 2 settles the whole check. */
  scopeUsd: number;
  exp: number;
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function signRun(claim: RunClaim, secret: string): string {
  const body = b64(JSON.stringify(claim));
  return `${body}.${sign(body, secret)}`;
}

/** The claim if the token is ours and unexpired, else null. */
export function verifyRun(token: string, secret: string, now: number): RunClaim | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(sign(body, secret));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const claim = JSON.parse(Buffer.from(body, "base64url").toString()) as RunClaim;
    return claim.exp > now ? claim : null;
  } catch {
    return null;
  }
}
