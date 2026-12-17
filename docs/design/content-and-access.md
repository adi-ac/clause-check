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
| Why dismiss this flag? · Cancel · No decision needed. (A decision is undone by clicking its chosen button again.) | `BOX_WORDS` (`flag-box.tsx`) |
| Flagged · Not found · Passed · Needs your judgment | the pipeline's labels (`lib/pipeline/run.ts`) |
| Partially Passed | `DependsLabel` (`shared.tsx`) |
| Counsel Brief (the pill, the phone bar's brief button and the sheet's name, with ", N items") · Close · Counsel brief (the phone sheet’s overline) · Copy email · Copied · Couldn’t copy (the tip and the announcement when nothing reached the clipboard) · Email copied (announced) · the alert ("This brief gathers every note sent to counsel. You have N undecided notes. Once you've decided them, check back here for a consolidated brief.", "1 undecided note … decided it" for one) | `HANDOFF_WORDS` (`handoff.tsx`); the email's own words are `lib/handoff.ts`'s |

New words (a new screen's heading, an empty state, a count) go in one exported constant beside their component, like `BOX_WORDS`, and are listed for Adi when the change is handed over. `BRIEF.md` has the product's words where it has them (the handoff's "Sent by routing", "Sent by Dana"): use those first.

## Contrast

Text |Lc| 75 and 4.5:1 on its ground; icons, rings and bars 3:1, checked by `npm run color-report` in both themes. Exceptions are Adi's only (see `color.md`).

## Tap targets

44px on touch, always: the phone's bar and picker (`--bar-h`), the pills on a coarse pointer (`--pill-h`), the decision buttons (`h-11`), the switch's segments through a `::before` that reaches 10px above and below. A control that looks smaller reaches 44 through `::before` (the sheet's 40px close: `before:inset-[calc((var(--sheet-close)-var(--bar-h))/2)]`). Never ship a touch target under 44px.

## Focus and keyboard

- Every control shows the 2px `focus` ring on `:focus-visible` (globals.css). Never remove an outline without replacing it.
- No keyboard shortcuts (removed Dec 8). Tab, Enter and Space reach everything. A radio group (the switch) and a listbox (the picker) use arrows, Home and End.
- A dialog (the contract sheet, the handoff's sheet) takes focus on open, returns it on close, closes on Escape and makes the page behind `inert`. The handoff's dialog from 768 focuses its email (a focusable scroller named "The email", `role="region"`, so the keys scroll it), keeps Tab inside, closes on Escape or a click on the overlay, makes the review `inert` and returns focus to the pill. The phone's sheet focuses Close, keeps Tab inside too (`trapTab`, shared with the dialog), and its email is the same named region. Both return focus to the entry that shows (`[data-handoff-entry]`: the pill from 768, the bar's brief button on a phone). The handoff's entry is hidden from everyone (`visibility: hidden`, `inert`) until "Send to counsel" is chosen on a note. "Copied" shows under the copy button after a click, `aria-hidden`; the copy is announced in a polite live region ("Email copied"). When nothing reached the clipboard (`writeClipboard` returns false: the Clipboard API refused and `execCommand` failed), the tip says "Couldn’t copy" and the live region announces it; the tip keeps its words while it fades. The pill and the bar's brief button have `aria-haspopup="dialog"` and `aria-expanded`. A decision button is a toggle (`aria-pressed`): clicking the chosen one again clears the decision.

## Screen readers

- Icons are `aria-hidden`; the words beside them carry the meaning. An icon-only button has an `aria-label` ("Full contract", "Previous rule", "Close the contract").
- State in attributes: `aria-pressed` on decision buttons, `aria-expanded` on notes and the picker, `aria-checked` on the switch, `aria-selected` in the menu, `aria-current` in the sidebar.
- The phone announces each note's title and position in a polite live region.

## Motion and transparency

The app's motions are roles in `app/globals.css` (the Motion roles, Adi's picks, Dec 13 and Dec 14; `/system#motion` lists them and every other timing from the code), read in code through `motionRoles()` in `app/review/motion.ts`; never write a duration, spring or curve for them in a component:

- **Contract sheet** (`sheet-motion.ts`): up on a critically damped spring, `--motion-sheet-in` 0.3s; down on `--motion-sheet-out` 0.5s; the scrim a function of the sheet's place on the same frames; drag down to dismiss from the contract's top (past a quarter or a 0.5px/ms flick), else back on `--motion-sheet-back` 0.3s. Reduce motion: a `--motion-sheet-fade` 200ms fade.
- **Contract menu** (`menuMotion` in `contract-picker.tsx`; the bar's on a phone, the header's on tablet): grows from the trigger (its transform origin the trigger's centre, on the menu's side nearest it) from `--motion-menu-scale-in` 0.95 and opacity 0 over `--motion-menu-in` 180ms on `--ease-menu-in`; leaves over `--motion-menu-out` 120ms on `--ease-menu-out` to `--motion-menu-scale-out` 0.97, inside its frame, mounted until it has gone. Reduce motion: a fade, `--motion-menu-fade-in` 120ms in and `--motion-menu-fade-out` 100ms out.
- **Handoff pill** (`.handoff-pill`, 768 and up): once "Send to counsel" is chosen on a note it fades in from `--motion-pill-scale` 0.95 at its right edge over `--motion-pill-in` 200ms on `--ease-menu-in`; when the last is undone it goes over `--motion-pill-out` 140ms ease-out, no bounce. It keeps its place while hidden, so nothing in the header moves. CSS transitions: an undo mid-entrance turns around. Reduce motion: a fade, `--motion-pill-fade-in` 150ms and `--motion-pill-fade-out` 100ms.
- **The phone bar's brief button** (`.bar-contract`): the contract button's container widens from 44 to 91 over `--motion-bar-in` 260ms on `--ease-unfold`, the ballot icon fading up from `--motion-bar-icon-scale` 0.9 over `--motion-bar-icon-in` 200ms, `--motion-bar-icon-delay` 60ms behind; back, the icon over `--motion-bar-icon-out` 100ms and the width over `--motion-bar-out` 200ms, `--motion-bar-out-delay` 40ms behind. Reduce motion: the width jumps, the icon fades (150ms in, 100ms out).
- **"Copied"** (`.copy-tip`): in over `--motion-tip-in` 150ms from 0.97, out over `--motion-tip-out` 100ms, after `--tip-hold` 1.2s. Reduce motion: opacity only.
- **Handoff dialog** (`HandoffDialog`, 768 and up; `.handoff-dialog` and `.handoff-overlay` in `globals.css`): CSS transitions on `[data-open]`, so a close while it opens turns around from where it is. In: opacity and `--motion-handoff-scale` 0.97 with `--motion-handoff-rise` 8px down to rest over `--motion-handoff-in` 240ms on `--ease-menu-in`; out over `--motion-handoff-out` 160ms on `--ease-menu-out`; the overlay on the same. It unmounts when its fade has ended, and takes no clicks from the moment it starts closing. Reduce motion: opacity only, `--motion-handoff-fade-in` 150ms and `--motion-handoff-fade-out` 100ms.
- **Switching themes** (`theme-switch.tsx`, every width): a click runs a View Transition, the page cross-fading over `--motion-theme` 220ms on `--ease-theme`; the switch is its own group (`theme-switch`), shown live; the chosen pill and a copy of the icons in `ink`, clipped to it, glide to the new option on the same, and the switch's colors move to the new theme's on the same. The pill and the clip are sums of the switch's roles, never measured. A change by keyboard doesn't move. Reduce motion: a `--motion-theme-fade` 150ms cross-fade; the pill and the clip jump.
- **Margin's notes** (`note-motion.ts`, 768 and up): on the click the card (a frame with the box's own classes) grows from the pill to the box over `--motion-unfold` 260ms on `--ease-unfold`, the content clipped to it, its edge and shadow there from the first frame; the pill's label and the box's title cross-fade on one line (`--unfold-label-out`, `--unfold-title-from`, `--unfold-title-to`); every note that moves goes on the same curve, starting under the box above; closing shrinks back to the pill over `--motion-fold` 208ms (`--fold-title-*`, `--fold-card-from`); an interrupted toggle goes on from where it is. When the cited line is out of view (above the glass header's fade, or within `--unfold-room` 160px of the bottom) the contract scrolls to it on the toggle's own clock, curve and duration, the cited words 140px from the top: one movement per click; never ask the browser for a smooth scroll in Margin. While a toggle runs the page's height is held, and released at the end never below what keeps the reader's scroll position, so nothing clamps. Reduce motion: the box fades in over `--motion-unfold-fade-in` 150ms and out over `--motion-unfold-fade-out` 100ms; the notes and the scroll jump.
- **Between notes** (`carousel.tsx`): full-width cards `--note-card-gap` 14px apart on one track the finger moves 1:1; a touch's direction is decided once after 8px (sideways is the carousel's, with `preventDefault` on `touchmove`; up or down is the note's scroll; the note's scroller, card and track are `touch-action: pan-y`); a release goes to the card nearest where it would come to rest (its velocity over the last 80ms of moves, projected 200ms ahead; `decideSnap`), or on past `--motion-snap-distance` 30% or a `--motion-snap-velocity` 0.5px/ms flick; a swipe during a snap goes one card on from where that snap was going; on a `--motion-note` 0.45s spring with `--motion-note-bounce` 0.1 (a chevron's or a decision's never bounces), else back on `--motion-note-back` 0.3s; the selection commits once the snap has landed. Reduce motion: a `--motion-note-fade` 150ms cross-fade.

Springs are sampled once a frame into keyframes (`springFrames`), never a CSS `linear()` easing, so Safari's compositor runs them; nothing reads layout or re-renders React while something moves. Other timings are short and few (150ms transitions, the chevron's 180ms turn, kept with the Unfold: the box's chevron turns as its header fades in). Everything that moves has a `motion-reduce:` variant or a `prefers-reduced-motion` check: it doesn't move, it changes. Under Reduce transparency the glass header is solid with a hairline.
