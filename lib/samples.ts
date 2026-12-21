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
import greenhouseRun from "../runs/public/greenhouse-msa.run1.results.json" with { type: "json" };
import traceableContract from "../data/public/traceable-msa.json" with { type: "json" };
import traceableRun from "../runs/public/traceable-msa.run1.results.json" with { type: "json" };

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
  /** On the landing page, a card only from 744 to 1279, where the cards are 3 × 2 (Dec 20): desktop's row and the
   *  phone's column keep the first four. The review lists every sample at every width. */
  tabletOnly?: boolean;
  /** The contract's title where the lists show a shorter one (Dec 20): Trelica's drops "(version 2.0.0)" on the landing
   *  card and in the contract lists (the sidebar, the tablet header picker's menu, the phone bar's menu). The contract's
   *  own title (the review, the sheet, the landing preview's page), the brief and /run keep the document's title. */
  displayTitle?: string;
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
    displayTitle: "Master Subscription Agreement",
  },
  // Run 1 of each, from /run on the refine preview on Dec 19 (the session that added them couldn't reach the API);
  // keys approved Dec 20 (data/public/README.md). They took the tablet's two placeholder cards.
  {
    id: "greenhouse",
    label: "Greenhouse Master Subscription Agreement",
    vendor: "Greenhouse",
    kind: "public",
    run: asRun(greenhouseRun),
    documents: [asDoc(greenhouseContract)],
    tabletOnly: true,
  },
  {
    id: "traceable",
    label: "Traceable Master Subscription Agreement",
    vendor: "Traceable",
    kind: "public",
    run: asRun(traceableRun),
    documents: [asDoc(traceableContract)],
    tabletOnly: true,
  },
];

/** A contract /run can check: its id, its company and its documents. */
export interface Checkable {
  id: string;
  vendor: string;
  documents: ContractDocument[];
}

/** What /run can check (Dec 19): every sample's contract. A published agreement with no saved run yet goes after
 *  them until run 1 of it is saved and it becomes a sample (as Greenhouse and Traceable did on Dec 20). */
export const checkable: Checkable[] = samples.map(({ id, vendor, documents }) => ({ id, vendor, documents }));

/** A contract's second line in the lists and on its landing card: its display title, else its first document's title. */
export function listTitle(s: { displayTitle?: string; documents: ContractDocument[] }): string {
  return s.displayTitle ?? s.documents[0].title;
}

export function getSample(id: string | undefined): Sample {
  return samples.find((s) => s.id === id) ?? samples[0];
}

/** "Dec 6, 2026" — the date a run was made, for labelling saved results. */
export function runDate(ranAt: string): string {
  return new Date(ranAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
