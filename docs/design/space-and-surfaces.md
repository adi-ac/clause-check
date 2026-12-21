# Space, surfaces and layout

Spacing and sizes are named variables in the `:root` block of `app/globals.css`, each with the comment that says what it spaces and when Adi picked it. Use them through Tailwind's variable syntax: `mt-(--clause-head-gap)`, `pb-(--clause-above)`, `h-(--bar-h)`. `/system#spacing` lists all of them.

## Spacing

- The contract: `--doc-page-top` 32 above the title, `--doc-parties-gap` 8 from title to parties line (11 in the phone's sheet, `--sheet-parties-gap`), `--parties-space` 40 to the first clause, `--clause-above` and `--clause-below` 32 around each hairline, `--run-gap` 24 between a run's clauses (no hairline), `--clause-head-gap-solo` 12 under a clause's own heading, `--clause-head-gap` 8 under a § number alone, `--para-gap` 14 between paragraphs.
- The flag box: `--box-pad-above` and `--box-pad-below` 16 around each divider, rows' values from `--box-value-at-note` 104 (Margin) and `--box-value-at-card` 100 (phone), `--suggest-gap` 1, `--dep-gap` 2, `--dep-entry-gap` 20, the dismissal reasons' `--dismiss-question-gap` 14.5 (the question to the first reason) `--dismiss-gap` 10 (between the reasons) and `--dismiss-cancel-gap` 7 (the last reason to Cancel); the handoff dialog's `--handoff-measure` 72ch (the email's widest), `--handoff-dialog-x` 24 (its sides), `--handoff-dialog-y` 40 (clear of the screen's top and bottom), `--handoff-dialog-h` 80dvh (its height, centred), `--handoff-subject-x` 22 (the subject in its header, from the dialog's edge), `--handoff-bar-pad` 12 around its header's `--handoff-btn` 36 buttons (tapped at 44), its overlay's `--handoff-veil` 60% and `--handoff-blur` 8px, and the info alert's `--alert-pad-y` 6, `--alert-pad-x` 16, `--alert-text-pad-y` 8, `--alert-icon` 22, `--alert-icon-gap` 12 and corners `--radius-alert` 11, "Copied"'s `--tip-h` 28, `--tip-gap` 8, `--tip-pad-x` 10 and corners `--radius-tip` 8, the pill's `--handoff-pill-pad-right` 15.5, where the email starts under its header in the dialog (`--handoff-body-top`, `--doc-page-top`), where the phone's sheets' content starts under their header (`--sheet-body-top`, `--doc-page-top`: the contract sheet's title and the brief sheet's overline, one role so they can't drift), the brief sheet's overline `--handoff-overline-gap` 6 above its subject, `--note-pad-end` 22 (since Dec 21; was 23) and `--card-pad-end` 13 under a passed box; Margin's open note pads its sides `--note-pad-x` 16 (`px-(--note-pad-x)`, since Dec 21; was 14), its top `--note-pad-top` 16 (`pt-(--note-pad-top)`, since Dec 21; was 14), its bottom `--note-pad-end-bar` 16 under the decision buttons (`pb-(--note-pad-end-bar)`, since Dec 21; was 14) and `--note-pad-end` 22 under a passed note's last row, the phone's card unchanged.
- The landing page (Dec 18): its sides 24px from 744 up and, on a phone, Queue's page padding (12px, or the safe area where it's wider; `LANDING_MAX`); the illustration `--landing-illus-w` 320, `--landing-top` 32 from the header to it, `--landing-illus-gap` 24 to the heading (both since Dec 19, every width: the header's was 40; the heading's 24, then 20, 24 again since /proto/landing16), `--landing-lede-gap` 16 to the line, `--landing-samples-gap` 80 to the samples (since Dec 19, /proto/landing16; was 56) (no overline over them since Dec 18), `--landing-title-gap` 100 from them to "Contract Rules" (since Dec 19, /proto/landing17; was 84); on a phone these five gaps are phone-only roles (since Dec 19, /proto/landing18; they were the same as from 744): `--landing-top-phone` 16, `--landing-illus-gap-phone` 10, `--landing-lede-gap-phone` 24, `--landing-samples-gap-phone` 60 and `--landing-title-gap-phone` 60, set with `max-md:` in `app/page.tsx` and `--landing-rules-gap` 60 from it to the rules (three roles since Dec 18, /proto/landing8; they were one, `--landing-section-gap`, 56); the title's lines `--landing-section-rule-gap` 16 from it; the sample cards never 3:4 (`--sample-ratio` is gone, Dec 20): the preview `--sample-preview-md` 222 from 744 to 1279 (Dec 20, /proto/samples) and `--sample-preview-xl` 264 from 1280 (Dec 19, /proto/landing20), over the text box (on a phone the preview `--sample-preview-phone` 200 tall, the text box under it), `--sample-gap` 24 apart, their text `--sample-text-pad` 16 on every side, the preview box the rest, the page in it at `--sample-zoom` 0.3 (from 744 to 1279 `--sample-zoom-md` 0.32, Dec 20; on a phone `--sample-zoom-phone` 0.4, its title `--sample-title-phone` 9.8px on screen, its headings `--sample-head-weight-phone` 510 and § numbers `--sample-ref-weight-phone` 460, Dec 19) (CSS `zoom`; its width is the box's container width less twice `--sample-inset` 16, divided by the zoom) with Soft's shadow as drop-shadows (`--drop-sample-page`, so it follows the curl's cut corner; from 744 at 0.6 of Soft's opacities, 3.6% and 4.8%, since Dec 19, /proto/landing20; on a phone `--drop-sample-page-phone`, 6% and 8%) and the page curl (`--sample-curl-cut` 26.88, `--sample-curl-flap`, `--sample-curl-shadow-x` -1.2, `-y` 1.8, `-blur` 2.4; `sample-flap`, `sample-curl-shadow`); the playbook's rules `--playbook-gap` 24 apart across and down.
- The phone: `--note-gap-top` 10 under the header, `--note-gap-bottom` 16 above the bottom bar.
- Tailwind's numeric spacing (`gap-2`, `px-4`) is allowed only for a component's internal padding that has no role today; never for anything in the contract.

```
Do two things need separating?
 ├── Within the contract → the spacing role for that gap, no line (a hairline only between clauses)
 ├── Rows of the flag box → the box's divider (divider-from-value) with --box-pad-above/below
 ├── Rows of a list outside the flag box (contracts, rules) → space only, --side-item-pad 8 above and below each
 │   row, no dividers: dividers belong to the flag box
 └── Two surfaces → space first; an edge only if the thing is a card
```

```
Is a new panel a card?
 ├── Does it open over something, or float beside the contract (a note, a menu, a sheet)? → a card:
 │   bg-surface, border-card-edge, shadow-card, rounded-note (Margin's open note: its own top and bottom roles; rounded-card on a phone)
 ├── Is it a pill-sized control? → rounded-full, border-card-edge, no shadow
 └── Anything else (a section of the page, a summary, a list) → no card: space and an eyebrow label
```

## Sizes

Pills are exactly `--pill-h` (34.3px, with a mouse or on touch, where `tap-area` keeps a `--tap-h` 44px area; content-and-access.md). The phone's bar controls are `--bar-h` (44); its theme switch `--switch-h-phone` (40); the sheet's close `--sheet-close` (40, tap area 44 through `::before`). State icons are `--state-icon` (1.15em, so they follow the text); the open box's `--state-icon-box`. Never size a control by its padding: set its height.

## Radii

`rounded-full` for every pill (buttons, collapsed notes, the picker, the switch's segments). Margin's open note: `rounded-t-note-top` (18) and, at the bottom, `rounded-b-note-bottom` (24) when the decision buttons sit there, or `rounded-b-note-top` (18) for a Passed note, which has none (Adi's picks, Dec 13). `rounded-note` (16) for the tablet menu; `rounded-card` (24) for the phone note, the phone menu's bottom corners and the sheet's top corners; `rounded-t-menu-bar-top` (16) for the phone menu's top corners; `rounded-contract` (12) for the selected contract in the sidebar.

**Concentric rule:** a rounded shape inside another takes the outer radius less the distance between their edges, so the curves stay parallel. The phone menu's rows sit 6px inside it (its 1px edge, `--menu-bar-edge`, and 5px gap, `--menu-bar-gap`), so where a row meets the menu's corners it is concentric with them: the first row's top corners `--menu-bar-row-radius-start`, `calc(var(--radius-menu-bar-top) - …)`, 16 − 6 = 10, and the last row's bottom corners `--menu-bar-row-radius-end`, `calc(var(--radius-card) - …)`, 24 − 6 = 18 (Adi's picks, Dec 13 and 14). Every other row corner is `--menu-bar-row-radius`, 12px: away from the menu's corners there's no curve to follow. Never give a nested shape the same radius as its container.

## Elevation and edges

- Flat (a collapsed note, a pill): `border border-card-edge`, no shadow.
- Raised (Margin's open note, a menu, the selected contract): `border-card-edge` and `shadow-card`. The phone note: `shadow-note` (60% of the card's).
- The phone's bar buttons and the switch's chosen segment: `shadow-seg` (no border); on tablet the chosen segment takes `md:max-xl:shadow-seg-tab`.
- In dark every shadow role is transparent: elevation is the lighter ground. Never add a shadow that isn't a role.
- The header: `.app-bar` (glass: the page's color fading over a 40px blur, solid with a hairline under Reduce transparency). The phone's header sits on `bg-page` with no glass; the phone's sheet header is `.app-bar` on its own ground.

## Layout

| Width | View | Grid |
| --- | --- | --- |
| Under 744 | Queue (`queue.tsx`) | `PHONE_SHELL`: header, one note filling the height, bottom bar; the page never scrolls |
| 744 to 1279 | Margin, no sidebar | `MARGIN_GRID`: contract and notes (340); centred from 1024 (contract at most 640) |
| 1280 and up | Margin with the sidebar | `MARGIN_GRID`: sidebar 232 + 36, contract at most 624, 40 + notes 352; the contract centred from 1424 |

The landing page (`/`) scrolls in its own area from 744, as the review does (Dec 21): a viewport-tall column (`md:flex md:h-dvh md:flex-col`, as `SHELL`) whose only scroller (`[data-landing-scroll]`, `md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain`) holds `LandingHeader`, sticky at its top, and `<main>`, so the document never scrolls and nothing passes under Safari 26's translucent toolbar; on a phone the document scrolls. Read and set the landing page's scroll through that scroller where it scrolls, else `window` (the page transition does). It is one centred column, 1168 wide at most with 24px sides: the sample cards 4 in a row from 1280, six in 3 columns from 744 to 1279 (Greenhouse and Traceable the last two, `tabletOnly`, since Dec 20), one column of four on phones; the playbook as wide as the samples, two columns of five from 744, one column on phones.

`SIDE_CELL` and `NOTES_CELL` place the header's lockup and switch on the page's columns. Breakpoints are Tailwind's `md` (744), `lg` (1024) and `xl` (1280); never add another.
