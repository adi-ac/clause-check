# ClauseCheck design system

ClauseCheck is a quiet reading tool: the contract is the page, set in Drummond, and what ClauseCheck says sits beside it in Acumin, white on white, separated by space and a 1px edge, not boxes. Every value is a named role in `app/globals.css` with a light and a dark value. The rendered system, generated from the code, is `/system` (`app/system/`); this file and `docs/design/` are the same system as rules for building UI.

## Rules that apply to every change

1. **Roles only.** Color: a `--color-*` role through its utility (`bg-surface`, `text-doc-text`, `border-line`). Type: a `type-*` utility. Spacing and sizes: a named variable (`mt-(--clause-head-gap)`, `h-(--bar-h)`). Corners: `rounded-full`, `rounded-note`, `rounded-t-note-top` / `rounded-b-note-bottom` (Margin's open note), `rounded-card`, `rounded-contract`. Shadows: `shadow-card`, `shadow-note`, `shadow-seg`, `shadow-seg-tab`, `shadow-sheet`. Never a hex, `rgb()`, a Tailwind palette color (`text-gray-500`), or a one-off size (`text-[15px]`): a value that isn't a role is a decision nobody made.
2. **A new value is a new role.** Add it to the `@theme` block with a light value, and to both dark blocks (`:root[data-theme="dark"]` and the `prefers-color-scheme` copy) with the same value. Add every pair it paints to `PAIRS` in `lib/color/roles.ts`, then run `npm run color-report`: it fails on a missing dark value, the two dark blocks differing, or a pair under target.
3. **Contrast:** text |Lc| 75 and 4.5:1 on its ground; icons, rings and bars 3:1. A pair under target exists only as Adi's choice (`choice: "light"` or `"dark"` in `PAIRS`), and text keeps 4.5:1 even then. Never mark a pair as a choice yourself.
4. **The contract's words in Drummond, the tool's in Acumin.** Contract text takes `doc-*` colors and `type-clause`, `type-clause-head`, `type-section-head`, `type-ref`, `type-title`; every heading in it (clause, section, Preamble, Note) is italic, the title and the § numbers upright. Everything ClauseCheck says takes `ink`…`faint` and `type-ui`, `type-eyebrow`, `type-small`, `type-button`. Never mix: a tool label in Drummond reads as contract text.
5. **Use the component that exists.** Every component is listed in `docs/design/components.md` with its closed set of variants. An unlisted variant is a bug, not an option. Change the component, never restyle a copy.
6. **Space before containers.** Separate with the spacing roles first. Add an edge (`card-edge`) only to something that is a card, and a shadow only to something raised (an open note, a menu, the sheet). Never a box around a section of the contract.
7. **Touch.** From 744 a touch screen draws every control at its mouse size, with a 44px tap area through `tap-area`; on a phone controls are drawn at 44 (`docs/design/content-and-access.md`). Never a `pointer-coarse:` size from 744.
8. **Three widths.** Under 744 is Queue (`queue.tsx`), 744 to 1279 Margin without the sidebar, 1280 and up Margin with it. A change at one width must leave the other two pixel-identical unless the brief says otherwise. Check with a pixel compare.
9. **Words are fixed.** Decisions, dismissal reasons, row labels and states come from their constants (`DECISION_LABEL`, `DISMISS_REASONS`, `ROW_LABELS`, `BOX_WORDS`, the pipeline's labels). Never retype them.
10. **The top edge.** Safari 26 tints the status bar from the element at the top of the screen and ignores `theme-color`. Never add a fixed element with a ground at the top or bottom edge without checking Safari's tint on an iPhone; dim with a shadow from inside a sheet, as the contract sheet does. A sticky glass bar (`.app-bar`) at the top edge is a known limit (Dec 19, in the dark-theme record): there Safari's status bar follows the phone's own appearance, so with ClauseCheck's theme forced against it (phone dark, ClauseCheck Light) it's black over a white page; on System it matches. Keep the glass header; don't add layers in the safe area to fix it (it reads 0px, so they do nothing). The `theme-color` metas are written by the head script in `app/layout.tsx`, never by Next's `viewport`.
11. **The model never writes legal wording.** Suggested wording is the playbook's `standardFix`; Impact cites only the contract or the playbook.

## Where things are

| What | Where |
| --- | --- |
| Color, type, spacing and size roles | `app/globals.css` |
| Pairs and their targets | `lib/color/roles.ts` (`npm run color-report`) |
| Review screen components | `app/review/` (`shared.tsx`, `flag-box.tsx`, `margin.tsx`, `queue.tsx`, `contract-picker.tsx`, `theme-switch.tsx`, `contract-document.tsx`, `handoff.tsx`) |
| The handoff's text (the brief counsel gets, a memo: header block, numbered issues, no letter voice, no person's name) | `lib/handoff.ts` (`buildHandoff`; `test/handoff.test.ts`) |
| The landing page (`/`: the illustration (32px under the header, 24 above the heading, the line 16 under it; the samples 80 under the line, Contract Rules 100 under the samples; on a phone 16, 10, 24, 60 and 60, the `--landing-*-phone` roles), the heading (34px, upright), the sample cards with their page curl (no card 3:4: a 222px preview over the text box from 744 to 1279, the page at 0.32×, and a 264px preview from 1280; on a touch screen from 744 the page scaled with a transform, not zoom; from 744 the page's shadow 3.6% and 4.8% in light, the flap 0.22 and the box 0.18 in dark; on a phone a 200px preview, the page at 0.4×, its title 9.8px on screen, its headings 510 and § numbers 460, and in dark the page 0.22 on a 0.075 box), the read-only playbook under its title Contract Rules, `SectionTitle`) | `app/page.tsx`, `app/landing/` (`landing.tsx`, `illustration.ts`) |
| A check run from the app (`/run`, unlisted), kept in the browser; listed only on `/run`, never in the review's sidebar or picker | `app/run/`, `app/api/run/`, `lib/run/`, `lib/checks.ts` |
| The loading screen and the page transition from a landing card to the review and back (Dot Grid Ripple, the line's three steps, ChartReader's handoff; only a landing card opens it; below 744 the loader 49px and the line 20px, the `-phone` roles) | `app/transition/` (`loading-screen.tsx`, `page-transition.tsx`, `dot-grid-ripple.css`), mounted in `app/layout.tsx` beside `[data-page-root]` |
| Icons (path data, no font) | `app/review/icons.ts` |
| The system, rendered from the code | `/system` (`app/system/`, `lib/system/source.ts`) |
| Why each value is what it is | `docs/decisions/` |

## Topics

- `docs/design/type.md`: which type role for which text; the two families.
- `docs/design/color.md`: which role for which ground, text, line and state; the dark theme.
- `docs/design/space-and-surfaces.md`: spacing and size roles, radii (the concentric rule), elevation, the glass bar, layout.
- `docs/design/components.md`: every component, when to use it, its variants, examples.
- `docs/design/content-and-access.md`: voice, the fixed words, focus, tap targets, motion.

## Known exceptions (don't copy)

These predate the rules and are listed so they aren't taken as patterns: `text-[14px]` on the parties line (`contract-document.tsx`) and the phone's decision buttons (`flag-box.tsx`); `rounded-[10px]` on the tablet menu's rows (`contract-picker.tsx`); `rounded-md` on the decided line (`flag-box.tsx`). The roles `type-lede` and `type-tag` are defined but set by no component today. The `/run` page (unlisted, a tool for Adi) uses a plain table and a native radio list rather than a component.
