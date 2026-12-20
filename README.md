# ClauseCheck

AI contract review against a playbook: every rule ends flagged, passed or not found, with the contract's exact words, and your decisions become a brief for counsel.

**Live demo:** [adi-clausecheck.vercel.app](https://adi-clausecheck.vercel.app)

A portfolio project about designing AI work that a non-lawyer can check and hand off. ClauseCheck reads a SaaS vendor contract against ten common rules, the kind a company's outside counsel writes into a playbook. It doesn't summarize the contract or chat about it. Every rule gets a verdict, every verdict quotes the contract word for word, and every flag comes with a suggested next step that you accept or override. What you decide turns into a short brief, so counsel only reads what needs a lawyer.

![The ClauseCheck review on desktop: the Contracts sidebar with Northwind selected, the Northwind Master Subscription Agreement with the cited words in §3.2 Renewal underlined in orange, and beside it the open note for Auto-renewal term ≤ 12 months, Flagged, with its Finding, Rule and Impact.](docs/images/clausecheck-review.jpg)

## What you get from it

- **Every rule accounted for.** Each of the ten rules ends in one of three states: Flagged, Passed or Not found. A rule no clause addresses is a flag of its own, not a silent gap.
- **The contract's exact words.** Each finding quotes the clause it rests on, underlined in the contract itself. Quotes are checked against the contract in code before they're shown, and one that doesn't match is marked, never passed off as a quote.
- **What the answer depends on.** Contracts lean on documents that aren't in front of you: an Order Form, a Data Processing Agreement, an SLA. When a rule's answer could change with one of them, the note says which document and why, and a rule that passes on the contract alone but depends on a missing document is "Partially Passed".
- **A suggested next step, not a verdict.** Each flag suggests Send to counsel, I'll handle it, or Dismiss, chosen from structured facts (the state, missing documents, the standard fix), never from the AI's confidence. You can pick any of the three, and change your mind.
- **A brief counsel can act on.** The flags you send to counsel become a memo: each issue with the contract's words, why it needs a lawyer, the rule and the standard fix, followed by what you're handling, what to request from the vendor, and what was left out and why.
- **No legal wording from the AI.** The suggested fix for each rule is the playbook's own standard text. Explanations cite only the contract and the playbook.

## The interface

### The landing page

- **Sample contracts.** Four on desktop and phones, six on tablets: a fictional Northwind Cloud agreement written for the project, and published agreements from Polytomic, Schematic, Trelica (1Password SaaS Manager), Greenhouse and Traceable. Each card shows the contract's first page.
- **Contract Rules.** The ten rules, read-only, each with its clause, the rule and the counter the playbook gives for it: auto-renewal terms of 12 months or less, 60 days' notice or less, a mutual liability cap, renewal increases of 7% or less, data deleted within 30 days, no one-sided amendments, notice of new subprocessors, Net 30 or longer, New York or Delaware law, and an uptime SLA with service credits.
- **Opening a contract** goes through a short loading screen that names each step ("Finding the clauses", "Matching them to the rules", "Lining up the notes"), then fades into the review. Back returns you to the card you opened.

### Reviewing a contract on a desktop or tablet

- **The contract is the page.** It's set as a document, with section numbers and headings, and each rule is a note in the margin beside the line it's about. A rule no clause addresses sits beside the parties line at the top.
- **Notes open in place.** A collapsed note shows the rule and its state. Opening it underlines the cited words in the contract and scrolls to them only if they're out of view.
- **Inside a note:**
  - **Finding:** the state and what the contract says, in a sentence.
  - **Contract:** shown only when there's something to add, such as a quote that failed the check or other clauses it cites.
  - **Rule** and **Impact:** what the playbook requires, and what this clause means for you.
  - **Depends on:** each missing document the answer depends on, and why.
  - **Counter:** the playbook's standard fix.
  - **Suggestion:** the suggested decision and the reason for it, with the three decision buttons. Dismiss asks for a reason: "Acceptable for this vendor", "AI misread the clause" or "Covered elsewhere in the contract".
- **Decisions move you down the page.** Deciding a note opens the next one below that still needs a decision.
- **The sidebar** switches between contracts on a desktop. On tablets, a menu in the header does.

### Reviewing a contract on a phone

- **One note at a time,** as a card with the cited clause, the finding and the decision buttons fixed at the bottom. Swipe, or use the arrows, to move between notes.
- **The full contract** opens as a sheet from the bottom bar, and the contract menu switches samples.

### The counsel brief

- **Appears once you send something to counsel.** On a desktop or tablet it opens as a dialog over the review; on a phone, as a sheet.
- **One click copies it,** ready to paste into an email. Until every flag is decided, a note at the top says how many are left.

### Throughout

- Light, dark or system theme.
- Built for phones, tablets and desktops.
- Keyboard-friendly, with visible focus. Notes, menus and the brief work with a screen reader.
- Animations respect reduced-motion settings.
- Contracts are read by Claude, Anthropic's AI model. The samples open from saved runs, so they always work and never wait on the model. Your decisions stay in your browser.

## How well it reads

Each sample was checked against an answer key written by hand from the contract, covering every rule's state, the clause it cites, what it depends on and the route it implies.

- **Northwind:** three runs in a row agreed with each other and with the key on every state, route and dependency.
- **Polytomic, Schematic and Trelica:** three runs each, every rule's state and route stable across all three. Polytomic and Schematic match their keys. Trelica differs on two rules, where the model says not found and the key flags the clause that leaves the matter to the Order Form. The route agrees: both send it to counsel.
- **Greenhouse and Traceable:** one run each. Greenhouse matches its key; Traceable differs on one rule in the same way as Trelica, with the same route.

The keys, the runs and what each round of fixes changed are in [`data/public/`](data/public/README.md) and [`runs/`](runs).

## Running it locally

Built with Next.js (App Router) and TypeScript. With [Node.js](https://nodejs.org) 22.18 or later installed:

```bash
npm install
npm run dev
```

Then open http://localhost:3000. The samples work without any setup.

To run the analysis on a contract yourself, copy `.env.example` to `.env.local` and fill in the values it lists: an Anthropic API key, and an Upstash Redis store for the daily limits. Set `CLAUSECHECK_REPLAY=1` to try the flow without calling the AI. `npm run analyze` runs the pipeline on the Northwind contract, and `npm run compare -- <run.json>` lists every difference from its answer key.

Before a change goes in: `npm test`, `npm run typecheck`, `npm run color-report` (every color pair in both themes, checked for contrast) and `npm run build`.

The contract is set in Drummond and the interface in Acumin, both from Adobe Fonts. The font kit only serves the live site, so locally the app falls back to Georgia and your system's sans-serif.

How the app is designed and why is in [`BRIEF.md`](BRIEF.md), [`DESIGN.md`](DESIGN.md) and [`docs/decisions/`](docs/decisions). The design system renders itself at `/system`.

## Credits

- The published agreements belong to their vendors: Polytomic, Schematic, 1Password (Trelica), Greenhouse Software and Harness (Traceable). They're included as published, with each source link and capture date, as samples for testing the review. The Northwind Cloud agreement is fictional.
- The loading screen's Dot Grid Ripple loader is from [AI CSS Animations](https://www.aicssanimations.com).
- Icons are [Material Symbols](https://fonts.google.com/icons), under the Apache License 2.0.
