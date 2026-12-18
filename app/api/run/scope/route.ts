// POST { sample }: step 1 of a check (lib/run/handler.ts). 300 s is the most Vercel's Hobby plan allows a function.
import { startCheck } from "../../../../lib/run/handler.ts";
import { liveFrom } from "../../../../lib/run/live.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const live = liveFrom(process.env);
  if (!live) return Response.json({ ok: false, code: "off" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  let sample: unknown;
  try {
    sample = ((await request.json()) as { sample?: unknown }).sample;
  } catch {
    return Response.json({ ok: false, code: "sample" }, { status: 400 });
  }
  const { status, body } = await startCheck({ sampleId: sample, headers: request.headers, live, now: Date.now() });
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
