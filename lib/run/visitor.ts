// Who a visitor is, for the daily limit (after ChartReader's src/lib/read/live/visitor.ts): their IP address, hashed with
// a secret, so the store never holds an address. An IPv6 address counts by its /64 network. Weak by design: an office
// shares one allowance, and a VPN gets a new one; the monthly cap is what bounds the cost.
import { createHmac } from "node:crypto";

/** The address Vercel saw the request come from: x-real-ip, or the first x-forwarded-for entry. */
export function clientIp(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || null;
}

/** An IPv6 address cut to its /64 network; IPv4 (and IPv4-mapped IPv6) as is. */
export function addressKey(ip: string): string {
  const v4 = ip.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) return v4[1];
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** The visitor's id: HMAC-SHA256 of their address key, hex. */
export function visitorId(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(addressKey(ip)).digest("hex");
}
