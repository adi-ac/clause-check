# Flag box: Ledger

**Since Dec 8:** the Confidence row is removed ([2026-12-08-confidence-row.md](2026-12-08-confidence-row.md)); its dividers and padding changed ([2026-12-08-box-dividers.md](2026-12-08-box-dividers.md)).

**Decided:** Dec 8, 2026, by Adi, with his changes. **Status:** the review screen's flag box, `app/review/flag-box.tsx`. It is Margin's open note from 768 wide up and Queue's card below 768. The app-wide changes Adi asked for in the same round are in production too.

## What was picked

Ledger is labelled rows divided by lines. A label column (`type-eyebrow`, 92px in Margin's note, 88px in Queue's card) sits beside the text. A divider (the `line` role) runs between every section, from the title block to the decision buttons. In order:

1. **Title block:** the rule's title and its Required or Preferred tag.
2. **Contract:** shown only when there's something to say:
   - no clause found: "Searched all N clauses…";
   - a quote that failed the check: the error line;
   - several clauses cited: "Cites §X and §Y, each word for word".
   A quote that matches word for word needs no row, since the words are highlighted in the contract beside the note.
   - **On a phone** the card shows the cited clause in context above the rows instead: its neighbours as one line each, the check line only when a quote failed, and "Read it in the full contract".
3. **Finding:** the state (dot and label) and the reason, without its sentence that only restates the rule. `app/review/restatement.ts` removes a sentence only when it starts "Your playbook", is a single clause and isn't the reason's only sentence. `restatement.test.ts` runs it over every saved run: 63 of 140 reasons get shorter, and none is emptied.
4. **Rule:** the playbook rule's text.
5. **Confidence:** a three-segment bar left of the band word, on the label's line, with the basis below. The filled segments take the band's color (`conf-low`, `conf-med`, `conf-high`) and the rest `conf-off`.
6. **Depends on:** shown only when the rule depends on a document that wasn't uploaded, with the reason.
7. **Impact:** the explanation, always shown. There's no Explain toggle.
8. **Counter:** the playbook's standard fix as plain text, on flags only.
9. **Suggestion:** the suggested decision and why. Passed rules get **Decision** instead: "No decision needed", or which document to ask the vendor for. Once a decision is made, the row gives way to the decided line with Undo.
10. **Decisions:** Send to counsel, I'll handle it, Dismiss (with its three reasons). In Queue they sit in the bar stuck to the card's bottom, with Flag N of M and previous/next.

**App-wide, in the same round:**

- **The sidebar lists the four contracts.** From 1280 wide, Margin's left column links to the four saved runs in place of the playbook rules. Below 1280 the header keeps the contract switch.
- **No keyboard shortcuts.** J/K/A/D/E, the 1–3 dismiss keys and O for the sheet are gone, along with every key hint (`Kbd`, `KeyHints`, the `type-kbd` role). Escape still closes Queue's contract sheet, as any dialog does. Tab and Enter or Space reach every control.

**What changed in the code:**

- **Removed from `shared.tsx`.** The old note and card pieces are gone: `Confidence`, `Bars`, `ExplainBody`, `Decisions`, `ExplainToggle` and `askFor`. So are `useReview`'s `explain` and `accept`.
- **Color roles with nothing left to paint.** `conf-on` (the old bars), and `error-wash` with the "Needs your judgment" chip, are removed, along with the key-hint pairs. `npm run color-report` checks 52 pairs, all passing. A failed quote still shows "Needs your judgment" as the rule's label and the error line in the Contract row.
- **Clause numbers no longer break.** At 17.5px a long one (S1-1.1) broke at its hyphen beside a long heading in Queue's card, so the numbers beside headings no longer shrink.

## Why

Adi picked Ledger from the five layouts, then changed it. No reasons were recorded beyond the changes themselves, and those changes take out repetition and hiding:

- the Contract row goes when the highlight beside the note already shows the quote;
- the sentence that restates the rule goes, because the Rule row shows it;
- the Explain toggle goes, so the explanation (Impact) and the standard fix (Counter) are never hidden.

Removing the keyboard shortcuts was Adi's request, made app-wide.

## Tried and set aside

All at `/proto/note` (deleted) on the saved runs, behind a variant picker.

| Commit | What |
|---|---|
| 7c25c27 | Five layouts beside the box of the time (Now): **Decide** (the suggested decision first, the other two as quieter links), **Ledger** (evidence first, as labelled rows), **Verdict** (one sentence of what's wrong, the facts as chips, the reasons behind Why), **Questions** (What's wrong, How sure, What to do, the decisions as option rows) and **Layers** (the least on show, the rest behind Other decision and Why this?). Adi picked Ledger on Dec 8. |
| 9816f10 | Ledger with Adi's changes, and a control panel of toggles: labels as a column or as overlines, confidence as bars with the percentage or as a band bar, the explanation's and fix's labels and presentation, the page background. |
| 2fd72a6, 2416ea0 | Four toggles settled. Explanation and fix labels were offered, and Adi chose Impact and Counter. Page backgrounds were tried: Adi's paper image and a procedural texture, each with blend modes and opacity. Today's page color stayed. |
| 4708bee | Adi's labels, a divider between every section, and the confidence bar with a toggle: the band's color against each segment in its own. Adi took the band's color. |

## What it costs

- **A taller box.** Impact and Counter always show, so an open note in Margin often runs past the fold at 1280×900, and Queue's card scrolls further before the reader reaches the decisions. The decisions in Queue are stuck to the bottom, so they're always in reach.
- **Restatement removal is a text rule on model output.** It depends on the findings prompt keeping the "Your playbook…" shape. If a later prompt change alters it, `restatement.test.ts` still passes on the saved runs, but a new run could keep a restating sentence. The structured fix would be to have the prompt return the comparison as its own field.
- **No keyboard path for experts.** Every decision is a click or tap. If keyboard review comes back, it needs a way in that doesn't add hints to every note.
- **Confidence colors sit near the state colors.** `conf-low` is near the error red and `conf-high` near the passed green (ΔE about 0.07 each, in the color report's printout). The band word beside the bar carries the meaning.
- **Open from the color round, still not applied.** The error red shares the flag's hue 32, flagged and passed dots are close under deuteranopia, and muted and faint are 0.01 apart in L (`2026-12-07-color-paper.md`).
