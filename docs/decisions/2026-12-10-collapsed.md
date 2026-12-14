# Nothing open at first, and a note that closes

**Decided:** Dec 10, 2026, by Adi, straight into production (branch `polish`).

## What changed

- **The open note closes.** Clicking the open note's header (its title and the up chevron) collapses it. Then no rule is open, no note is expanded, and nothing in the contract is underlined. Clicking a collapsed note opens it, as before. The header is a button with `aria-expanded`, inside the note's heading.
- **Pages start collapsed.** On load, and after switching contracts (the sidebar or the header's contract select, both full page loads), the page starts at the very top with every note collapsed and nothing underlined. Nothing scrolls on its own.
  - `useReview` starts at index -1 (no rule open) and has `close()`.
  - `useScrollToClause` does nothing when no rule is open.
  - Margin's notes column grows but never shrinks while the page is open, so collapsing a tall note can't make the browser clamp the scroll.
  - Set aside (Dec 14, `/proto/page-end`, deleted; code in b87f8ee): ending the page 32px under the contract or the lowest note, with no ratchet. Adi kept today's: the contract column's 40vh spacer stays (360px under the lowest content in a 900px window), as does the grow-only `floor + 200` here.
  - Opening a note still scrolls to its clause, because the reader asked for that note.
- **`?rule=` relied on nothing.** No code read it: the first note used to open because the review started at index 0, not because of the URL. Nothing else is affected.

## Queue on phones

Queue shows one rule at a time, so "collapsed" there has no single card to close. The closest sensible thing: with no rule open, Queue shows the strip and, under it, every rule as a row like Margin's collapsed notes (the state icon, the title, a down chevron). The line above reads "7 flags · 3 passed". Tapping a row opens that rule's card. The card's header, now a button with the up chevron, closes it and brings the list back, as a note's header does in Margin. The full-contract sheet still opens from the list, with nothing underlined.

## What it costs

- **One more click to the first decision.** Before, the first flag was open on arrival, ready to decide. The demo path ("from landing to a Not found flag … in under two minutes", BRIEF.md) now starts with a choice of note. The not-found rule is first in the notes list and in Queue's list, so it's one click away.
- **No suggestion is on screen at first.** The page reads as the contract, with notes as a list beside it, until the reader picks one.
- **Decisions still advance.** After deciding a flag, the next undecided flag opens and scrolls into view. That's a response to the reader's click, not an auto-scroll on load.
