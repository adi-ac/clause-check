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
