import type { ContractDocument, ContractSet, MissingDocument } from "./types.ts";

// Documents a contract refers to by name. Plain on purpose: a pattern list, not a model.
//
// Three shapes of reference:
//   - numbered attachments: "Exhibit B", "Schedules 1 and 2", "Appendix A";
//   - named contract documents, which a contract may spell out or abbreviate:
//     "Data Processing Agreement" or "DPA", "Service Level Agreement" or "SLA";
//   - policies named as a capitalised defined term: "Security Policy", "Acceptable Use Policy".
// Each is listed under the name the contract itself uses most, so the reviewer sees its words.

const NUMBERED_KINDS = "Exhibit|Schedule|Appendix|Annex|Attachment|Addendum";
const ID = String.raw`(?:[A-Z]{1,2}|\d{1,2})\b`;
// "Exhibit B", "Exhibits B and C", "Schedules 1, 2 and 3". Kind and ids are case-sensitive.
const NUMBERED = new RegExp(String.raw`\b(${NUMBERED_KINDS})s?\s+(${ID}(?:\s*(?:,|and|&|or)\s*${ID})*)`, "g");

/** Named contract documents. `forms` lists every spelling; each match is shown in its singular form. */
const NAMED: { kind: string; forms: RegExp; singular: (s: string) => string }[] = [
  { kind: "Order Form", forms: /\bOrder Forms?\b/g, singular: () => "Order Form" },
  { kind: "Cover Page", forms: /\bCover Pages?\b/g, singular: () => "Cover Page" },
  {
    kind: "Statement of Work",
    forms: /\bStatements? of Work\b|\bSOWs?\b/g,
    singular: (s) => (s.startsWith("S") && s.length <= 4 ? "SOW" : "Statement of Work"),
  },
  {
    kind: "Data Processing Agreement",
    forms: /\bData Processing (?:Agreement|Addendum)s?\b|\bDPAs?\b/g,
    singular: (s) => s.replace(/s$/, ""),
  },
  {
    kind: "Service Level Agreement",
    forms: /\bService Level (?:Agreement|Addendum)s?\b|\bSLAs?\b/g,
    singular: (s) => s.replace(/s$/, ""),
  },
  {
    kind: "Business Associate Agreement",
    forms: /\bBusiness Associate (?:Agreement|Addendum)s?\b|\bBAAs?\b/g,
    singular: (s) => s.replace(/s$/, ""),
  },
];

// "Security Policy", "Acceptable Use Policy": one to three capitalised words, then Policy.
const POLICY = /\b((?:[A-Z][a-z]+ ){1,3})Policy\b/g;
// Words that start a sentence or point at a policy without naming it ("The Policy", "Its Privacy Policy").
const NOT_A_NAME = new Set(["The", "This", "That", "Such", "Its", "Their", "Our", "Your", "Any", "Each", "Every", "A", "An"]);

interface Reference {
  /** Groups the spellings of one document: "Data Processing Agreement" and "DPA" are one. */
  key: string;
  /** The words as the contract writes them, singular. */
  name: string;
  /** True when the upload counts as containing it. */
  isIn: (set: ContractSet) => boolean;
}

function referencesIn(text: string): Reference[] {
  const refs: Reference[] = [];

  for (const m of text.matchAll(NUMBERED)) {
    for (const id of m[2].split(/\s*(?:,|and|&|or)\s*/).filter(Boolean)) {
      const name = `${m[1]} ${id}`;
      refs.push({ key: name, name, isIn: (set) => numberedIsIn(set, name) });
    }
  }

  for (const n of NAMED) {
    for (const m of text.matchAll(n.forms)) {
      refs.push({ key: n.kind, name: n.singular(m[0]), isIn: (set) => namedIsIn(set, n.forms) });
    }
  }

  for (const m of text.matchAll(POLICY)) {
    const words = m[1].trim().split(" ");
    while (words.length && NOT_A_NAME.has(words[0])) words.shift();
    if (!words.length) continue;
    const name = `${words.join(" ")} Policy`;
    const own = new RegExp(String.raw`\b${name}\b`);
    refs.push({ key: name, name, isIn: (set) => namedIsIn(set, own) });
  }
  return refs;
}

function label(doc: ContractDocument): string {
  return `${doc.title} ${doc.file.replace(/[_-]+/g, " ")}`;
}

/** A named document is in the upload when an uploaded document's title or file name names it. */
function namedIsIn(set: ContractSet, forms: RegExp): boolean {
  const re = new RegExp(forms.source, forms.flags.replace("g", ""));
  return set.documents.some((d) => re.test(label(d)));
}

/**
 * A numbered attachment is in the upload when a document's title or file name names it, or when
 * clauses are headed with its name ("Schedule 1: Definitions"): its text came in with the agreement.
 */
function numberedIsIn(set: ContractSet, name: string): boolean {
  const [kind, id] = name.split(" ");
  const inLabel = new RegExp(String.raw`\b${kind}s?\s+${id}\b`, "i");
  const startsHeading = new RegExp(String.raw`^${kind}\s+${id}(?![A-Za-z0-9])`, "i");
  return set.documents.some((d) => inLabel.test(label(d)) || d.clauses.some((c) => startsHeading.test(c.heading.trim())));
}

/** List documents mentioned in the contract set that aren't in it. */
export function findMissingDocuments(set: ContractSet): MissingDocument[] {
  const found = new Map<string, { names: Map<string, number>; entry: MissingDocument }>();

  for (const doc of set.documents) {
    for (const clause of doc.clauses) {
      for (const ref of referencesIn(clause.text)) {
        if (ref.isIn(set)) continue;
        const slot = found.get(ref.key) ?? { names: new Map<string, number>(), entry: { name: ref.name, mentionedIn: [] } as MissingDocument };
        slot.names.set(ref.name, (slot.names.get(ref.name) ?? 0) + 1);
        const at = slot.entry.mentionedIn;
        if (!at.some((x) => x.file === doc.file && x.clauseId === clause.id)) at.push({ file: doc.file, clauseId: clause.id });
        found.set(ref.key, slot);
      }
    }
  }

  // Name each document the way the contract mostly does; on a tie, the first spelling met.
  return [...found.values()]
    .map(({ names, entry }) => {
      let best = entry.name;
      for (const [name, count] of names) if (count > names.get(best)!) best = name;
      return { ...entry, name: best };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** "Exhibits B and C, Order Form referenced, not uploaded" */
export function describeMissing(missing: MissingDocument[]): string {
  if (missing.length === 0) return "Every document the contract mentions was uploaded.";
  return `${missing.map((m) => m.name).join(", ")}: referenced, not uploaded.`;
}
