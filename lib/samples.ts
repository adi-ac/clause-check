// The saved runs the review screen reads. No API calls: each entry is a real
// pipeline run on disk, paired with the contract and playbook it ran against.
// The Northwind entry is the saved sample run, never northwind-expected.json.

import type { ContractDocument, PipelineOutput, Playbook } from "./pipeline/types.ts";
import playbookJson from "../data/playbook.json" with { type: "json" };
import northwindContract from "../data/northwind-msa.json" with { type: "json" };
import northwindRun from "../runs/northwind-msa.results.json" with { type: "json" };
import polytomicContract from "../data/public/polytomic-msa.json" with { type: "json" };
import polytomicRun from "../runs/public/polytomic-msa.run1.results.json" with { type: "json" };
import schematicContract from "../data/public/schematic-csa.json" with { type: "json" };
import schematicRun from "../runs/public/schematic-csa.run1.results.json" with { type: "json" };
import onePasswordContract from "../data/public/1password-saas-manager-msa.json" with { type: "json" };
import onePasswordRun from "../runs/public/1password-saas-manager-msa.run1.results.json" with { type: "json" };
import greenhouseContract from "../data/public/greenhouse-msa.json" with { type: "json" };
import traceableContract from "../data/public/traceable-msa.json" with { type: "json" };

export interface Sample {
  id: string;
  /** What the picker shows, e.g. "Try the Northwind sample". */
  label: string;
  /** Short vendor name for headers. */
  vendor: string;
  kind: "sample" | "public";
  run: PipelineOutput;
  /** The uploaded documents, in the order the run lists them. */
  documents: ContractDocument[];
}

export const playbook = playbookJson as unknown as Playbook;

const asRun = (x: unknown) => x as PipelineOutput;
const asDoc = (x: unknown) => x as ContractDocument;

export const samples: Sample[] = [
  {
    id: "northwind",
    label: "Try the Northwind sample",
    vendor: "Northwind Cloud",
    kind: "sample",
    run: asRun(northwindRun),
    documents: [asDoc(northwindContract)],
  },
  {
    id: "polytomic",
    label: "Polytomic Master Subscription Agreement",
    vendor: "Polytomic",
    kind: "public",
    run: asRun(polytomicRun),
    documents: [asDoc(polytomicContract)],
  },
  {
    id: "schematic",
    label: "Schematic Cloud Service Agreement",
    vendor: "Schematic",
    kind: "public",
    run: asRun(schematicRun),
    documents: [asDoc(schematicContract)],
  },
  {
    id: "1password",
    label: "Trelica Master Subscription Agreement",
    // 1Password SaaS Manager's agreement, named Trelica on every screen (Adi, Dec 18); the contract's text and title are its own.
    vendor: "Trelica",
    kind: "public",
    run: asRun(onePasswordRun),
    documents: [asDoc(onePasswordContract)],
  },
];

/** A contract /run can check: its id, its company and its documents. */
export interface Checkable {
  id: string;
  vendor: string;
  documents: ContractDocument[];
}

/** What /run can check (Dec 19): every sample's contract, then published agreements with no saved run yet
 *  (data/public/README.md). Greenhouse and Traceable are here until a real run of each is saved: the pipeline couldn't
 *  reach the API from the session that added them, so they're run from /run on Vercel and the run downloaded. */
export const checkable: Checkable[] = [
  ...samples.map(({ id, vendor, documents }) => ({ id, vendor, documents })),
  { id: "greenhouse", vendor: "Greenhouse", documents: [asDoc(greenhouseContract)] },
  { id: "traceable", vendor: "Traceable", documents: [asDoc(traceableContract)] },
];

export function getSample(id: string | undefined): Sample {
  return samples.find((s) => s.id === id) ?? samples[0];
}

/** "Dec 6, 2026" — the date a run was made, for labelling saved results. */
export function runDate(ranAt: string): string {
  return new Date(ranAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
