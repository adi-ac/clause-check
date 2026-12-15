"use client";
// The review screen: Margin from 768 wide up (the contract is the page, each rule a note beside the
// clause it cites), Queue below that (one rule at a time, the full contract as a sheet). Picked Dec 7;
// see docs/decisions/. Both views work on one review held here, so the selected rule, decisions, Explain
// and a half-made dismissal carry over when the window crosses 768 (rotating a tablet, resizing a window).
// Queue's open contract sheet doesn't: it only exists below 768.
// The handoff to counsel (handoff.tsx; Dec 15) is held here too, built from the review's decisions: from 768 its page
// takes the review's place while the review stays mounted underneath (hidden), so going back finds it as Dana left it;
// under 768 Queue shows it as a sheet.

import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildHandoff } from "../../lib/handoff.ts";
import { HandoffContext, HandoffPage, type HandoffState } from "./handoff.tsx";
import { Margin } from "./margin.tsx";
import { Queue } from "./queue.tsx";
import { useReview, type Props } from "./shared.tsx";

const WIDE = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export default function ReviewScreen(props: Props) {
  const review = useReview(props.sample);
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
  const [open, setOpenState] = useState(false);
  const pill = useRef<HTMLButtonElement | null>(null);
  const view = useRef<HTMLDivElement>(null);
  const scrollAt = useRef(0);
  const page = open && size === "wide";
  // Opening the page hides the review (display: none), and a hidden scroller forgets its place: keep it, then put it
  // back, and focus the pill, when the page closes.
  const setOpen = useCallback((o: boolean) => {
    if (o) scrollAt.current = view.current?.querySelector("main")?.scrollTop ?? 0;
    setOpenState(o);
  }, []);
  const was = useRef(false);
  useLayoutEffect(() => {
    if (was.current && !page) {
      const main = view.current?.querySelector("main");
      if (main) main.scrollTop = scrollAt.current;
      // The review's own pill (the page's, which shares the ref, has just unmounted).
      view.current?.querySelector<HTMLElement>("[data-handoff-pill]")?.focus({ preventScroll: true });
    }
    was.current = page;
  }, [page]);
  const handoff = useMemo<HandoffState>(() => ({ h, open, setOpen, pill }), [h, open, setOpen]);

  if (size === "unknown") return null;
  return (
    <HandoffContext.Provider value={handoff}>
      <div ref={view} className={page ? "hidden" : "contents"}>
        {size === "wide" ? <Margin {...props} review={review} /> : <Queue {...props} review={review} />}
      </div>
      {page && <HandoffPage sample={props.sample} samples={props.samples} />}
    </HandoffContext.Provider>
  );
}
