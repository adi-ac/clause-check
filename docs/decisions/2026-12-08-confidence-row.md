# Flag box: no confidence row

**Decided:** Dec 8, 2026, by Adi. **Status:** in production, `app/review/flag-box.tsx`: Margin's open note and Queue's card. This follows [Flag box: Ledger](2026-12-08-flag-box-ledger.md), whose Confidence row (the three-segment bar, the band word and the basis sentence) it removes.

## What was picked

- **The box shows no confidence.** The band word, the bar and the basis sentence are all gone from Margin's note and Queue's card.
- **The pipeline is unchanged.** Every result still has `confidence.score`, `confidence.band` and `confidence.basis` (`lib/pipeline/run.ts`). The saved runs keep them, and nothing else reads them for display. Routing never used the confidence percentage, and it still doesn't.
- **Gone with the row:**
  - the `SegmentBar` component;
  - the four roles `conf-off`, `conf-low`, `conf-med` and `conf-high`;
  - their three color-report pairs and six color-blindness comparisons.
  
  `npm run color-report` checks 50 pairs, all passing.

## What the reader still sees of the basis

What a basis says falls into two kinds, and both kinds already have rows of their own:

- **A missing document that could change the answer.** The Depends on row names each one and its reason. On all 40 saved results (Northwind and the three public agreements, run 1), every missing document that the pipeline marks as able to change a rule is in that rule's Depends on row. The Suggestion row repeats it when it decides the route ("Order Form could change this answer and wasn't uploaded.").
- **A quote that failed the check.** The finding's label becomes "Needs your judgment", the Contract row shows the failed check in the error color, and the Suggestion row says why it goes to counsel.

**What is lost.** Three bases said something no other row says:

| Result | Basis, in part | What the other rows show |
|---|---|---|
| Polytomic r6, flagged, Low | "Treating a fee change as an amendment is a judgment call, which lowers confidence." | The finding explains the exception in §8 and §4.1. The route is I'll handle it (verified quote, no missing document). Nothing now says it's a judgment call. |
| 1Password r2, flagged, Low | "It is a judgement call whether that wording covers the notice period itself." | Depends on: Order Form. The route is counsel. The judgment-call part is gone. |
| 1Password r3, passed, Medium | "…the fee amounts themselves sit in the Order Form, which was not uploaded." | Passed, with no Depends on row: the Order Form isn't marked as able to change the rule, because the cap's terms are in §12.3.3. The note about where the amounts are is gone. |

The two judgment calls are the cases a Low band flagged that the box no longer distinguishes from a confident flag. If that matters, the smallest fix is in the pipeline, not the screen: a structured "judgment call" fact on the result, shown as one line in the Finding row and usable by routing.

## Why

Adi's call; no reason was recorded beyond the decision. Here is what it changes:

- **Each flag is one row shorter.**
- **No band word to read as a probability that the contract is wrong.** BRIEF.md already had this open: "whether the percentage earns its place next to the band and the basis."

## BRIEF.md

BRIEF.md says otherwise in four places, and wasn't edited:

- Principle 3: "Confidence comes with its basis, including what was missing…"
- The AI's job: "…the confidence level and its basis…"
- The flag's contents (line 42): "confidence band + basis".
- The Confidence section: "The band and its basis are shown on every rule…"

Its open questions still list "Whether the confidence percentage stays."

## What it costs

- **The judgment-call signal**, on two Low results in the saved runs (above).
- **A visible tie between the AI's certainty and the reviewer's job.** A non-lawyer can no longer see that the tool was less sure on one rule than another. The route and the Depends on row carry the practical part of that, which is what to send and what's missing.
- **The brief and the screen disagree** until Adi updates BRIEF.md.
