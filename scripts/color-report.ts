// The color roles in app/globals.css against every pair the review screen paints with them: APCA Lc and the
// WCAG 2 ratio, each against its target. `npm run color-report` (add -- --fails for the failures only,
// -- --md for a Markdown table). Exits 1 if a pair misses its target or a role is outside sRGB.
// The error-red hue rule and the color-blindness check of the state dots are printed, not enforced.
import { readFileSync } from "node:fs";
import { TARGET, checkRoles, distinguish, errorHueClash, outOfGamut, parseRoles, reportDividers, reportGround } from "../lib/color/roles.ts";

const failsOnly = process.argv.includes("--fails");
const md = process.argv.includes("--md");

const roles = parseRoles(readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"));
const rows = checkRoles(roles);
const fails = rows.filter((r) => !r.pass);

console.log(md ? `### ${rows.length - fails.length} of ${rows.length} pairs pass\n` : `${rows.length - fails.length}/${rows.length} pairs pass APCA and WCAG`);
if (md) console.log("| Pair | Text | Ground | APCA Lc (target) | WCAG (target) |\n|---|---|---|---|---|");
for (const r of failsOnly ? fails : rows) {
  const t = TARGET[r.kind];
  const lc = `${Math.abs(r.lc).toFixed(1)}${r.apcaPass ? "" : " ✗"} (${t.lc})`;
  const ratio = `${r.ratio.toFixed(2)}:1${r.wcagPass ? "" : " ✗"} (${t.ratio})`;
  if (md) console.log(`| ${r.what} | ${r.fg} | ${r.bg} | ${lc} | ${ratio} |`);
  else console.log(`${r.pass ? "  " : "✗ "}${r.what.padEnd(42)} ${r.fg} on ${r.bg}  Lc ${lc.padEnd(12)} ${ratio}`);
}

const gamut = outOfGamut(roles);
for (const g of gamut) console.log(`✗ --color-${g} is outside sRGB`);

console.log("\nOpen (reported, not enforced):");
for (const c of errorHueClash(roles)) console.log(`  error red is ${Math.round(c.gap)}° from the ${c.status} hue`);
for (const [a, b] of [["flag", "pass"], ["flag", "notfound"], ["pass", "depends"], ["conf-low", "conf-med"], ["conf-med", "conf-high"], ["conf-low", "conf-high"], ["conf-low", "error"], ["conf-low", "flag"], ["conf-high", "pass"]]) {
  const d = distinguish(roles, a, b).map((x) => `${x.as} ΔE ${x.dE.toFixed(3)} (ΔL ${x.dL.toFixed(3)})`).join(" · ");
  console.log(`  ${a} vs ${b}: ${d}`);
}

console.log("\nEngraved dividers (/proto/page; decorative, reported, not held to 3:1):");
for (const d of reportDividers(roles)) {
  const light = d.fg.endsWith("light");
  const note = light ? (d.dL > 0 ? ` lighter by ΔL ${d.dL.toFixed(3)}` : ` ✗ not lighter than its ground (ΔL ${d.dL.toFixed(3)}): it won't show`) : "";
  console.log(`  ${d.what.padEnd(40)} Lc ${Math.abs(d.lc).toFixed(1).padStart(5)}  ${d.ratio.toFixed(2)}:1${note}`);
}
console.log("Text on the box's darker ground, if it's picked (would be enforced):");
for (const g of reportGround(roles)) console.log(`  ${g.pass ? " " : "✗"} ${g.what.padEnd(40)} Lc ${Math.abs(g.lc).toFixed(1).padStart(5)} (${TARGET[g.kind].lc})  ${g.ratio.toFixed(2)}:1 (${TARGET[g.kind].ratio})`);

if (fails.length || gamut.length) process.exit(1);
