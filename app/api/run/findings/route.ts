// POST { token }: step 2 of a check (lib/run/handler.ts). 300 s is the most Vercel's Hobby plan allows a function.
import { finishCheck } from "../../../../lib/run/handler.ts";
import { liveFrom } from "../../../../lib/run/live.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const live = liveFrom(process.env);
  if (!live) return Response.json({ ok: false, code: "off" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  let token: unknown;
  try {
    token = ((await request.json()) as { token?: unknown }).token;
  } catch {
    return Response.json({ ok: false, code: "token" }, { status: 400 });
  }
  const { status, body } = await finishCheck({ token, live, now: Date.now() });
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
