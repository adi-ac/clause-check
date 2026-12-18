// GET: whether checks run from the app are on (Dec 18, /run). Off, it names what's missing (variable names, never a value).
import { statusFrom } from "../../../lib/run/live.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(statusFrom(process.env), { headers: { "Cache-Control": "no-store" } });
}
