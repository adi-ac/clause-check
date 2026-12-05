# ClauseCheck

ClauseCheck reviews a contract against a playbook. You upload a SaaS vendor contract, it checks every clause against your rules, and it flags the ones that break them. Each flag shows the rule, the reason, the exact clause quoted, and a confidence level with what it's based on. You accept a flag, dismiss it with a reason, or ask it to explain more.

This is a portfolio project for B2B SaaS product design roles.

## Status

No app code yet. The next step is product thinking: work through the product questions, then Adi writes `BRIEF.md` himself. Ask him questions; never fill in `BRIEF.md` for him.

## Product

- Read `BRIEF.md` before any product, scope or design decision.
- Out of scope unless `BRIEF.md` says otherwise: editing the contract, comparing several contracts, chat, dashboards, legal advice.

## Data

- `data/playbook.json`: the 10 playbook rules (Required or Preferred).
- `data/northwind-msa.json`: the sample contract, 15 clauses.
- `data/northwind-expected.json`: the prototype's results for the sample (7 flags, 3 passed rules). Use it to check the real analysis, never as the app's output.

## Grounding

- Every quoted clause must appear in the contract word for word. Check it in code before showing it. A quote that fails the check is marked unverified, never shown as matching.
- A rule with no matching clause is a "Not found" flag with `clause: null`, not a missing flag.
- Every confidence level comes with its basis: what it rests on, and what was missing (for example, an exhibit that wasn't uploaded).

## References

- `references/prototype.dc.html` is the clickable prototype (a Claude design canvas file, not runnable on its own). It sets the scope and the dense review direction: three panes, J/K/A/D/E shortcuts, Allo. Treat it as a reference, not code to copy.

## Git

- Commit as Adi so commits count on his GitHub profile. Before the first commit in a session, run `git config user.name "Adi Chakravarty"` and `git config user.email "36022551+adi-ac@users.noreply.github.com"`.
- Keep the `Co-Authored-By: Claude …` trailer on every commit, so Claude's part is credited.
- Licensed fonts and private reference files stay out of the repo.
