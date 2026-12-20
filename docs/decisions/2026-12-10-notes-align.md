# No Missing Clauses box; every note on its line

Dec 10, Adi's decisions from `/proto/front` (the prototype is in commit fa6acf8, now deleted; the hook it used, `FrontBoxShown`, in 4c059e2, is gone too).

## The Missing Clauses box is gone

- **Picked:** the page with no gray box. Under the parties line comes the first clause's hairline, the same as every clause has: 24px above it (`--clause-above`) and 24 below (`--clause-below`). Adi keeps it for now; `/proto/sections` tries the page without it.
- **A rule no clause addresses** keeps its collapsed note and its open note in the notes column, now beside the parties line (below).
- **Set aside:** the box ("Missing Clauses", one line per not-found rule, "<rule title> — None of the contract's N clauses covers it.", on the inset ground, the line underlined in gray while its note was open; `docs/decisions/2026-12-10-polish.md`). Its code is in fa6acf8 (`FrontBox` in `app/review/margin.tsx`). With it went two color roles only it painted, `mark-ink-2` (the gray of its marked line) and `front-rule` (its divider, unused since its second part went), and `--doc-section`, the 28px under it. The color report checks 57 pairs now.
- **What it costs:** the page no longer says in words, at the top, that a rule found nothing; the not-found note's icon and its open box (Finding, "Not found") say it. The line's sentence ("None of the contract's N clauses covers it") is gone from the screen; the box's own not-found line says "Searched all N clauses. None addresses this rule."
- **Queue (phones):** no change. It never showed the box.

## Every note on its line

Before, each note's top sat on the top of its clause (12px down), so a pill sat a little above the line the underline marks, and the not-found notes sat at the top of the notes column, under the glass header.

- **Picked:** a note's title, collapsed or open, has the middle of its first line on the middle of the line it belongs to:
  - a rule that cites a clause: the first line of its cited quote, where the underline starts (the rule's first primary quote, the same one the page scrolls to);
  - a rule no clause addresses: the parties line under the title (its first line, if it wraps; the title if a contract has no parties line);
  - a quote the page can't find in the clause's text (the quote check failed): the clause's heading line.
- **How:** `targetLine` and `lineCenter` in `app/review/margin.tsx` take a one-character range at the quote's start (found with `locate`, as the underline is) and at the title's first letter, and use the middle of each range's box, which is the middle of its line, since the leading is split evenly. `[data-note-line]` marks the title in the pill (`Note`) and in the open note (`FlagBox`). The notes column is measured from its own top.
- **Stacking:** as before: in contract order, each note at least 6px under the one above (with its 12px top padding), so a note whose line is taken by the one above sits below it. Two notes on one clause stack (Schematic r1 and r2, 1Password r1 and r2).
- **Checked:** at 1440, 1280 and 768 on all four contracts, every open note's title is within 0.1px of its underline's first line, except where the note above pushes it down.
- **To find a quote's line,** each paragraph of a clause is now its own block (`ClauseText` in `shared.tsx`), with where it starts in the text (`data-at`); the space between paragraphs is a role, `--para-gap` (28px, a line, as the blank line was), and `--para-indent` (0). The page looks as it did.
- **What it costs:** a note no longer lines up with its clause's heading, but with the words it quotes, which can be many lines down a long clause; the heading is a scroll above it.

## Notes on one line keep their order when one opens (Dec 20)

**Asked by:** Adi, from a recording on Polytomic. **Where:** 768 and up. Phones are unchanged.

### What was wrong

Polytomic's two not-found notes sit on the parties line: "Data deleted within 30 days" (r5), then "Notice of new subprocessors" (r7). A decision on r5 opened r7, as it should.

- **The problem:** the open r7 box took the line's top place and pushed the collapsed r5 pill below it, so r5 read as the second note.
- **During the unfold:** r5 slid down through the growing box, overlapping it by up to 924px, and the two swapped places on 29 of 32 frames.
- **Elsewhere:** Schematic's parties line (r4 and r7) and its §6.1 at 1440 (r1 and r2) did the same, overlapping by 1149–1353px. Clicking the second note's pill did it too.
- **Cause:** Margin sorted the notes by the top each wanted before stacking them. An open box's title sits deeper in it than a pill's label, so the box wanted a top a few pixels higher than a pill on the same line and sorted ahead of it.

### Picked

The stacking follows the page's order, `noteOrder` (`app/review/note-order.ts`), for every group of notes that share a line, whichever one is open.

- **Before the open note:** the notes before it stay above it as pills.
- **After it:** the notes after it go below.
- **The first on a line:** keeps its title on the line's middle, as before.
- **A later one that's open:** sits directly under the notes above it, as close to its line as the stack allows.
- **How:** Margin already draws its notes in `pageOrder` (`noteOrder`), so `place()` in `margin.tsx` now stacks them in drawn order instead of sorting them by wanted top. Across lines the page's order is the lines' order, so nothing else moves.
- **Unchanged:** the unfold and fold, the one-movement scroll and `nextUndecided`. `note-motion.ts` takes each note's start from the final stacking, so the box grows in its place under the pill and nothing passes over it.

### Checked

In Playwright (Chromium, WebKit for the new build too, fallback fonts) at 1440 and 1024, before and after, I opened each note of the pair by its pill, then by a decision on the first, then closed the second by its header:

- **Polytomic r5 and r7, Schematic r4 and r7 (the parties line), Schematic r1 and r2 (§6.1):**
  - The first stays first with its title on the line's middle, at 150 for Polytomic and Schematic's parties line before and after the second opens.
  - The open box sits 61px below that, directly under the pill.
  - On every frame of the toggle, the first note's top stays still (moving only with the scroll after a decision), nothing overlaps the growing box, and the order never flips.
  - At 1024, Schematic's r1 and r2 fall on different lines and were already right.
- **Northwind r1 and r2 (§3.2):** these sit two lines apart (r2's quote starts two lines below r1's), not on one line, so they were already right and are unchanged.
- **At rest:** the stacking of all six samples at 1440, 1024 and 768 is identical, every note's id and y. Margin and the phone view are pixel-identical at 1440, 1024, 768 and 390.
