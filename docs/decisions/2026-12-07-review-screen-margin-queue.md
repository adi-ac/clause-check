# Review screen: Margin + Queue

**Decided:** Dec 7, 2026, by Adi. **Status:** built at `/review` (`app/review/`). The look is still unstyled; it's redone in the visual-system step.

## What was picked

Margin from 768 wide up, Queue below 768.

- **Margin** (768 and up): contract first. The contract is the page. Each rule is a note in the margin beside the clause it cites, and opens in place with the reason, quote check, confidence and the three decisions. Rules the contract doesn't address sit in a "Not in this contract" box above the first clause. The rule index joins as a third column from 1280 wide.
- **Queue** (below 768): one decision at a time. A single rule fills the screen with the cited clause in context. The decisions stick to the bottom of the card, and the full contract is a sheet from the bottom that you open on purpose.

Both views work on one review, held in `review-screen.tsx`. The selected rule, the decisions, Explain and a half-made dismissal all carry over when the window crosses 768. Queue's open contract sheet doesn't, because it only exists below 768. The J/K/A/D/E shortcuts work the same in both views. Queue adds O for the contract sheet.

## Why

Adi picked it for how it works, not for how it looks. BRIEF.md asks the review screen for a flag list, the cited clause highlighted in the contract, the three decisions with visible suggestions, and Explain. With width to spare, Margin keeps the contract in view and puts each flag beside the words it cites. On a phone there's no width for a margin, so Queue gives the decisions the screen one rule at a time and keeps them under the thumb. The contract stays one tap away.

## Directions tried and set aside

Twelve directions were built at `/proto/review` on Dec 6, all on the same saved runs:
- Nine were set aside that day.
- Desk was set aside with this pick on Dec 7.
- Margin and Queue live on as the two halves of the pick, not as separate screens.

Each direction's idea is quoted from its file's header comment.

| Direction | Idea | Set aside | Code |
|---|---|---|---|
| Desk | Everything at once: rule list, contract and flag detail side by side. Tabs on a phone, contract over detail on a tablet. | Dec 7, with this pick | added in 0b2e72c; responsive version in e697301; last present in d200a76 |
| Board | Routing first: rules sit in the lane they're headed to, and deciding moves the card. | Dec 6 | 3cde395 |
| Table | Scan first: one dense row per rule, which expands in place. | Dec 6 | 3cde395 |
| Memo | Output first: the page reads as the note you'd write, one sentence per rule under where it's going. | Dec 6 | fab1307 |
| Versus | Evidence first: what the playbook requires against what the contract says, with the gap between them. | Dec 6 | fab1307 |
| Map | Spatial overview: the whole contract as a strip of clause blocks, coloured by the rules that cite them. | Dec 6 | fab1307 |
| Lifecycle | Time first: rules placed on the contract's life, so you see when each risk bites. | Dec 6 | fab1307 |
| Brief | Decision first: one verdict at the top, the few sentences that need counsel under it. | Dec 6 | fab1307 |
| Inbox | Throughput first: groups by how much attention they need, with "Accept all suggestions in this group". | Dec 6 | fab1307 |
| Redline | Fix first: each flag shows the playbook's standard fix as a proposed insertion. | Dec 6 | fab1307 |

All twelve are together in fab1307 (Board and Table in their Dec 6 form). The two halves as they stood before this change are in d200a76:
- Margin with its own phone layout: markers at each clause, the open note in a bottom sheet.
- Queue with its own tablet and desktop layout: a side drawer and a footer with key hints.

Neither was used by Margin + Queue, so both are gone from `app/review/`.

## What it costs

- **Two layouts, one product.** Margin and Queue share the review state and the small pieces (`app/review/shared.tsx`). Layout, scrolling and the contract view are separate code in each. Every change to the review screen is designed, built and checked twice, and the visual system has to work in both.
- **Crossing 768 changes how the reviewer works,** from reading the contract to taking one rule at a time, even though the state carries over.
  - The scroll position doesn't carry over: Margin scrolls to the selected rule's clause, and Queue starts at the top of the card.
  - The crossing doesn't happen where you might expect. An iPad Mini is exactly 768 wide upright, so it shows Margin in both orientations. The switch happens on smaller tablets, in iPad split view and when a desktop window is resized.
- **A blank first paint.** The server can't know the width, so it renders neither view, and the page is empty until JavaScript runs. Rendering both views and hiding one with CSS isn't possible as built, because both give clauses the same element ids. A width hint sent with the request (a cookie or Client Hints) would fix this later.
- **Margin's notes sit at the top of the clause they cite, not at the cited words.** On a long clause the note and the highlight are far apart.
  - On 1Password's definitions clause (about 7,000 characters), the open note for the first flag sits about 2,000px above the highlighted words at 1280 wide, so it's off screen when the page opens.
  - Placement measures the layout in JavaScript (a layout effect plus a ResizeObserver) and reruns on every render.
- **Margin between 768 and 1279 has no rule list of its own.** The notes in contract order are the list, in a 280px column (340px from 1024 wide). The rule index only appears from 1280 wide.
- **Queue keeps the contract a tap away rather than in view.** Reading across clauses means opening the sheet.
- **Queue's progress strip doesn't scale.** It splits the width equally between rules: at 390 wide, the ten playbook rules get 37px-wide targets (44px tall). A longer playbook makes them smaller.
