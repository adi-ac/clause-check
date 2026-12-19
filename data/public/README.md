# Public agreements

Five published SaaS agreements, used to test the pipeline on contracts it wasn't built around. Each one has three files:

- `source/<name>.txt`: the agreement as published, captured on December 5, 2026. The SHA-256 in the contract file was checked against the live page.
- `<name>.json`: the same text split into clauses, in the shape of `data/northwind-msa.json`. Every paragraph is verbatim from the source file.
- `<name>-expected.json`: the answer key, in the shape of `data/northwind-expected.json`. Adi approved the calls on December 6, 2026.

| Agreement | Source | Last updated | Clauses |
|---|---|---|---|
| Polytomic Master Subscription Agreement | [polytomic.com/terms](https://www.polytomic.com/terms) | Nov 11, 2025 | 17 |
| Schematic Cloud Service Agreement (Common Paper style) | [schematichq.com/legal/terms](https://schematichq.com/legal/terms) | Oct 21, 2026 | 83 |
| 1Password SaaS Manager (Trelica) Master Subscription Agreement v2.0.0 | [1password.com/legal/saas-manager/master-subscription-agreement](https://1password.com/legal/saas-manager/master-subscription-agreement) | May 11, 2023 | 82 |
| Greenhouse Master Subscription Agreement | [greenhouse.com/master-subscription-agreement](https://www.greenhouse.com/master-subscription-agreement) | Feb 1, 2026 | 50 |
| Traceable (Harness) Master Subscription Agreement | [traceable.ai/legal/master-subscription-agreement](https://www.traceable.ai/legal/master-subscription-agreement) | Dec 1, 2024 | 56 |

Greenhouse and Traceable were added on December 19, 2026, captured that day, for the landing page's two placeholder cards on tablet. Their keys are drafts for Adi to approve. Greenhouse's lettered subsections with their own titles are clauses (3(a) and so on); its sections 2, 10 and 11, whose parts have no titles, are one clause each. Traceable's page numbers two sections 17.3; the second is "17.3 (2nd)". Traceable calls its ordering document an "Order", so its key's "Order Form" means that Order.

Only the agreement itself was captured. Every document it references (Order Forms, DPAs, SLAs, policies) counts as not uploaded, which is the point: these test how the pipeline handles missing documents.

## The keys

Each key entry lists `dependsOn`: the referenced documents that weren't uploaded and could change the answer. `compare` uses that list instead of reading document names out of the basis, because the names here (DPA, SLA, Data Processing Agreement) aren't ones it can parse.

`node scripts/check-key.ts --key <expected.json> --contract <contract.json>` checks a key: one entry per rule, every clause exists, every quote is in its clause word for word. It prints the route each entry implies.

| Rule | Polytomic | Schematic | 1Password SaaS Manager | Greenhouse (draft) | Traceable (draft) |
|---|---|---|---|---|---|
| r1 Renewal ≤ 12 months | Flagged, Order Form → counsel | Flagged, Order Form → counsel | Flagged, Order Form → counsel | Passed (1 year), depends on Order Form | Flagged, Order → counsel |
| r2 Notice ≤ 60 days | Passed (30 days) | Flagged, Order Form → counsel | Flagged, Order Form → counsel | Passed (30 days), depends on Order Form | Passed (45 days) |
| r3 Mutual cap | Flagged, vendor only → handle | Passed | Passed | Passed | Passed |
| r4 Increase ≤ 7% | Flagged, Order Form → counsel | Not found, Order Form → counsel | Not found, Order Form → counsel | Flagged (no cap), Order Form → counsel | Passed (same fees), depends on Order |
| r5 Deletion ≤ 30 days | Not found → counsel | Flagged (60 days, on request), DPA → counsel | Flagged (no deadline), DPA → counsel | Flagged (queued at 90 days), DPA → counsel | Flagged (30 days, on request), DPA → counsel |
| r6 No one-sided changes | Flagged (fee changes by notice) → handle | Flagged (SLA, Security Policy) → handle | Flagged (vendor may modify) → handle | Passed | Flagged (Support Terms) → handle |
| r7 Subprocessor notice | Not found → counsel | Not found, DPA → counsel | Not found, DPA → counsel | Flagged (left to the DPA), DPA → counsel | Flagged (left to the DPA), DPA → counsel |
| r8 Net 30 | Passed, depends on Order Form | Flagged, Order Form → counsel | Flagged, Order Form → counsel | Passed, depends on Order Form | Passed, depends on Order |
| r9 NY or DE law | Flagged (California) → handle | Passed | Flagged (England and Wales) → handle | Passed (New York) | Flagged (California) → handle |
| r10 Uptime SLA | Flagged (no SLA) → handle | Flagged, SLA → counsel | Flagged, SLA → counsel | Flagged, SLA → counsel | Flagged, Support Terms → counsel |

## Pipeline gaps these showed

Fixed on December 6, with a test for each:

- `findMissingDocuments` found only the Order Form on Schematic. It now also finds the DPA, SLA, Security Policy and Cover Page: named contract documents and their abbreviations, and capitalised `… Policy` names.
- On 1Password it missed the Service Level Agreement and reported Schedules 1 and 2 as missing. Clauses headed "Schedule 1: …" now count as that schedule being uploaded. It also finds the Acceptable Use, Backup and Privacy Policies.
- Subjects over-attached: an Order Form that sets the Polytomic term also tied r2, whose 30-day notice is in the MSA. r1 and r2 now have separate subjects.
- On 1Password, the scope step failed the run when the model named a subject twice. One passing quote per subject is now enough.

- The scope step tied a missing Cover Page or Order Form to subjects the agreement settles in its own clauses: the Schematic Cover Page to Liability, Amendments and Governing law through §14.17 ("not defined in the Standard Terms"), and the 1Password Order Form to Amendments through the version note. The scope prompt now says that a document the contract limits to what it doesn't settle itself, or names only to rank above or vary it, doesn't cover a subject a clause in the upload already settles. A test checks that the rule is there and that no prompt names a document or party from these contracts.

Still open after three runs on the revised keys: 1Password r1 and r8. The model says not found; the key flags the clause that leaves the matter to the Order Form (S1-1.1, §8.1). Both go to counsel either way.
