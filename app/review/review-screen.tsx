"use client";
// The review screen: Margin from 768 wide up (the contract is the page, each rule a note beside the
// clause it cites), Queue below that (one rule at a time, the full contract as a sheet). Picked Dec 7;
// see docs/decisions/. Both views work on one review held here, so the selected rule, decisions, Explain
// and a half-made dismissal carry over when the window crosses 768 (rotating a tablet, resizing a window).
// Queue's open contract sheet doesn't: it only exists below 768.

import { useSyncExternalStore } from "react";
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
  if (size === "unknown") return null;
  return size === "wide" ? <Margin {...props} review={review} /> : <Queue {...props} review={review} />;
}
