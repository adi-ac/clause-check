# Content and accessibility

## Voice

- Say what the contract says, then what it means. The Finding states the fact; Impact says the consequence. A finding sentence that only restates the rule is cut (`app/review/restatement.ts`).
- Name the clause by its number: "§3.2", never "a renewal clause". The reader has to find it in the PDF.
- No legal advice and no hedging. The app suggests a route and says why. "Flagged", not "may be an issue".
- Sentence case. Curly quotes and apostrophes (I’ll, “Customer”). Labels and the Suggestion's action take no period; sentences do. No exclamation marks.
- Numbers as digits: "24-month periods", "Searched all 15 clauses".

## Fixed words

Read them from their constants; never retype or vary them.

| Words | Constant |
| --- | --- |
| Send to counsel · I’ll handle it · Dismiss | `DECISION_LABEL` (`shared.tsx`) |
| Acceptable for this vendor · AI misread the clause · Covered elsewhere in the contract | `DISMISS_REASONS` (`shared.tsx`) |
| Contract · Finding · Rule · Depends on · Impact · Counter · Decision · Suggestion | `ROW_LABELS` (`flag-box.tsx`) |
| Why dismiss this flag? · Cancel · Undo · confirmed suggestion · overrides the suggestion · No decision needed. | `BOX_WORDS` (`flag-box.tsx`) |
| Flagged · Not found · Passed · Needs your judgment | the pipeline's labels (`lib/pipeline/run.ts`) |
| Partially Passed | `DependsLabel` (`shared.tsx`) |

New words (a new screen's heading, an empty state, a count) go in one exported constant beside their component, like `BOX_WORDS`, and are listed for Adi when the change is handed over. `BRIEF.md` has the product's words where it has them (the handoff's "Sent by routing", "Sent by Dana"): use those first.

## Contrast

Text |Lc| 75 and 4.5:1 on its ground; icons, rings and bars 3:1, checked by `npm run color-report` in both themes. Exceptions are Adi's only (see `color.md`).

## Tap targets

44px on touch, always: the phone's bar and picker (`--bar-h`), the pills on a coarse pointer (`--pill-h`), the decision buttons (`h-11`), the switch's segments through a `::before` that reaches 10px above and below. A control that looks smaller reaches 44 through `::before` (the sheet's 40px close: `before:inset-[calc((var(--sheet-close)-var(--bar-h))/2)]`). Never ship a touch target under 44px.

## Focus and keyboard

- Every control shows the 2px `focus` ring on `:focus-visible` (globals.css). Never remove an outline without replacing it.
- No keyboard shortcuts (removed Dec 8). Tab, Enter and Space reach everything. A radio group (the switch) and a listbox (the picker) use arrows, Home and End.
- A dialog (the sheet) takes focus on open, returns it on close, closes on Escape and makes the page behind `inert`.

## Screen readers

- Icons are `aria-hidden`; the words beside them carry the meaning. An icon-only button has an `aria-label` ("Full contract", "Previous rule", "Close the contract").
- State in attributes: `aria-pressed` on decision buttons, `aria-expanded` on notes and the picker, `aria-checked` on the switch, `aria-selected` in the menu, `aria-current` in the sidebar.
- The phone announces each note's title and position in a polite live region.

## Motion and transparency

The phone's three motions are roles in `app/globals.css` (the Motion roles, Adi's picks, Dec 13; `/system#motion` lists them and every other timing from the code), read in code through `motionRoles()` in `app/review/motion.ts`; never write a duration, spring or curve for them in a component:

- **Contract sheet** (`sheet-motion.ts`): up on a critically damped spring, `--motion-sheet-in` 0.3s; down on `--motion-sheet-out` 0.5s; the scrim a function of the sheet's place on the same frames; drag down to dismiss from the contract's top (past a quarter or a 0.5px/ms flick), else back on `--motion-sheet-back` 0.3s. Reduce motion: a `--motion-sheet-fade` 200ms fade.
- **Contract menu** (the bottom bar's picker): rises `--motion-menu-rise` 6px, fades in and grows from `--motion-menu-scale` 0.98 over `--motion-menu-in` 300ms on `--ease-drawer`; leaves over `--motion-menu-out` 200ms, 4px down. Reduce motion: a fade, 150ms in and 100ms out.
- **Between notes** (`carousel.tsx`): full-width cards `--note-card-gap` 14px apart on one track the finger moves 1:1; a touch's direction is decided once after 8px (sideways is the carousel's, with `preventDefault` on `touchmove`; up or down is the note's scroll; the note's scroller, card and track are `touch-action: pan-y`); a release goes to the card nearest where it would come to rest (its velocity over the last 80ms of moves, projected 200ms ahead; `decideSnap`), or on past `--motion-snap-distance` 30% or a `--motion-snap-velocity` 0.5px/ms flick; a swipe during a snap goes one card on from where that snap was going; on a `--motion-note` 0.45s spring with `--motion-note-bounce` 0.1 (a chevron's or a decision's never bounces), else back on `--motion-note-back` 0.3s; the selection commits once the snap has landed. Reduce motion: a `--motion-note-fade` 150ms cross-fade.

Springs are sampled once a frame into keyframes (`springFrames`), never a CSS `linear()` easing, so Safari's compositor runs them; nothing reads layout or re-renders React while something moves. Other timings are short and few (150ms transitions, the chevron's 180ms turn). Everything that moves has a `motion-reduce:` variant or a `prefers-reduced-motion` check: it doesn't move, it changes. Under Reduce transparency the glass header is solid with a hairline.
