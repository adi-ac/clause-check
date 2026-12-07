# ClauseCheck

ClauseCheck is the first pass before counsel. A non-lawyer uploads a SaaS vendor contract set, ClauseCheck checks it against the playbook rule by rule, and every rule ends flagged, passed or not found, with the contract's exact words. Each flag comes with a suggested decision (Send to counsel, I'll handle it, or Dismiss with a reason) that the reviewer can override, and the result is a handoff to counsel that records who decided what.

This is a portfolio project for B2B SaaS product design roles.

## Status

`BRIEF.md` is written. Northwind passes: three runs in a row agreed with each other and with `data/northwind-expected.json` on every state, route and passed-dependency label, and the runs after each Dec 6 change still have no decisive difference (saved run: `runs/northwind-msa.results.json`). The three public agreements are in `data/public/`, with answer keys approved Dec 6 and three calls revised by Adi the same day (Polytomic r6 flagged, Polytomic r8 passed depending on the Order Form, 1Password r10 flagged depending on the Service Level Agreement). Fixed on Dec 6: missing-document detection finds named documents and their abbreviations (DPA, SLA, Cover Page, `… Policy`) and skips a schedule whose clauses are in the upload; a subject named twice no longer fails the scope; r1 and r2 have their own subjects; and the scope prompt says a document the contract limits to what it doesn't settle itself, or names only to rank above or vary it, doesn't cover a subject a clause in the upload already settles. Three runs of each after the last change (`runs/public/<name>.run{1,2,3}.results.json`; the first runs before any fix are `*.before-fixes.results.json`): every rule's state and route is stable on all three; Polytomic and Schematic have no decisive difference; 1Password has two, r1 and r8, where the model says not found and the key flags the clause that hands the matter to the Order Form (S1-1.1, §8.1). The route agrees (counsel). Round 3 (Dec 6, merged to main in PR #3): the findings prompt says a clause that explicitly leaves the very thing a rule limits to a missing document addresses the rule (flagged, quoting it); a clause that leaves a different thing, even a related one, doesn't; a clause meets a rule in its own words only when it states what the rule requires (the level, deadline, period or amount), and then stays passed when it leaves only other details to a missing document, while a clause that leaves what the rule requires to that document is flagged; a rule no clause mentions stays not found. In code, a quote cited to a sub-paragraph (§12.3.3) is checked word for word in its nearest parent clause (§12.3) and cited there. Adi flagged 1Password r2 in the key (S1-1.1). Last runs, after all of these: 1Password three times (`runs/public/1password-saas-manager-msa.run{1,2,3}.results.json`), Polytomic, Schematic and Northwind once each (`runs/public/<name>.round3.results.json`, `runs/northwind-msa.results.json`). Every run has no decisive difference from its key, and every 1Password rule's state and route is the same in all three runs. The saved Northwind sample (`runs/northwind-msa.results.json`) is now that last run. Review screen (Dec 6–7, branch `review-screen`): a Next.js app at the repo root reads saved runs only (`lib/samples.ts`: the Northwind sample run plus the public agreements' run 1). Adi picked Margin + Queue on Dec 7, for how it works: Margin from 768 wide up (the contract is the page, each rule a note beside the clause it cites) and Queue below (one rule at a time, decisions stuck to the card bottom, the contract as a bottom sheet). Both views run on one review, so the selected rule, decisions, Explain and a half-made dismissal carry over across 768. It's at `/review?run=…` (`app/review/`), reached from the home page; the prototype route is deleted. The decision, the twelve directions tried on Dec 6 (ten set aside, Margin and Queue combined) with the commits holding their code, and what the pick costs are in `docs/decisions/2026-12-07-review-screen-margin-queue.md`. Still unstyled. Visual system (Dec 7, branch `visual-type`, PR to main after PR #4): type is decided. The review screen's text goes through named type roles in `app/globals.css`, and their defaults are Timeless, picked by Adi on Dec 7: the contract entirely in Timeless Serif (body Text 400 at 15px/1.6, clause headings Text 600, § numbers Text 500 with the cited one at 600, title Display 500 at 34px), and everything ClauseCheck says in Timeless Sans (14px, Regular 420). The home page uses Timeless Sans too; Allo is gone. The values, the four rounds tried at `/proto/type` (deleted; code in 4f79134, 2663572, 88af164, cb5d557) and the costs are in `docs/decisions/2026-12-07-type-timeless.md`. Open cost, first item for the layout step: about 85 characters a line in Margin's contract column at 1280 (above 75); narrow the column (about `57ch` in Timeless Serif), don't enlarge the type. Color (Dec 7, branch `visual-color`, from `visual-type`): every color on the review screen is now a named role (`--color-*` in `app/globals.css`, defaults are the old look, so `/review` is unchanged apart from Margin's open-note label now taking its state color as Queue's does). Three directions are on the real screen at `/proto/color` behind the picker, next to Now: Paper (warm paper and ink, one yellow highlighter, suggestion outlined and decision filled), Instrument (cool gray tool around a white document, one blue accent for what the machine offers, decisions black) and Verdict (four status hues travel with each rule, highlight included; everything else black on white). A Tune panel sets neutral tint, accent, highlight and status hues with a live APCA/WCAG readout; `node scripts/color-report.ts` prints every pair. Not picked yet. Layout is next. Timeless is under the Timeless Free Font License 1.2: check timeless.co/type/license before the deployed app uses it. Then the handoff (Dec 22).

## Pipeline

- `lib/analyzers/analyzer.ts` is the one seam for a model, in two steps: once per missing document, which playbook subjects it could cover (quoted); then one finding per rule. `lib/analyzers/claude.ts` is the only implementation. Code matches subjects to rules.
- `lib/pipeline/run.ts` does everything after the model in plain code: coverage (every rule gets a state and a check of every missing document, or the run fails), the quote check, confidence bands, routing.
- Routing uses only structured facts (state, missing-document checks, failed quotes, standard fix, conflicts). The confidence percentage is shown, never routed on.
- `npm run analyze` writes `runs/northwind-msa.results.json`; `npm run compare -- <run.json …>` lists every difference from the answer key and, given several runs, whether each rule's state and route is stable (`-- --prose` to read the wording side by side); `npm test` covers the quote check, missing documents and routing.
- `npm run dev` serves the app; `npm run build` builds it for Vercel. `next build` skips type checking: `npm run typecheck` (TypeScript 7) covers `app/` and `lib/`.
- `app/review/` is the review screen: `review-screen.tsx` holds the review (`useReview`) and shows `margin.tsx` from 768 wide up or `queue.tsx` below; `shared.tsx` has the pieces both arrange.
- Type goes through the roles in `app/globals.css` (`type-ui`, `type-clause`, `type-ref`, `type-title`, `type-heading`, `type-eyebrow`, `type-small`, `type-tag`, `type-kbd`, `type-button`…): set a role in markup, change its values in the variables, never a one-off size. Timeless Serif and Sans are variable fonts in `app/fonts/`, loaded in `app/layout.tsx`; their cut is the STYL axis, so anything that sets `font-variation-settings` names STYL (100 for Sans and Serif Text, 0 for Serif Display).
- Color goes through the roles in `app/globals.css` (`page`, `surface`, `sunken`, `doc-bg`, `ink`…`faint` for the tool, `doc-ink`/`doc-text`/`doc-faint` for the contract, `mark-*`, `suggest-*`, `decided-*`, a mark and an ink per rule state, `verified`, `error`…): set a role in markup, never a literal color. Status hues are for rule states only; the error red (a quote that fails the check) is never a status hue. `stateKind()` and the `STATE_INK`/`NOTE_EDGE` maps in `shared.tsx` give a rule's state its role.
- `docs/decisions/` records product and design decisions: what was picked, what was set aside (with commits), and what it costs.
- In cloud sessions, Node's fetch needs `NODE_USE_ENV_PROXY=1` to reach the API through the proxy.

## Product

- Read `BRIEF.md` before any product, scope or design decision. Don't edit it unless Adi asks.
- The model never writes legal wording. Suggested wording comes from each rule's `standardFix` in the playbook, and Explain says only what the contract or the playbook supports.
- Out of scope unless `BRIEF.md` says otherwise: editing the contract, comparing several contracts, chat, dashboards, legal advice.

## Data

- `data/playbook.json`: the 10 playbook rules (Required or Preferred), each with a `standardFix` and `subjects`. Rules share a subject only when one missing document should move them together (r5 and r7 share Customer Data); r1 and r2 were split on Dec 6.
- `data/northwind-msa.json`: the sample contract, 15 clauses.
- `data/northwind-expected.json`: the prototype's results for the sample (7 flags, 3 passed rules). Use it to check the real analysis, never as the app's output.
- `data/public/`: three published agreements (Polytomic, Schematic, 1Password SaaS Manager), each as source text, clauses and an answer key (approved by Adi Dec 6). `npm run check-key -- --key … --contract …` verifies a key's quotes.

## Grounding

- Every quoted clause must appear in the contract word for word. Check it in code before showing it. A quote that fails the check is marked unverified, never shown as matching.
- A rule with no matching clause is a "Not found" flag with `clause: null`, not a missing flag.
- Every confidence level comes with its basis: what it rests on, and what was missing (for example, an exhibit that wasn't uploaded).

## Claude API key

- In cloud sessions the key is in the `CLAUSECHECK_ANTHROPIC_KEY` environment variable (the ClauseCheck environment). Claude Code ignores `ANTHROPIC_API_KEY` there. The deployed app will use its own key in Vercel.
- Pass the key to the SDK explicitly and pin `baseURL` to `https://api.anthropic.com`, so an ambient `ANTHROPIC_BASE_URL` can't send it elsewhere. Never log the key; only the variable's name appears in messages.

## References

- `references/prototype.dc.html` is the clickable prototype (a Claude design canvas file, not runnable on its own). It sets the scope and the dense review direction: three panes, J/K/A/D/E shortcuts, Allo. Treat it as a reference, not code to copy.

## Git

- Commit as Adi so commits count on his GitHub profile. Before the first commit in a session, run `git config user.name "Adi Chakravarty"` and `git config user.email "36022551+adi-ac@users.noreply.github.com"`.
- Keep the `Co-Authored-By: Claude …` trailer on every commit, so Claude's part is credited.
- Licensed fonts and private reference files stay out of the repo.
