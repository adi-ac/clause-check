import type { ContractDocument, ContractSet, MissingDocument } from "./types.ts";

// Documents a contract refers to by name. Plain on purpose: a pattern list, not a model.
//
// Three shapes of reference:
//   - numbered attachments: "Exhibit B", "Schedules 1 and 2", "Appendix A";
//   - named contract documents, which a contract may spell out or abbreviate:
//     "Data Processing Agreement" or "DPA", "Service Level Agreement" or "SLA";
//   - policies named as a capitalised defined term: "Security Policy", "Acceptable Use Policy";
//   - terms the contract points at by address: "its support terms available at https://…", then "the Support Terms".
// Each is listed under the name the contract itself uses most, so the reviewer sees its words.

const NUMBERED_KINDS = "Exhibit|Schedule|Appendix|Annex|Attachment|Addendum";
const ID = String.raw`(?:[A-Z]{1,2}|\d{1,2})\b`;
// "Exhibit B", "Exhibits B and C", "Schedules 1, 2 and 3". Kind and ids are case-sensitive.
const NUMBERED = new RegExp(String.raw`\b(${NUMBERED_KINDS})s?\s+(${ID}(?:\s*(?:,|and|&|or)\s*${ID})*)`, "g");

/** Named contract documents. `forms` lists every spelling; each match is shown in its singular form. `prefer`
 *  names the entry whenever the contract writes it at all, over a shorter spelling it uses more. */
const NAMED: { kind: string; forms: RegExp; singular: (s: string) => string; prefer?: string }[] = [
  {
    // "Order Form", or "Order" as a defined term after a determiner ("an Order", "any applicable Orders"); not
    // "Purchase Order", "the Order of precedence" or "in order to".
    kind: "Order Form",
    forms: /\bOrder Forms?\b|(?<=\b(?:[Aa]n?|[Tt]he|[Aa]ny|[Ee]ach|[Ee]very|[Ss]uch|[Aa]ll|[Tt]his|[Tt]hat|[Ii]ts|[Tt]heir|applicable|relevant|first|subsequent|new)\s)Orders?\b(?!\s+(?:Form|of)\b)/g,
    singular: (s) => (s.startsWith("Order Form") ? "Order Form" : "Order"),
    prefer: "Order Form",
  },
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
const NOT_A_NAME = new Set(["The", "This", "That", "These", "Such", "Its", "Their", "Our", "Your", "Any", "Each", "Every", "A", "An"]);

// Terms the contract points at by address: "its support terms available at https://…", "the Partner Terms located on
// www.…". Listed as "Support Terms", and every capitalised "Support Terms" elsewhere counts as a mention.
const TERMS_AT = /\b((?:[A-Za-z]+ ){1,3})terms,? (?:as )?(?:(?:currently|then-current) )?(?:available|located|posted|found|published) (?:at|on) (?:https?:\/\/|www\.)/gi;

// Words that end the lead-in to a name ("pursuant to its support terms"): the name is what comes after the last one.
const LEAD_IN = new Set([...NOT_A_NAME, "To", "Of", "With", "Under", "Per", "By", "In", "On", "At", "For", "From", "Pursuant", "And", "Or"]);

function termsAtName(words: string): string | null {
  const w = words.trim().split(" ").map((x) => x[0].toUpperCase() + x.slice(1).toLowerCase());
  const last = w.findLastIndex((x) => LEAD_IN.has(x));
  const name = w.slice(last + 1);
  return name.length ? `${name.join(" ")} Terms` : null;
}

interface Reference {
  /** Groups the spellings of one document: "Data Processing Agreement" and "DPA" are one. */
  key: string;
  /** The words as the contract writes them, singular. */
  name: string;
  /** True when the upload counts as containing it. */
  isIn: (set: ContractSet) => boolean;
}

function referencesIn(text: string, termsNames: string[] = []): Reference[] {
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

  // A document named by its address here, or by its capitalised name once some clause has given the address.
  const named = new Set<string>();
  for (const m of text.matchAll(TERMS_AT)) {
    const name = termsAtName(m[1]);
    if (name) named.add(name);
  }
  for (const name of termsNames) if (new RegExp(String.raw`\b${name}\b`).test(text)) named.add(name);
  for (const name of named) {
    const own = new RegExp(String.raw`\b${name}\b`, "i");
    refs.push({ key: name, name, isIn: (set) => namedIsIn(set, own) });
  }
  return refs;
}

/** The names of the terms documents the set points at by address ("Support Terms"). */
function termsAtNames(set: ContractSet): string[] {
  const names = new Set<string>();
  for (const doc of set.documents) for (const c of doc.clauses) for (const m of c.text.matchAll(TERMS_AT)) {
    const name = termsAtName(m[1]);
    if (name) names.add(name);
  }
  return [...names];
}

/** The kind a document's name belongs to, so two spellings compare equal ("DPA" and "Data Processing Addendum",
 *  "Order" and "Order Form"); any other name is its own kind. */
export function documentKind(name: string): string {
  for (const n of NAMED) {
    const whole = new RegExp(String.raw`^(?:${n.forms.source})$`);
    if (whole.test(name)) return n.kind;
  }
  if (name === "Order") return "Order Form";
  return name;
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
  const termsNames = termsAtNames(set);

  for (const doc of set.documents) {
    for (const clause of doc.clauses) {
      for (const ref of referencesIn(clause.text, termsNames)) {
        if (ref.isIn(set)) continue;
        const slot = found.get(ref.key) ?? { names: new Map<string, number>(), entry: { name: ref.name, mentionedIn: [] } as MissingDocument };
        slot.names.set(ref.name, (slot.names.get(ref.name) ?? 0) + 1);
        const at = slot.entry.mentionedIn;
        if (!at.some((x) => x.file === doc.file && x.clauseId === clause.id)) at.push({ file: doc.file, clauseId: clause.id });
        found.set(ref.key, slot);
      }
    }
  }

  // Name each document the way the contract mostly does; on a tie, the first spelling met. A kind with a preferred
  // name takes it whenever the contract writes it ("Order Form" over "Order").
  return [...found.entries()]
    .map(([key, { names, entry }]) => {
      const prefer = NAMED.find((n) => n.kind === key)?.prefer;
      if (prefer && names.has(prefer)) return { ...entry, name: prefer };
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
