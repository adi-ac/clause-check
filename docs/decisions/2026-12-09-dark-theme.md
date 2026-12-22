# The header, the theme switch, the state icons and the dark theme

**Decided:** Dec 9, 2026, then reworked on Dec 10 after Adi disliked the first switch and dark theme. Both times it went straight into production on his brief, with no prototype round. **Status:** in production on the `brand` branch (not merged yet), with the glass bar from `/proto/nav` and the state colors re-picked later on Dec 10. The first version (a warm dark theme, a larger switch with a bordered track, the decided-flags progress in the header) is in commit db1a3cb. Its values are kept at the end of this record.

## The header (Dec 10)

- **Only the lockup and the theme switch.**
  - The decided-flags progress bar and "0 of 7 flags decided" are gone, as "Playbook: SaaS vendor · 10 rules" went on Dec 9.
  - Below 1280 there's no sidebar, so the contract select still follows the lockup there. It's the only way to change contracts in those views, so taking it out would strand them.
- **On the page's grid.** The header now sits at the top of each view's scroll area (`sticky`), so it shares the page's width whether or not a scrollbar takes space. In Margin it's laid out on Margin's own grid (`MARGIN_GRID` in `shared.tsx`, used by the page too):
  - **From 1280:** the lockup is in the sidebar's cell (`SIDE_CELL`), so its left edge is the "Contracts" heading's. The switch is in the notes' cell (`NOTES_CELL`), so its right edge is the note boxes'.
  - **From 768 to 1279:** the lockup starts on the contract column's left edge, and the switch ends on the notes column's right edge.
  - **Phones (Queue):** both sit on Queue's page padding, the card's edges.
  - **Measured:** 0px off at 1440, 1280, 1024, 768 and 390, on all four contracts, in both themes.
- **Height:** 48px with its hairline (`--header-h`). The sidebar sticks under it.
- **Ground:** the page's color (`bg-page`), white or black. It was the card surface; in light the two are the same white.

## The theme switch

**Behaviour (unchanged from Dec 9).**

- **Semantics:** a `radiogroup` labelled "Theme", each segment a `radio` with an `aria-label`.
- **Keyboard:** one tab stop. The arrow keys move and choose, and wrap; Home and End go to the ends.
- **Tooltips:** after half a second of hover with a fine pointer, at once on keyboard focus, never on touch.
- **System:** the default. It follows `prefers-color-scheme` live.
- **Light or Dark:** an override, kept in `localStorage` (`clausecheck-theme`, in try/catch). A head script in `app/layout.tsx` sets it on `<html>` as `data-theme` before first paint, so there's no flash. Picking System clears it.
- **Browser chrome:** `theme-color` follows the theme, now white or black (the page).

**Look (Dec 10).** Small, optically matched to the lockup (Crossed 17px, the wordmark 16.5px):

- **Size:** 12px icons, about the wordmark's cap height, in 20 × 22px segments on a 2px track: 24px tall and 70px wide in all.
- **The track:** no stroke, just the faint inset ground (`inset`), like the front box.
- **The chosen segment in light:** raised like the open note. It's white (`seg-on`) with the card's faint 1px edge (`seg-edge`, black 8%) and a soft shadow (`seg-shadow`, together `shadow-seg`).
- **The chosen segment in dark:** a lighter gray than the track, #2a2a2a, with no edge or shadow.
- **Icons:** the unchosen icons are `muted`, the chosen one `ink`.
- **Touch:** each segment's hit area grows to 44px tall (a `::before`), and the segments widen to 28px. (Since Dec 21 they don't widen: from 744 they're drawn as with a mouse, `docs/decisions/2026-12-21-touch-sizes.md`.)
- **Icon set:** the icons come through a `SwitchIcons` context, so `/proto/nav` can swap in Material Symbols.

## The state icons (Dec 10)

- **What replaced the dots.** The state dots are gone everywhere: the notes list, the box's Finding row, and Queue's strip (which drew bars, not dots). In their place are filled Material Symbols Rounded icons, in each state's ink (`StateIcon` in `shared.tsx`):
  - `flag` for Flagged.
  - `error` for Not found.
  - `check_circle` for Passed.
  - `check_circle_unread` for Passed, depends.
  - A quote that failed the check takes the flag.
- **Where they come from.** The path data is copied from `@material-symbols/svg-400` 0.50.0 (Apache 2.0) into `app/review/icons.ts`. There's no icon font and no new dependency.
- **Size:** `--state-icon`, 1.15em, so an icon follows the text beside it.
- **Queue's strip:** one icon per rule. A decided flag takes the decided ink, and the open rule is ringed.
- **Roles removed.** The dot and bar roles nothing paints any more (`flag`, `notfound`, `pass`, `depends`, `strip-flag`, `strip-notfound`, `progress`) are gone. The icons use the state inks, held to 3:1 as graphics; as text they already pass 4.5:1.
- **Color blindness.** Flagged and passed now differ in shape (a flag against a check in a circle), not only in hue. That settles the color-blindness item in the Paper record. Flagged and not found (flag, error) and the two passed states (check_circle, check_circle_unread) also differ in shape now, where the dots told them apart only by filled against ring.

## The dark theme, redone (Dec 10)

After ChatGPT's dark mode, which Adi looked at on Mobbin.

- **Grounds.**
  - The page and the contract are pure black, #000.
  - Everything else is neutral gray with no tint, stepping lighter for elevation instead of using shadows.
  - Cards and the open note are #1a1a1a (`surface`, oklch 0.219).
  - The inset ground (the front box, Queue's excerpt) and recessed rows are #121212 (0.183).
  - The switch's chosen segment and the suggestion's tint are #2a2a2a (0.285).
- **Lines.** Dividers are #262626 (`line`, `hairline`, `front-rule`, 0.269). Card edges are white at 10%, and the sheet's edge white at 8%.
- **Text, neutral, no warm tint (the contract's ink included).**
  - Primary text (`ink`, `doc-ink`, `mark-ink`) is #ececec.
  - Every lighter step is at the lowest lightness that keeps |Lc| 75 on every ground it sits on: `ink-2` 0.88 (#d7d7d7), `muted` 0.86, `faint` and `doc-faint` 0.85, `doc-text` 0.91.
  - **This departs from the brief's "about" values.** ChatGPT's secondary #b4b4b4 and tertiary #8f8f8f are |Lc| 55 and 38 on a #1a1a1a card, well under the text floor that holds in both themes. Holding the floor brings the three lighter steps close to primary, so hierarchy rests more on size and weight than on gray.
- **The orange, less saturated on black.** Hue 45 is kept, chroma lowered and lightness raised: `brand` and `mark-line` are oklch(0.74 0.12 45), #e99169. That's 7.2:1 on a card and 8.75:1 on the page, well over a graphic's 3:1.
  - So in dark the header's mark is this softer orange. The favicon and touch icon are files and stay the brand orange of light.
  - The dotted underline is a dim orange, oklch(0.45 0.06 45), decorative at 2.76:1 (light's is 1.94:1).
- **Status inks, softened the same way.** Hues are kept and chroma lowered: flag and not found oklch(0.86 0.06 32), passed and depends 0.85 0.07 160. That's |Lc| 76–77 on a card. The error red is 0.86 0.065 32, still on the flag's hue (the Paper record's open item).
- **Decisions.** A decision is filled in the primary ink with black text. The suggestion is outlined (`suggest-border` 0.8) on #2a2a2a.
- **Selection and focus** are in the primary ink.
- **Shadows off.** `card-shadow`, `card-shadow-near`, `sheet-shadow`, `bar-shadow`, `seg-edge` and `seg-shadow` are fully transparent.
- **The chevron** is 0.58 gray, 4.05:1 on a card.

**Checks.**

- **Color report:** all 60 pairs pass in both themes (58 before the icon roles) (`npm run color-report`). It fails on any pair under its target in either theme, a value outside sRGB, a light role with no dark value, or any difference between the two dark blocks (`[data-theme="dark"]` and the `prefers-color-scheme` copy).
- **Views:** light, dark, and System on a light and on a dark system, at 1440, 1280, 1024, 768 and 390 on all four contracts, with Queue's sheet and the front box. No overflow, a 48px header, no progress, the right theme, and the lockup and switch on their edges.

| Role | Light | Dark |
|---|---|---|
| `page` | oklch(1 0 0) | oklch(0 0 0) |
| `doc-bg` | oklch(1 0 0) | oklch(0 0 0) |
| `surface` | oklch(1 0 0) | oklch(0.219 0 0) |
| `btn-bg` | oklch(1 0 0) | oklch(0.219 0 0) |
| `inset` | oklch(0.985 0 0) | oklch(0.183 0 0) |
| `sunken` | oklch(0.952 0.001 80) | oklch(0.183 0 0) |
| `seg-on` | oklch(1 0 0) | oklch(0.285 0 0) |
| `scrim` | oklch(0.2 0.035 55 / 0.28) | oklch(0 0 0 / 0.6) |
| `ink` | oklch(0.25 0.001 80) | oklch(0.943 0 0) |
| `ink-2` | oklch(0.37 0.001 80) | oklch(0.88 0 0) |
| `muted` | oklch(0.44 0.001 80) | oklch(0.86 0 0) |
| `faint` | oklch(0.45 0.001 80) | oklch(0.85 0 0) |
| `verified` | oklch(0.37 0.001 80) | oklch(0.88 0 0) |
| `doc-ink` | oklch(0.2 0.035 55) | oklch(0.943 0 0) |
| `doc-text` | oklch(0.26 0.03 55) | oklch(0.91 0 0) |
| `doc-faint` | oklch(0.47 0.021 55) | oklch(0.85 0 0) |
| `mark-ink` | oklch(0.2 0.035 55) | oklch(0.943 0 0) |
| `mark-ink-2` | oklch(0.3 0.001 80) | oklch(0.88 0 0) |
| `brand` | oklch(0.66 0.185 45) | oklch(0.74 0.12 45) |
| `mark-line` | oklch(0.66 0.185 45) | oklch(0.74 0.12 45) |
| `mark-line-other` | oklch(0.8 0.122 45) | oklch(0.45 0.06 45) |
| `line` | oklch(0.9 0.001 80) | oklch(0.269 0 0) |
| `line-2` | oklch(0.8 0.001 80) | oklch(0.321 0 0) |
| `hairline` | oklch(0.922 0 0) | oklch(0.269 0 0) |
| `front-rule` | oklch(0.93 0 0) | oklch(0.269 0 0) |
| `btn-border` | oklch(0.78 0.001 80) | oklch(0.37 0 0) |
| `btn-border-hover` | oklch(0.35 0.035 55) | oklch(0.65 0 0) |
| `card-edge` | oklch(0 0 0 / 0.08) | oklch(1 0 0 / 0.1) |
| `sheet-edge` | oklch(0 0 0 / 0.06) | oklch(1 0 0 / 0.08) |
| `selected` | oklch(0.3 0.035 55) | oklch(0.943 0 0) |
| `focus` | oklch(0.3 0.035 55) | oklch(0.943 0 0) |
| `suggest-bg` | oklch(0.945 0.002 80) | oklch(0.285 0 0) |
| `suggest-fg` | oklch(0.16 0.035 55) | oklch(0.943 0 0) |
| `suggest-hover` | oklch(0.915 0.002 80) | oklch(0.321 0 0) |
| `suggest-border` | oklch(0.28 0.035 55) | oklch(0.8 0 0) |
| `decided-bg` | oklch(0.26 0.035 55) | oklch(0.943 0 0) |
| `decided-fg` | oklch(0.985 0.001 80) | oklch(0 0 0) |
| `flag-icon` | oklch(0.5 0.13 32) | oklch(0.74 0.12 32) |
| `notfound-icon` | oklch(0.5 0.13 32) | oklch(0.74 0.12 32) |
| `pass-icon` | oklch(0.46 0.09 160) | oklch(0.72 0.12 160) |
| `depends-icon` | oklch(0.46 0.09 160) | oklch(0.72 0.12 160) |
| `flag-ink` | oklch(0.5 0.13 32) | oklch(0.86 0.076 32) |
| `notfound-ink` | oklch(0.5 0.13 32) | oklch(0.86 0.076 32) |
| `pass-ink` | oklch(0.46 0.09 160) | oklch(0.835 0.12 160) |
| `depends-ink` | oklch(0.46 0.09 160) | oklch(0.835 0.12 160) |
| `error` | oklch(0.47 0.178 32) | oklch(0.86 0.065 32) |
| `card-shadow` | oklch(0 0 0 / 0.05) | oklch(0 0 0 / 0) |
| `card-shadow-near` | oklch(0 0 0 / 0.04) | oklch(0 0 0 / 0) |
| `sheet-shadow` | oklch(0 0 0 / 0.2) | oklch(0 0 0 / 0) |
| `bar-shadow` | oklch(0 0 0 / 0.25) | oklch(0 0 0 / 0) |
| `seg-edge` | oklch(0 0 0 / 0.08) | oklch(0 0 0 / 0) |
| `seg-shadow` | oklch(0 0 0 / 0.08) | oklch(0 0 0 / 0) |
| `chevron` | oklch(0.64 0 0) | oklch(0.58 0 0) |

## The glass bar (Dec 10, /proto/nav)

Adi's pick from `/proto/nav` (on the real screen behind a picker and a Tune panel; the prototype is in commit 1b29ce1, now deleted): **Glass bar**, with today's line icons in the switch. (Since Dec 11 the switch's icons are Material Symbols Rounded outlined at weight 600 at every width: `docs/decisions/2026-12-11-mobile.md`.)

- **What it is.** The header (`.app-bar` in `app/globals.css`) has no ground and no hairline of its own. A layer behind its content reaches 48px below it (`--nav-fade`). That layer carries the page's color (white, black in dark) at 100% at the top (`--nav-top`), fading to nothing, over a 40px backdrop blur (`--nav-blur`) that fades out with it through a mask. What scrolls under the bar blends into the blur.
- **Reduce transparency.** With `prefers-reduced-transparency: reduce`, the bar is solid in the page's color with a 1px hairline (`line`, drawn as an inset shadow so the bar stays 48px). Checked by emulating the media feature.
- **Set aside:** Material Symbols Rounded switch icons (outlined `desktop_windows`, `light_mode`, `dark_mode`), and today's solid bar with its hairline. The `SwitchIcons` context stays in `theme-switch.tsx` for now; nothing in production sets it.
- **Cost: the fade reaches the page at rest.** It runs 48px below the bar, so the first lines under the header sit in the fade even before anything scrolls: the "Contracts" heading and the top of Queue's strip. At rest that's a faint wash and a little blur.
- **Cost: a 40px blur is heavy to draw.** On a slow machine, scrolling under it may cost frames.

## The state colors in dark, and the two-tone Passed, depends (Dec 10)

- **Icons and labels split.** Each state now has an icon color (`flag-icon`, `notfound-icon`, `pass-icon`, `depends-icon`) apart from its ink, which colors the label (Finding row: "Flagged"). In light the two are the same values.
- **Why in dark.** Adi found the dark inks washed out next to the orange, oklch(0.74 0.12 45). So the icons are re-picked to its intensity, chroma 0.12 on their own hues:
  - Flagged and not found: oklch(0.74 0.12 32), |Lc| 53 and 7.2:1 on a card.
  - Passed and depends: 0.72 0.12 160, |Lc| 55 and 7.4:1.
  - The orange is |Lc| 54 on a card.
- **The labels stay at the text floor.** Text needs |Lc| 75 on a card, which takes L 0.86 at hue 32. There sRGB holds only 0.076 chroma, so Flagged and Not found text is oklch(0.86 0.076 32). Passed text is 0.835 0.12 160, the full 0.12.
- **Passed, depends is two-tone in both themes.** `check_circle_unread` is split into the ring and check (`DEPENDS_RING`, in the passed color) and its dot (`DEPENDS_DOT`, in the Flagged red, `flag-icon`). The dot says "something still open" in the flag's color. The dot is held to 3:1 as a graphic on a card and on the page (6.4:1 light, 7.2:1 and 8.7:1 dark).
  - In Queue's strip a recolored icon (a decided flag) is one color throughout. A Passed, depends rule isn't a flag, so it keeps its two tones there.
- **Cost: the Flagged red and the brand orange sit 13° apart at the same lightness and chroma in dark.** A flag icon and the cited-words underline are close in color. The shapes differ, and the underline is a line, not a mark.

## The header's scale, the switch and the icon gaps (Dec 10, /proto/head)

Adi's pick from `/proto/head` (on the real screen behind a picker and a Tune panel; the prototype is in commit ea0a6c0, now deleted): **scale 1.15**, with the switch's icons left at its own default before the scale.

| What | Was | Now | In the code |
|---|---|---|---|
| The mark | 17px tall, 24.4 wide | **19.55px tall, 28.02 wide** | `--logo-mark-size` |
| The wordmark | 16.5px | **18.97px** | `--wordmark-size` |
| Mark to wordmark | 6px | **6.9px** | `--logo-gap` |
| The switch's icons | 12px | **13.22px** | `--switch-icon` |
| Around each icon | 4px | **5.75px** (segments 26.73 × 24.73) | `--switch-pad` |
| The switch's track | 2px | **2.3px** (the switch 84.78 × 29.33) | `--switch-track` |
| State icon to label, the open box's Finding row | 6px | **4.5px; 4px for Flagged** | `--state-gap-box`, `--state-gap-box-flag` |
| State icon to label, the collapsed notes | 8px | 8px (unchanged) | `--state-gap-note` |

- **Flagged takes 4px, the other states 4.5.** That's Adi's decision on top of his pick: the flag's ink sits further from its label than the round icons' does.
- **The header stays 48px.** The switch now takes 29.33px of it.
- **The dark labels take their icon's color (Adi's choice).** In dark, the open box's state labels ("Flagged", "Not found", "Passed", "Passed, depends"; the inks color nothing else) take exactly their icon's color: oklch(0.74 0.12 32) for Flagged and Not found, 0.72 0.12 160 for the passed states. They hold 7.2–7.4:1 but fall to |Lc| 53–55, under the text floor of 75. The color report prints them as his choice (≈) and doesn't fail on them, as long as they keep 4.5:1. In light the labels are unchanged.
- **Cost: the dark labels are easier to read past.** At |Lc| 53–55 they're well under the floor for 14px text, and secondary in weight to the white text beside them.
- **Cost: the phone header is tighter still.** The larger lockup and switch leave the contract select less room at 390.

## Vivid light icons, the switch's spacing and square segments, the header's top space (Dec 10, /proto/head2)

Adi's picks from `/proto/head2` (on the real screen behind a picker and a Tune panel; the prototype is in commit f5af4a8, now deleted):

| What | Was | Now | In the code |
|---|---|---|---|
| Light state icons, Flagged and Not found | oklch(0.5 0.13 32), the ink | **oklch(0.6 0.18 32)**, 4.29:1 on white | `flag-icon`, `notfound-icon` |
| Light state icons, Passed and Passed, depends | oklch(0.46 0.09 160), the ink | **oklch(0.6 0.136 160)**, 3.70:1 | `pass-icon`, `depends-icon` |
| Light state labels (the open box) | the inks | unchanged: oklch(0.5 0.13 32), 0.46 0.09 160 | `*-ink` |
| Between the switch's segments | 0 | **1px** | `--switch-gap` |
| Extra width on each segment | 0 | 0 | `--switch-widen` |
| The chosen segment's edge, light | black 8% | **black 5%** | `--color-seg-edge` |
| The chosen segment's shadow, light | black 8% | **black 4%** | `--color-seg-shadow` |
| Space above the header's row | 0 | **12px** (the bar 60px) | `--header-pad-top` |

- **The vivid icons** are at about the orange's chroma, 0.18. At hue 160 that light, sRGB holds only 0.136. They sit near the orange's lightness. The color report holds them to 3:1 as graphics. The labels beside them stay the inks, which pass as text.
- **The sidebar** sticks under the taller bar (`--header-h` + `--header-pad-top`). The glass fade below the bar is unchanged at 48px.
- **Square segments (Adi's decision on top of his picks).** Each segment is now a perfect square, so the chosen segment's pill is a circle. It was 26.73 × 24.73; the 2px of extra width is gone and the padding goes from 5.75 to 6.25px. That gives each segment **25.72 × 25.72px**: the 13.22px icon with 6.25px around it. The switch is **83.76 × 30.32px**, against 84.78 × 29.33 before, about the same size: 1px narrower and 1px taller.

## What it costs

- **Dark is still unpicked by Adi.** These values come from his brief and the contrast floors, not from a round.
- **The gray steps are compressed in dark.** See above.
- **The switch is small.** At 20 × 22px a segment is under WCAG 2.2's 24px minimum on a fine pointer. On touch it grows to 28 × 44px.
- **The chosen segment barely differs from its track** (1.04:1 in light, 1.30:1 in dark). The chosen state shows through the raised segment's edge and shadow in light, the lighter gray in dark, and the icon's ink against muted. It's below a graphic's 3:1 as a fill; the color report prints it as decorative.
- **The dark mark isn't the favicon's orange.** Header and favicon differ in dark.
- **The phone header is tight.** The contract select shows "Try the Northwin…".
- **The decided count is gone from the header.** Queue's strip still marks decided flags (the icon in the decided ink, and its label), and the all-decided summary still appears. Margin has no count until the handoff.

## The first version (Dec 9, db1a3cb)

A warm dark theme: a dark warm ground oklch(0.2 0.008 55) for the page and the contract, cards a step lighter (0.235 0.006 60), the graphite and the contract's ink mirrored, the brand orange unchanged, statuses at L 0.84–0.86, decisions filled in light ink, a white-10% card edge and near-invisible shadows. The switch was three 28px pills in a bordered track, the chosen one filled in ink. Adi disliked both.

## The switch's chosen segment in dark (Dec 10, branch `button`)

- **Picked (Adi, from `/proto/seg`; the prototype is in commit 820de8f, now deleted):** in dark the chosen segment takes the collapsed notes' and the contract picker's fill, `seg-on` oklch(0.219 0 0), the same value as `surface` (was 0.285, a lighter gray), and a 1px stroke of white at 0.1, the card edge's, drawn inward (`seg-stroke` in an inset shadow in `--shadow-seg`; transparent in light), so the circle keeps its size (25.72px, 29.09 from 768 to 1279). Light unchanged. The slider's other strengths (0 to 0.5) were set aside.
- **Contrast** (the color report): the chosen icon on the new fill 14.69:1, Lc 94 (held to 3:1 as a graphic; was 12.15:1 on 0.285). The fill against the track (inset, 0.183) is 1.08:1 (was 1.30:1); the stroke against the track 1.44:1. So in dark the chosen segment reads by its stroke and its brighter icon (the others are `muted`), not by its fill; the fill only matches the pills'.
- **Then its own gray (Adi, from `/proto/seg2`; the prototype is in commit 072f327, now deleted):** the chosen segment's fill in dark is oklch(0.245 0 0), #202020, a value of its own, no longer the pills' 0.219. The track stays 0.183 and the stroke white at 0.1. The chosen icon on it is 13.73:1; the segment against the track 1.15:1 (was 1.08); the stroke against the track 1.56:1 (was 1.44).

## The status bar follows ClauseCheck's theme (Dec 18)

Adi's iPhone (Safari, ClauseCheck on Light, the phone possibly in dark mode): the landing page's status bar was black; after opening a contract, the review's was a light gray; back on the landing page it stayed gray, and the header's switch looked dimmed for a moment.

**What the code did:**

- **`theme-color` followed the phone, not ClauseCheck.** Next's `viewport.themeColor` sent two metas keyed to `prefers-color-scheme` (white, black). The head script set `data-theme` but left them alone, so with Light kept and the phone dark, the dark meta (black) held until the switch hydrated and repointed them. In WebKit with JS blocked: `#ffffff` and `#000000`, the dark one active.
- **Safari 26 ignores `theme-color` anyway.** It tints the status bar from what touches the top edge: a fixed or sticky element there, else the page's own ground, and re-samples only when that element changes (developer reports and WebKit bugs; no Apple documentation). On the landing page the element at the edge is the sticky glass header (`.app-bar`), whose own background is transparent (the glass is a layer behind it): nothing solid to sample. On the review on a phone nothing fixed or sticky touches the top, and `html` and `body` are the page's white, so the gray there isn't explained by anything WebKit exposes; WebKit bug reports describe Safari 26.2 replacing the status bar with a shadow based on the page's color after a navigation, and not re-tinting when the page comes back.
- **The switch rendered System as chosen until it hydrated.** Its state starts at System on the server and reads the kept choice after mount, so for a moment the pill sat on System and the chosen icon looked dimmed.
- **Not the cause:** the view transition (only on a theme switch, not on navigation); the contract and brief sheets (hidden while closed, their tops 70px below the edge, their dimming a shadow from inside the sheet); `html` and `body` (both `--color-page`, which follows `data-theme`). Links between `/` and `/review` are plain `<a>`, full page loads.

**The fix:**

- **`EdgeTint`** (`app/edge-tint.tsx`, in the root layout, on every page): a strip fixed at the top edge, full width, `bg-page`, as tall as the safe area above the page (at least 1px), above everything (z 100), taking no taps. It's the page's own color where the page already is (the glass header's top is the page at 100%; Queue's header pads by the safe area on the page's ground), so nothing changes on screen: tablet and desktop are pixel-identical but for the top row in Chromium light, which the blur had darkened by one level of 255. It's mounted afresh, a new element, whenever the theme changes (the switch fires `clausecheck-theme`; on System, the phone's own change) and when a page comes back from the back-forward cache, so Safari samples it again.
- **`theme-color` follows `data-theme`:** `viewport.themeColor` is gone; the head script in `app/layout.tsx` writes the two metas itself, before first paint, each set to the kept theme's ground when there is one (System keeps them keyed to the phone's scheme). React never sees them, so it doesn't re-add one it would think changed (it did, a third meta, when they were JSX). The switch still rewrites them on every change.
- **The switch shows the kept choice from the first paint:** the pill's place and the ink icons' clip come from `--theme-at` on `<html>` (0 System, 1 Light, 2 Dark, from `data-theme`, in `globals.css` outside the theme blocks), not from React's state. With JS blocked in WebKit, Light kept: the pill on Light, the metas white, the strip white.

**Checked in WebKit (Playwright), at 390:** with the phone dark and Light kept, the phone light and Dark kept, and System, on `/`, then `/review`, then back: the metas and the strip are the kept theme's ground throughout, a switch mounts a new strip in the new theme's ground, and the pill sits on the kept choice before and after hydration. **Not reproducible here:** Safari's status bar itself (Playwright's WebKit has no browser chrome), so whether Safari 26 now tints from the strip needs Adi's iPhone, on `/`, `/review` and back, in Light, Dark and System, with the phone in either mode.

## The landing header is solid on a phone; EdgeTint is gone (Dec 19)

Adi's recording on his iPhone (Safari 26, the phone in dark mode, ClauseCheck on Light, the `refine` preview at 65c2604), measured pixel by pixel: on the landing page the status bar was pure black (0, 0, 0) on first load and again after coming back from a contract; on the review it was white (254, 254, 254) throughout. So `EdgeTint`, the 1px strip at the top edge, fixed nothing: it was on both pages, and the landing page stayed black. It's removed (`app/edge-tint.tsx`, its place in the root layout and the switch's event).

**The cause:** the one difference at the top edge between the two pages on a phone. The review's header (Queue's) is solid on the page's ground; the landing page's was the sticky glass bar (`.app-bar`), whose own background is transparent (its glass is a layer behind it), so Safari had no ground to take and fell back to black. `color-scheme` wasn't it: on `<html>` it already follows the chosen theme from the first paint (in WebKit with JS blocked: `light` with Light kept on a dark phone, `dark` with Dark kept on a light one, and the phone's own with System), as do `html`'s and `body`'s grounds.

**The fix:** below 768 the landing page's header is solid on the page's ground, as Queue's is: `.app-bar-solid-phone` in `globals.css` (the page's color, no glass layer, no hairline, also under Reduce transparency), still sticky, its top padding taking the safe area as Queue's does. From 768 it's the glass bar as before. Kept from Dec 18: the head script writes the `theme-color` metas (for browsers that still read them), and the switch shows the kept choice from the first paint.

**Checked:** tablet and desktop pixel-identical (Chromium and WebKit at 1440, 1024 and 768, both themes; `/` and `/review`); on a phone the landing header's computed ground is the page's in both themes. Safari's status bar itself needs Adi's iPhone again: `/`, a contract and back, in Light, Dark and System, the phone in either mode.

## Reverted: the glass header stays on phones; /proto/statusbar (Dec 19)

Adi wants the see-through glass header on the landing page on phones too, so the solid phone header above (86da063) is reverted; `EdgeTint` stays gone. The goal is unchanged: the status bar white in Light and black in Dark (ClauseCheck's theme, whatever the phone's), on the landing page and the review, on first load, after a theme switch and after going back.

Since Safari's tint can't be reproduced off a real iPhone, `/proto/statusbar` (unlisted, noindex) is the real landing page with the glass header and one fix at a time, chosen by `?v=` from a row of links under the header (plain links, a fresh load each):

- **control:** today's page, no fix.
- **a:** a fixed layer exactly the safe area's height (`env(safe-area-inset-top)`) at the top edge, a plain `bg-page` background-color, under the glass bar's content.
- **b:** the glass bar's own top: a `::after` of plain `bg-page` over the safe area, the glass layer starting below it.
- **c:** `html` and `body` a plain `background-color` of `bg-page`, `color-scheme` matching `data-theme`, and nothing fixed or sticky at the top (the header scrolls away), to see what Safari falls back to.
- **d:** a fixed layer the safe area's height plus 1px, plain `bg-page`, above everything, the bar's blur below it.

The row also shows what the page measures: the safe area's top, the theme, `color-scheme` and the page's ground. In WebKit off an iPhone the safe area's top is 0px; if Safari on the iPhone reports 0 too, **a** is 0px tall, **b** is the control, and **d** is the 1px strip that didn't work as `EdgeTint`, which itself says what Safari needs.

## /proto/statusbar, round 2 (Dec 19): a probe and isolating variants

Adi's result from round 1 (Safari 26, the phone dark, ClauseCheck Light): **a** and **d** showed the status bar white for about 0.25–0.5s after each page load, then black for good, again after each navigation. So the first paint was right and something a moment later changed what Safari samples.

**The probe** (`app/proto/statusbar/probe.ts`, an inline script first in the body, so it runs before React; shown by `log.tsx`) logs, in ms since navigation start: every change to `<html>`'s attributes; `<head>`'s `theme-color` metas added, removed or rewritten; elements added to `<body>`; DOMContentLoaded, load, fonts, the first scrolls, pageshow; and at 0, 100, 250, 500, 1000 and 2000ms (again after a back-forward restore) the computed grounds of `html` and `body`, scrollY, and `elementsFromPoint` at the top edge (left, centre, right) and 1px under the safe area.

**What it shows in WebKit off an iPhone** (390, the phone dark, Light kept), at hydration (about 0.65–0.85s there; sooner on an iPhone is likely): ThemeSwitch's first effect (`applyTheme`) rewrites `data-theme` (light → light) and both `theme-color` metas (same values), and Next adds its route announcer and a `div` to `<body>`. Nothing else changes: the grounds stay the page's, nothing mounts at the top edge, the font kit (a stylesheet, not the script embed) adds no classes. And `elementsFromPoint` never finds d's layer, because it has `pointer-events: none` (so did `EdgeTint`, and so did a's layer): hit-testing skips such elements, and Safari's edge sampling may too.

**Isolating variants**, each d plus one thing taken away or changed:

- **e:** no Adobe Fonts kit (the probe disables its stylesheet before first paint; removing its `<link>` from `<head>` instead broke React's hydration of the document, which re-rendered `<html>` without `data-theme` and dropped the metas, so it doesn't).
- **f:** no theme switch rendered (no `applyTheme` at hydration).
- **g:** the header not sticky.
- **h:** no glass on the header (no blur layer; transparent).
- **i:** the `theme-color` metas never touched after the head script (the probe freezes their content; the two writes at hydration are blocked and logged).
- **j:** d's layer hit-testable (no `pointer-events: none`), 1px tall.

## /proto/statusbar, round 3 (Dec 19): the backdrop filter off the top edge

Adi's result from round 2 (his recording, frame by frame; the phone dark, ClauseCheck Light): the status bar was white only in **g** (header not sticky), **h** (no glass layer) and **c** (nothing sticky at the top); black in control, a, b, d, e, i and j; f was inconclusive (no switch, so the page went dark). The readout showed the safe area's top at 0px (the page has no `viewport-fit=cover`), so a and d's layers were 0px and 1px tall and never really there. So Safari 26 turns the status bar black when a sticky element at the top edge carries the glass layer (`.app-bar::before`, a backdrop blur under a mask); fonts, the `theme-color` metas and hit-testing don't matter.

Adi keeps the glass header. Round 3 keeps it sticky and glass and keeps the backdrop filter off the top edge, each variant alone on today's page, with N (`?n=` 1, 4 or 12, `--header-pad-top`) px at the top in the page's plain color. The bar's top is already the page's color at 100% (`--nav-top`), so the look shouldn't change; in WebKit and Chromium at 390 and 1280, both themes, scrolled so the samples pass under the glass, k, l and m differ from today's by at most 2 levels of 255 in Chromium (the blur near the layer's top edge samples a little differently), N 1, 4 and 12 alike, and in WebKit (which in Playwright draws no backdrop blur) only in the top N px, now fully solid where today's gradient is 89–100% there; n (no blur) differs by up to 108, as expected.

- **k:** the glass layer starts N px down (its gradient drawn as tall as today's and shifted up N px, so the slope is unchanged; the mask's fade is its last 48px either way); above it a `::after` strip of plain `background-color`, no filter, no mask.
- **l:** the strip is the header's own box: a `border-top` of N px in the page's color, its top padding N px less so nothing moves; the glass layer starts at the padding box, N px down. (A `background-color` can't be limited to the top N px without a gradient image, so the border stands in for it.)
- **m:** the whole glass layer (gradient, blur and mask) on a fixed layer (`.sb-blur`, z 29, under the header) from N px down to where today's ends; the sticky header has no glass layer and no filter, only the N px strip as in k. (A blur alone on the fixed layer under the header's own masked gradient blends differently in the fade, so both moved.)
- **n** (a diagnostic): today's header with no backdrop filter at all, the gradient and mask kept; whether the filter alone turns the status bar black (h took the whole layer away).

## The landing page's status bar: a known limit (Dec 19)

Adi conceded after round 3. The glass header stays as it is at every width (`LandingHeader`, `.app-bar`, sticky at the top). On Safari 26 the status bar over it follows the phone's own appearance when ClauseCheck's theme is forced against it: with the phone dark and ClauseCheck on Light it's black over the white page (and, by the same rule, white over the black page the other way round). On System, which most visitors keep, the theme is the phone's and the status bar matches.

What the three rounds on Adi's iPhone showed:

- The status bar was white only with no glass layer (h), a header that isn't sticky (g), or nothing sticky at the top (c). Everything else stayed black: today's page, solid layers at the edge (a, b, d, j), no font kit (e), the `theme-color` metas never rewritten (i).
- n (no backdrop filter, the gradient and its mask kept) was still black, so the glass bar's fade layer itself (`.app-bar::before` on a sticky element at the top edge) triggers it, not the blur.
- The safe area reads 0px (the page has no `viewport-fit=cover`), so layers placed in it are 0px tall and do nothing; that's why a and d, and `EdgeTint` before them, never helped.
- Fonts, the `theme-color` metas and hit-testing (`pointer-events: none`) don't matter.

The fixes that work (a solid header on a phone, 86da063, reverted; no glass; a header that scrolls away) all give up the glass header, which Adi keeps.

The review on a phone is right and unchanged: Queue's header is solid on the page's ground, and Adi's recording measures its status bar at 254/255 in Light, the page's white.

`/proto/statusbar` is deleted; its code is set aside in afbf962 (round 1), 360c8ee (round 2: the probe and log, e–j) and 7dc0475 (round 3: k–n). Nothing it added is left in the app. The head script's `theme-color` metas (written by `app/layout.tsx`, following `data-theme`) and `--theme-at` stay as they are.
