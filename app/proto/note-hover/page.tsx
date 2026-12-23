// Prototype only (/proto/note-hover, Dec 23): how light a closed note's stroke is on hover, 744 wide and up, on the real
// review (note-hover.tsx). Unlisted and noindex. Never merged to main: delete app/proto/note-hover before the next merge
// of refine (its code stays in its commit).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { over, toSrgb } from "../../../lib/color/oklch.ts";
import { parseThemes, type Roles } from "../../../lib/color/roles.ts";
import { listTitle, playbook, runDate, samples } from "../../../lib/samples.ts";
import { NoteHover, type Ground } from "./note-hover.tsx";

export const metadata = { title: "Note hover · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

/** What the hover stroke is measured against, from app/globals.css at build time: the note's ground, and the stroke at
 *  rest as it's painted, card-edge over that ground. Today's hover stroke is line-2. */
const ground = (r: Roles): Ground => ({ today: r["line-2"], note: toSrgb(r.surface), rest: over(r["card-edge"], r.surface) });

export default function Page() {
  const { light, dark } = parseThemes(readFileSync(join(process.cwd(), "app/globals.css"), "utf8"));
  const list = samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly }));
  const all = Object.fromEntries(samples.map((s) => [s.id, { ...s, ranLabel: runDate(s.run.ranAt) }]));
  return <NoteHover all={all} samples={list} playbook={playbook} grounds={{ light: ground(light), dark: ground(dark) }} />;
}
