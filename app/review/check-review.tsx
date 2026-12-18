"use client";
// The review of a check run from the app (Dec 18, /run): /review?run=u-… reads the check from this browser (lib/checks.ts)
// and gives the review screen the same props a saved sample gives. A check this browser doesn't hold says so.
import { useEffect, useState } from "react";
import { checkedLabel, getCheck, type Check } from "../../lib/checks.ts";
import type { Playbook } from "../../lib/pipeline/types.ts";
import ReviewScreen from "./review-screen.tsx";
import { SHORT, type Props } from "./shared.tsx";

export const CHECK_WORDS = { missing: "This check isn’t in this browser. Checks run from the app are kept only in the browser that ran them.", home: "Back to ClauseCheck" };

export function CheckReview({ id, samples, vendors, playbook }: { id: string; samples: Props["samples"]; vendors: Record<string, string>; playbook: Playbook }) {
  const [check, setCheck] = useState<Check | null | undefined>(undefined);
  useEffect(() => {
    getCheck(id).then((c) => setCheck(c ?? null), () => setCheck(null));
  }, [id]);
  if (check === undefined) return null;
  if (check === null)
    return (
      <main className="mx-auto max-w-xl px-6 py-16 type-ui text-ink">
        <p>{CHECK_WORDS.missing}</p>
        <a href="/" className="mt-4 inline-block font-medium underline underline-offset-4">{CHECK_WORDS.home}</a>
      </main>
    );
  return (
    <ReviewScreen
      key={check.id}
      // Named as its sample is (Dec 18): a check saved before then has the parties line's name ("Trelica").
      sample={{ id: check.id, label: SHORT[check.sampleId] ?? vendors[check.sampleId] ?? check.vendor, vendor: vendors[check.sampleId] ?? check.vendor, kind: "check", run: check.run, documents: check.documents, ranLabel: checkedLabel(check.savedAt) }}
      samples={samples}
      playbook={playbook}
    />
  );
}
