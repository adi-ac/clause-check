// The color roles in app/globals.css, in the light and the dark theme, against every pair the review screen paints with them: APCA Lc and the
// WCAG 2 ratio, each against its target. `npm run color-report` (add -- --fails for the failures only,
// -- --md for a Markdown table). Exits 1 if a pair misses its target in either theme, a role is outside sRGB, a light role has no dark value, or
// the two dark blocks ([data-theme="dark"] and the prefers-color-scheme copy) differ.
// The error-red hue rule and the color-blindness check of the state dots are printed, not enforced.
import { readFileSync } from "node:fs";
import { TARGET, checkRoles, distinguish, errorHueClash, outOfGamut, parseThemes, reportDividers } from "../lib/color/roles.ts";

const failsOnly = process.argv.includes("--fails");
const md = process.argv.includes("--md");

const themes = parseThemes(readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"));
let failed = false;
if (themes.mismatch.length) {
  failed = true;
  console.log("✗ The dark blocks differ ([data-theme=\"dark\"] against prefers-color-scheme):");
  for (const m of themes.mismatch) console.log(`  ${m}`);
}
if (themes.missing.length) {
  failed = true;
  console.log(`✗ No dark value for: ${themes.missing.join(", ")}`);
}

for (const [name, roles] of [["Light", themes.light], ["Dark", themes.dark]] as const) {
const rows = checkRoles(roles, name === "Dark" ? "dark" : "light");
const fails = rows.filter((r) => !r.pass);

const chosen = rows.filter((r) => r.choice).length;
console.log(md ? `\n## ${name}\n\n### ${rows.length - fails.length} of ${rows.length} pairs pass\n` : `\n${name}: ${rows.length - fails.length}/${rows.length} pairs pass APCA and WCAG${chosen ? ` (${chosen} under target by Adi's choice)` : ""}`);
if (md) console.log("| Pair | Text | Ground | APCA Lc (target) | WCAG (target) |\n|---|---|---|---|---|");
for (const r of failsOnly ? fails : rows) {
  const t = TARGET[r.kind];
  const lc = `${Math.abs(r.lc).toFixed(1)}${r.apcaPass ? "" : r.choice ? " ≈" : " ✗"} (${t.lc})`;
  const ratio = `${r.ratio.toFixed(2)}:1${r.wcagPass ? "" : r.choice ? " ≈" : " ✗"} (${t.ratio})`;
  if (md) console.log(`| ${r.what} | ${r.fg} | ${r.bg} | ${lc} | ${ratio} |`);
  else console.log(`${r.pass ? (r.choice ? "≈ " : "  ") : "✗ "}${r.what.padEnd(42)} ${r.fg} on ${r.bg}  Lc ${lc.padEnd(12)} ${ratio}${r.choice ? (r.kind === "nontext" ? "  Adi's choice: under 3:1" : "  Adi's choice: under Lc 75, 4.5:1 kept") : ""}`);
}

const gamut = outOfGamut(roles);
for (const g of gamut) console.log(`✗ --color-${g} is outside sRGB (${name.toLowerCase()})`);

console.log(`\nOpen (reported, not enforced), ${name.toLowerCase()}:`);
for (const c of errorHueClash(roles)) console.log(`  error red is ${Math.round(c.gap)}° from the ${c.status} hue`);
for (const [a, b] of [["flag-icon", "pass-icon"], ["flag-icon", "notfound-icon"], ["pass-icon", "depends-icon"]]) {
  const d = distinguish(roles, a, b).map((x) => `${x.as} ΔE ${x.dE.toFixed(3)} (ΔL ${x.dL.toFixed(3)})`).join(" · ");
  console.log(`  ${a} vs ${b}: ${d}${{ "pass-icon": " (icons: flag against check_circle)", "notfound-icon": " (icons: flag against error)", "depends-icon": " (icons: check_circle against check_circle_unread, its dot in the Flagged red)" }[b] ?? ""}`);
}

console.log(`\nLines and grounds that only separate (reported, not held to 3:1), ${name.toLowerCase()}:`);
for (const d of reportDividers(roles)) console.log(`  ${d.what.padEnd(40)} Lc ${Math.abs(d.lc).toFixed(1).padStart(5)}  ${d.ratio.toFixed(2)}:1`);
if (fails.length || gamut.length) failed = true;
}

if (failed) process.exit(1);
