# ClauseCheck

ClauseCheck is the first pass before counsel. A non-lawyer uploads a SaaS vendor contract set, ClauseCheck checks it against the playbook rule by rule, and every rule ends flagged, passed or not found, with the contract's exact words. Each flag comes with a suggested decision (Send to counsel, I'll handle it, or Dismiss with a reason) that the reviewer can override, and the result is a handoff to counsel that records who decided what.

This is a portfolio project for B2B SaaS product design roles.

## Status

`BRIEF.md` is written. The pipeline passes on Northwind: three runs in a row agree with each other and with `data/northwind-expected.json` on every state, route and passed-dependency label (saved run: `runs/northwind-msa.results.json`). The three public agreements and their draft answer keys are in `data/public/` (see its README). Next: Adi checks the keys, then run the pipeline on them and fix the gaps they show (Dec 15). No UI until the pipeline passes on them.

## Pipeline

- `lib/analyzers/analyzer.ts` is the one seam for a model, in two steps: once per missing document, which playbook subjects it could cover (quoted); then one finding per rule. `lib/analyzers/claude.ts` is the only implementation. Code matches subjects to rules.
- `lib/pipeline/run.ts` does everything after the model in plain code: coverage (every rule gets a state and a check of every missing document, or the run fails), the quote check, confidence bands, routing.
- Routing uses only structured facts (state, missing-document checks, failed quotes, standard fix, conflicts). The confidence percentage is shown, never routed on.
- `npm run analyze` writes `runs/northwind-msa.results.json`; `npm run compare -- <run.json …>` lists every difference from the answer key and, given several runs, whether each rule's state and route is stable (`-- --prose` to read the wording side by side); `npm test` covers the quote check, missing documents and routing.
- In cloud sessions, Node's fetch needs `NODE_USE_ENV_PROXY=1` to reach the API through the proxy.

## Product

- Read `BRIEF.md` before any product, scope or design decision. Don't edit it unless Adi asks.
- The model never writes legal wording. Suggested wording comes from each rule's `standardFix` in the playbook, and Explain says only what the contract or the playbook supports.
- Out of scope unless `BRIEF.md` says otherwise: editing the contract, comparing several contracts, chat, dashboards, legal advice.

## Data

- `data/playbook.json`: the 10 playbook rules (Required or Preferred), each with a `standardFix` and `subjects`.
- `data/northwind-msa.json`: the sample contract, 15 clauses.
- `data/northwind-expected.json`: the prototype's results for the sample (7 flags, 3 passed rules). Use it to check the real analysis, never as the app's output.
- `data/public/`: three published agreements (Polytomic, Schematic, 1Password SaaS Manager), each as source text, clauses and a draft answer key. Don't treat a key as final until Adi has checked it. `npm run check-key -- --key … --contract …` verifies a key's quotes.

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
