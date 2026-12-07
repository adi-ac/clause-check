// Prototype only: every text and non-text pair of each color direction at /proto/color, with APCA Lc and
// the WCAG 2 ratio against its target. `node scripts/color-report.ts` (add --fails for the failures only,
// --md for a Markdown table). Delete with app/proto/color once a direction is picked.
import { DIRECTIONS, NOW, TARGET, buildPalette, checkPalette, errorClash } from "../app/proto/color/palettes.ts";

const failsOnly = process.argv.includes("--fails");
const md = process.argv.includes("--md");

for (const d of [NOW, ...DIRECTIONS]) {
  const rows = checkPalette(buildPalette(d, d.params));
  const fails = rows.filter((r) => !r.pass);
  console.log(md ? `\n### ${d.label}: ${rows.length - fails.length} of ${rows.length} pairs pass\n` : `\n== ${d.label}: ${rows.length - fails.length}/${rows.length} pass`);
  if (md) console.log("| Pair | Text | Ground | APCA Lc (target) | WCAG (target) |\n|---|---|---|---|---|");
  for (const r of failsOnly ? fails : rows) {
    const t = TARGET[r.kind];
    const lc = `${Math.abs(r.lc).toFixed(1)}${r.apcaPass ? "" : " ✗"} (${t.lc})`;
    const ratio = `${r.ratio.toFixed(2)}:1${r.wcagPass ? "" : " ✗"} (${t.ratio})`;
    if (md) console.log(`| ${r.what} | ${r.fg} | ${r.bg} | ${lc} | ${ratio} |`);
    else console.log(`${r.pass ? "  " : "✗ "}${r.what.padEnd(46)} ${r.fg} on ${r.bg}  Lc ${lc.padEnd(12)} ${ratio}`);
  }
  for (const c of errorClash(d.params)) console.log(`✗ error red is ${c.gap}° from the ${c.status} hue`);
}
