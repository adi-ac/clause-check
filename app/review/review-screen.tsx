"use client";
// The review screen: Margin from 768 wide up (the contract is the page, each rule a note beside the
// clause it cites), Queue below that (one rule at a time, the full contract as a sheet). Picked Dec 7;
// see docs/decisions/. Both views work on one review held here, so the selected rule, decisions, Explain
// and a half-made dismissal carry over when the window crosses 768 (rotating a tablet, resizing a window).
// Queue's open contract sheet doesn't: it only exists below 768.
// The handoff to counsel (handoff.tsx) is held here too, built from the review's decisions: from 768 a dialog over the
// review (Dec 16), the review inert behind it; under 768 Queue shows it as a sheet.

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { checkListItem, decisionsKey, listChecks } from "../../lib/checks.ts";
import { buildHandoff } from "../../lib/handoff.ts";
import { HandoffContext, HandoffDialog, type HandoffState } from "./handoff.tsx";
import { Margin } from "./margin.tsx";
import { Queue } from "./queue.tsx";
import { SHORT, useReview, type Props } from "./shared.tsx";

const WIDE = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export default function ReviewScreen(base: Props) {
  // Checks run from the app (Dec 18, lib/checks.ts) are listed after the samples, as "Your checks", read from this
  // browser once it has rendered; a check's decisions are kept in this browser too.
  const [checks, setChecks] = useState<Props["samples"]>([]);
  useEffect(() => {
    listChecks().then((all) => setChecks(all.map((c) => checkListItem(c, SHORT[c.sampleId] ?? c.vendor))), () => setChecks([]));
  }, []);
  const props = useMemo<Props>(() => ({ ...base, samples: [...base.samples, ...checks.filter((c) => !base.samples.some((s) => s.id === c.id))] }), [base, checks]);
  const review = useReview(props.sample, props.sample.kind === "check" ? decisionsKey(props.sample.id) : undefined);
  // The server can't know the width, so it renders neither view: no Margin flashing on a phone first.
  const size = useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(WIDE).matches ? "wide" : "narrow"),
    () => "unknown",
  );

  // The handoff: built from the decisions as they are, dated when the review opened.
  const [prepared] = useState(() => new Date());
  const h = useMemo(
    () => buildHandoff({ run: props.sample.run, documents: props.sample.documents, playbook: props.playbook, vendor: props.sample.vendor, decisions: review.decisions, prepared }),
    [props.sample, props.playbook, review.decisions, prepared],
  );
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLButtonElement | null>(null);
  // The pill (and on a phone the bar's mail button) shows once "Send to counsel" is chosen on any note (Dec 17).
  const sent = Object.values(review.decisions).some((d) => d.kind === "counsel");
  const handoff = useMemo<HandoffState>(() => ({ h, open, setOpen, sent, pill }), [h, open, sent]);

  if (size === "unknown") return null;
  const wide = size === "wide";
  return (
    <HandoffContext.Provider value={handoff}>
      <div className="contents" inert={(wide && open) || undefined}>
        {wide ? <Margin {...props} review={review} /> : <Queue {...props} review={review} />}
      </div>
      {wide && <HandoffDialog />}
    </HandoffContext.Provider>
  );
}
