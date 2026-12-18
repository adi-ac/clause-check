# ClauseCheck brief

> Drafted by Claude on Dec 6, 2026 from the product-thinking session (Dec 5), for Adi to review and change. Agents: don't edit this file unless Adi asks.
>
> **Proposed Dec 15** from the handoff interview (product thinking), which Claude answered on Adi's behalf from this brief and his earlier decisions. The answers are signals, not findings: nobody was interviewed, and no lawyer has seen a handoff.

## Who it's for

> **Status: hypothesis, unvalidated.** No user has been interviewed. The case study says so plainly.

Dana, the procurement and vendor manager at a 350-person B2B SaaS company with no in-house lawyer. She handles about 50 SaaS contracts a year. The playbook is a Word doc written by outside counsel, who bills by the hour and takes about a week, so she can only send them what really needs a lawyer.

**The moment:** a year ago she signed an analytics contract under deadline. She Ctrl-F'd for "renew", saw "automatically renew" and moved on without reading the term: twenty-four (24) months, with uncapped price increases. It hurt at renewal; it could have been caught at signing. Her search worked. Reading the hit is where she failed.

**The bad feeling:** having signed off on something she can't explain to the CFO.

**What she does today:** a spreadsheet of notice dates, and Ctrl-F through each PDF with the playbook open beside it. She trusts neither.

## The job

The first pass before counsel: decide which clauses need a lawyer and why, so counsel reads only what needs a lawyer, and Dana is right about which ones.

**The promise:** counsel only reads what needs a lawyer.

**The practice it gives a team without a legal department:** playbook-first review with recorded decisions. Every rule gets a verdict, every dismissal has a reason, and counsel sees only what's sent.

### Why not a chat

A chat answers; it doesn't show its work or keep Dana's decisions.

1. **Every rule is accounted for.** Each ends in one of three states: flagged, passed (with the clause that meets it) or not found. A missing clause becomes a flag.
2. **Quotes are checked word for word in code** before they're shown. Every flag puts the exact words, and the number, in front of her.
3. **Every result has a basis**, including what was missing, such as an exhibit the contract names but the set doesn't include. The pipeline keeps it; the screen shows the parts the reader needs (see Confidence).
4. **Dana's decisions are the output:** a handoff to counsel built from her choices, not a transcript.

## What the AI decides vs. what the person decides

- **AI:** which rule each clause breaks or meets, the exact quote, the confidence level and its basis, and a suggested route. It never writes legal wording.
- **Dana:** the decision on every flag. She can override any suggestion in one click.
- **Counsel (once, when the playbook is set up):** the standard fix for each rule.

## What a flag contains

Rule · state (flagged / not found) · exact quote, checked · reason · the documents it depends on · suggested decision and why · Explain (cites only the contract or the playbook) · standard fix (from the playbook).

## Decisions on a flag

- **Send to counsel**
- **I'll handle it** (Dana sends the playbook's standard fix to the vendor herself)
- **Dismiss**, with a reason: "Acceptable for this vendor", "AI misread the clause" or "Covered elsewhere in the contract"

Explain isn't a decision; it's always available.

## Routing (the suggested decision)

By how much judgment the fix takes, not by the rule's Required/Preferred tag, and only on structured facts the pipeline reports. The confidence percentage never decides the route. Suggest **counsel** when the flag is:

- not found
- dependent on a document the contract names but the set doesn't include. Each rule carries subjects (Term and renewal, Fees, Customer Data…). Subjects are playbook data, set once alongside the standard fixes. The model names, once per missing document, which subjects the contract says it covers, quoting the clause that says so; code matches subjects to rules, so rules that share a subject can't split within a run
- a broken rule with no standard fix
- a quote that failed the check (it becomes "Needs your judgment")
- a conflict between two documents (shown as both quotes plus the order-of-precedence clause; the model never decides which document wins)

Everything else is suggested as **I'll handle it**. A passed rule that depends on a missing document doesn't go to counsel: it shows as "Partially Passed", with "Exhibit B" in its Depends on row, so the reviewer knows to request the document.

On Northwind: r3, r4, r5 and r7 to counsel; r1, r2 and r6 to Dana. r4 depends on the Order Form (§4.1 sets fees there), and r5 and r7 on Exhibit C (§8.1 says it describes how Customer Data is protected).

## The handoff to counsel

It replaces the body of the email Dana sends today with the PDFs attached. The rule for what's in it: counsel sees in full what they must act on, sees in one line what they might object to, and sees only a count of the rest.

- **Items, in contract order:** every rule sent to counsel. Each item has the same fields, in this order, and nothing in the model's own words:
  1. The rule as counsel wrote it, Required or Preferred.
  2. Who sent it and why: **"Sent by routing"** with its reason (Not found, Depends on a document not in the set, No standard fix, Quote not verified, Two documents conflict), or **"Sent by Dana"**.
  3. The § number and only the cited words.
  4. Every document it depends on.
  5. Counsel's standard fix, labelled as theirs.
- **The hard cases:** Not found says "No clause in the contract's N documents covers it". A failed quote shows the § number only, marked "Quote not verified". A conflict shows both quotes and the order-of-precedence clause. Two missing documents are both named.
- **One line each:** Required rules Dana handles herself, with the standard fix applied; Required rules she dismissed, with the reason; Partially Passed rules, naming the document to request.
- **Counts only:** passed rules, and Preferred rules she dismissed or handled.
- **Missing documents** appear only on the items and lines that depend on them, never as a list of their own.
- **"Left as suggested"** marks every item and line Dana didn't decide herself, and the header counts them ("3 confirmed by Dana, 1 left as suggested"). A half-made dismissal counts as untouched.
- **Sending:** Dana can send at any time; nothing is required first and there's no "confirm all". The send step shows the count before she copies.
- **What Send makes:** a preview of exactly what counsel gets, a subject line ("Contract review: Northwind Cloud MSA, 4 items for you") and a plain-text body. Copy takes both. Dana attaches the PDFs herself, and the preview says so. ClauseCheck never sends mail and needs no counsel address.
- **The last line**, for counsel, not for ClauseCheck: "Checked with ClauseCheck on <date> against your playbook (10 rules, approved Dec 6). Every quote was matched word for word against the contract. Any document the contract relies on that isn't in the set was not checked." No link, no logo.
- **Same run, same decisions, same handoff:** it's built only from structured fields.
- **Known limit:** the handoff says when it was made. ClauseCheck doesn't track a decision Dana changes after copying, so "records who decided what" holds up to the copy.

## Confidence

Bands: High 85+, Medium 65–84, Low under 65. The pipeline gives every rule a band and its basis; they don't decide the route. Since Dec 8 the screen doesn't show them (`docs/decisions/2026-12-08-confidence-row.md`): what the reader needs from a basis shows in other rows (missing documents in Depends on, a failed quote in the Contract row and the label). What only the basis says is lost from the screen and from the handoff; the known cases are judgment calls (Polytomic r6, 1Password r2). The basis is what carries the value: it says what the confidence rests on and what was missing. Routing moved off the percentage because it's the model's estimate of itself, not a measurement: on Northwind, the first run and the answer key landed on opposite sides of the 85 line on four rules (r3, r4, r5, r7), with the same states. **Open:** whether the percentage earns its place next to the band and the basis.

## The contracts

- The contracts are the ones ClauseCheck ships with: the Northwind sample and three published agreements, each a set of documents checked by the pipeline. There's no upload; a check can be run again from the app (an unlisted page, within the limits below).
- Before the analysis runs: the documents the contract mentions that aren't in the set are found. They feed the confidence basis and the route, but the page never lists them: a missing document shows only where a rule depends on it, in that rule's Depends on row ("Exhibit B").
- Quote check: matching ignores only whitespace, line breaks, hyphenation at line ends, and straight versus curly quotes. The original text is always the one shown.
- **The samples:** the landing page shows the four saved runs (Northwind and the three public agreements) as cards, each labelled with its run's date. They open saved results from real runs of the pipeline, never the answer keys.
- **The playbook** is shown read-only on the landing page: the date it was approved and, for each rule, its title, tag, wording, subjects and counsel's standard fix. It can't be edited in the app.
- **Limits:** 3 checks per visitor a day and $25 of API spend a month. Past either, the samples still work.

## Out of scope

Editing the contract, comparing contracts, chat, dashboards, legal advice, uploading contracts (reading PDFs, splitting clauses, fetching a link), editing the playbook in the app, storing contracts or results on the server (a check is kept only in the visitor's browser).

## Build: what's 100% and what's not

**100%, in this order:** the pipeline (quote check, three states, confidence basis, routing), then the review screen (flag list, cited clause highlighted in the contract, the three decisions with visible suggestions, Explain) and the handoff. No polish on the screen until the pipeline passes on the three public agreements.

**The handoff at 100%:** the count on the send step; items and lines that match Dana's decisions exactly, with "left as suggested" on each untouched one; the fixed fields and their hard cases; Copy; the last line; the lead number (see Measuring it).

**Half-built on purpose:** document conflicts (two quotes plus a counsel flag, no polish; covered by a test fixture, since no saved run has one); Open in email (fills the subject, copies the body, no logic for fitting a long body); the subject line's wording; any formatting beyond legible plain text; the playbook's version, which has no field and stays a date. Normalization and prompting stay plain, behind one interface (contract set and playbook in, one result per rule out), so the model or provider can be swapped.

## The chain of must-be-trues

1. **[Under test]** On real contracts, the pipeline gives every rule one of the three states, with quotes that pass the check and a basis for every confidence level. It matches the answer key on Northwind, and its misses on three public agreements are written down.
2. Someone who has never seen ClauseCheck routes a contract in under 5 minutes without rereading it, and catches the flag where the pipeline's suggestion was wrong.
3. A lawyer reading the handoff cold, built from the routing key, agrees counsel got what needs a lawyer and nothing that needed a lawyer was left out. The text is saved once, by hand. *(Untested.)*
4. Counsel works from the handoff instead of the contract, and bills fewer hours. *(Untested.)*

## The demo works when (the link 2 test)

- **Who:** three people who have never seen ClauseCheck or the prototype, at least one outside design (ops, finance or procurement). If none, the write-up says designers only.
- **What:** one of the three public agreements, chosen after the pipeline runs on it, where the pipeline's suggestion differs from the hand-written routing key on at least one flag.
- **Task, read aloud and nothing else:** "Decide what goes to counsel, then send the handoff." No hints, no answers during the session.
- **Before the first session:** the routing key, written by hand.
- **Pass, for each person:** done in under 5 minutes; disagrees with the key on at most one flag; can say in one sentence why each counsel flag went there. **Fails** if two of the three miss any one of those.
- **Logged:** every time someone reopens the full contract, and which flag; whether they caught the wrong suggestion.
- **Observed, not a pass criterion:** after they copy the handoff, without letting them look back, ask "What is counsel getting, and which one did you change?" Note whether they name the count and their override. The task ends when the preview is on screen, so a tester's mail setup can't fail a session. Each tester's handoff is logged; none goes to a lawyer.
- **Before the session, ask the non-designer:** "Walk me through the last vendor contract you reviewed before signing. What did you open, what did you check, and what did you send to counsel and why?" Write down their literal words.

The hiring manager's path is checked separately: from landing to a Not found flag and the handoff in under two minutes, through the sample. Send is reachable from the review without deciding anything.

## Measuring it

**The lead number:** how much of the contract counsel is asked to read, as rules sent out of 10 and the words cited in the handoff's items out of the words in the contract set ("Northwind: 4 of 10 rules, 380 of 6,200 words"; illustrative). It's computed in code from the fields the handoff is built from, for the four saved runs with the routing key's decisions, never estimated. It's words to read, not hours billed; hours stay link 4. It improves whenever the handoff hides more, so it's never shown alone: until link 3 runs, it says "not yet checked by a lawyer for anything left out", and after, it carries link 3's result. In link 3, the only other number logged is how long the lawyer takes to reply.

**The cheapest test of the biggest risk** (counsel rereads the whole set anyway, because they're liable for what they don't read): before Dec 29, Adi writes one handoff by hand from the routing key for a public agreement and sends it with the PDFs to one practising lawyer, asking "What would you do next, and what's missing?" Log how long the reply takes and whether they read beyond the cited sections. Nothing needs building.

## Plan

| Date | What's done |
| --- | --- |
| Dec 8 | The pipeline runs on Northwind from the command line; a script compares it with `northwind-expected.json` |
| Dec 15 | Three public SaaS agreements; misses written down; link 1 passes or fails |
| Dec 22 | The review screen and the handoff, through the prototype and review loop |
| Dec 29 | The link 2 test with three people |
| Dec 31 | Deployed, plus the clean public repo |

**If link 1 fails by Dec 15**, cut by how it failed:

- Quotes fail the check: show fewer quotes rather than loosen the matching.
- A rule ends without a state: blocker. The only reason to move the date.

**This week:** book the three testers; rewrite the ten standard fixes as clauses that work in any contract; spend an hour checking procurement platforms and AI contract review tools.

## Positioning

The corner I designed for: a non-lawyer reviews, and the output is a routing decision (what needs counsel, why, and the exact clause). Tools sold to legal teams make a lawyer the reviewer and a redline the output (Spellbook, for example). The case study shows this as one 2x2: who reviews (lawyer or non-lawyer) against what comes out (a redline or a routing decision). It says "the corner I designed for" unless the hour of checking shows the corner is actually empty, with sources.

Who else benefits: outside counsel firms serving companies without in-house lawyers. They write the playbook and fixes once and get short, specific requests back, which is margin on a fixed fee. *(On hourly billing, that they'd want this work is a hypothesis.)* The CFO also benefits, because renewal terms get caught at signing.

If a chat app ships playbook review: the pipeline gets swapped. The screen, the routing and the handoff stay, because they're the workflow between Dana and counsel, not a model capability.

## Open

- No user interviews. Dana, her workaround, the signing story and the triage job are all hypotheses. So is how she sends work to counsel today (the PDFs by email with a one-line ask), which the handoff is designed around.
- Counsel, the handoff's only reader, isn't a named person, and no lawyer has seen a handoff.
- The handoff's rules were decided in an interview answered on Adi's behalf (Dec 15). They're signals, not findings.
- Links 3 and 4 are untested.
- The playbook has no version field; the handoff names the date it was approved.
- The standard fixes are placeholders until a lawyer signs off. Staying out of legal advice depends on them.
- Whether the confidence percentage stays.
- The "empty corner" claim waits on the hour of checking.
- For a real product, not this portfolio: who brings the first users, and what outcome you'd charge for.
