# Type

Two variable fonts from Adi's Adobe Fonts kit `key4hws` (loaded in `app/layout.tsx`): **Drummond Variable** for the contract's words and the rule titles, **Acumin Variable** for everything ClauseCheck says. `font-synthesis` is off: a missing weight or italic shows rather than being faked. The kit serves localhost, production and the previews Adi has listed in it; elsewhere the roles fall back to Georgia and the system sans.

Every text takes one `type-*` utility. Its values live in the `:root` variables in `app/globals.css`. Change a value there, never with a one-off size in markup. `/system#type` renders every role with its resolved values.

## Which role

```
Is it the landing page's heading, the line under it, or a section's title?
 ├── The heading ("Contract reviews without the legalese") → type-landing-heading (Drummond 400, 34px since Dec 19, 1.12, upright), in doc-ink
 ├── The line under it → type-landing-lede (Acumin 400, 16px, 1.7), in muted
 └── A section's title ("Contract Rules", centred over the rules) → type-landing-section (Drummond 500, 24px, 1.15, -0.01em), in doc-ink
Is it the contract's words?
 ├── Yes
 │    ├── The contract's title → type-title (34px; 30px in the phone's sheet through --sheet-title-size; in a landing sample card's preview on a phone 9.8px on screen through --sample-title-phone, the page at 0.4×; there the headings are 510, --sample-head-weight-phone, and the § numbers 460, --sample-ref-weight-phone)
 │    ├── Body → type-clause (17.5px / 1.72)
 │    ├── A clause's own heading → type-clause-head (17.5px, 600 italic)
 │    ├── A run's section heading ("§14 Definitions") → type-section-head (17.5px, 600 italic, as a clause heading, since Dec 19; the § number beside it upright)
 │    └── A § number → type-ref (add type-ref-cited on the open rule's clause)
 └── No
      ├── A rule's title in Margin's open note → type-box-title (Drummond 600, 17.5px)
      ├── A rule's title as the phone note's heading → type-box-title-lg (18.97px)
      ├── The wordmark → type-wordmark (only in Lockup)
      ├── A label, or the heading of a section of the tool (the box's row labels, "Contracts", the brief sheet's "Counsel brief") → type-eyebrow
      │   (11px, 600, caps).
      ├── The handoff's subject ("Contract review: <contract>", in the dialog and the phone's sheet) →
      │   type-heading (Acumin 600, 16px). Any other bigger heading for the tool's own words: ask Adi.
      ├── The loading screen's line ("Finding the clauses"…) → type-loading-line (Drummond 400 italic at 450, 18.5px, 1.45; 20px below 744, --loading-line-size-phone), in muted:
      │   the one place the tool speaks in the contract's family (Adi's pick, Dec 20)
      ├── The handoff's info alert → type-alert (14px, 450, at --box-leading); "Copied" --tip-size 12.5px at 500
      ├── A decision button → type-button (the button sets its size)
      ├── A secondary line (the quote check outside a box row) → type-small (12px)
      └── Everything else the tool says → type-ui (14px / 1.45), inherited from the frame
```

Weights inside `type-ui`: 400 for text, `font-medium` (500) for names (a contract's company, a collapsed note's title), `font-semibold` (600) for labels and actions (the Suggestion's action, a document's name in Depends on), `font-sample-company` (550, `--font-weight-sample-company`) for the company on the landing page's sample cards, and `font-menu-chosen` (570, `--font-weight-menu-chosen`) for the chosen contract's company in the contract menus (tablet and phone). Nothing heavier.

## Leading roles

The parties line `leading-(--parties-leading)` (1.75), every value in the open box `leading-(--box-leading)` (1.7). The contract's body has its own in `type-clause`.

```tsx
// Correct (contract-document.tsx): roles for the contract's words
<h1 className="text-balance type-title text-doc-ink">{title}</h1>
<ClauseText clause={c} file={d.file} current={r} className="mt-(--clause-head-gap-solo) type-clause text-doc-text" />

// Incorrect: a one-off size and the tool's family for the contract
<h1 className="font-sans text-[32px] font-bold">{title}</h1>
```

## Rules

- Never set a contract's words in Acumin or a tool label in Drummond. The family tells the reader whose words they are.
- Never shrink the contract's 17.5px to fit a column: narrow the column instead (the measure is 88 to 91 characters at 1024 to 1440).
- Never use `type-heading`, `type-heading-lg`, `type-lede` or `type-tag` in new work without Adi: they exist but no component sets them today.
- Numbers in the tool are `tabular-nums` where they line up in a column.
- A § number inside the tool's words ("Cites §3.2 and §4.1") stays in the tool's family and size (`type-ui`, from `ref()` in `shared.tsx`). `type-ref` is for the contract's own § numbers.
