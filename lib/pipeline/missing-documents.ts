import type { ContractSet, MissingDocument } from "./types.ts";

// Documents a contract refers to by name. Plain on purpose: a pattern list, not a model.
const REFERENCE = /\b(Exhibit|Schedule|Appendix|Annex|Attachment|Addendum)\s+([A-Z]{1,2}|\d{1,2})\b|\b(Order Form|Data Processing (?:Addendum|Agreement)|Statement of Work)s?\b/g;

function canonical(match: RegExpExecArray): string {
  if (match[1]) return `${match[1]} ${match[2]}`;
  return match[3];
}

/** List documents mentioned in the contract set that aren't in it. */
export function findMissingDocuments(set: ContractSet): MissingDocument[] {
  const uploaded = set.documents.map((d) => `${d.title} ${d.file}`.toLowerCase());
  const found = new Map<string, MissingDocument>();

  for (const doc of set.documents) {
    for (const clause of doc.clauses) {
      for (const m of clause.text.matchAll(REFERENCE)) {
        const name = canonical(m);
        const lower = name.toLowerCase();
        if (uploaded.some((u) => u.includes(lower) || u.includes(lower.replace(" ", "_")))) continue;
        const entry = found.get(name) ?? { name, mentionedIn: [] };
        if (!entry.mentionedIn.some((x) => x.file === doc.file && x.clauseId === clause.id)) {
          entry.mentionedIn.push({ file: doc.file, clauseId: clause.id });
        }
        found.set(name, entry);
      }
    }
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** "Exhibits B and C, Order Form referenced, not uploaded" */
export function describeMissing(missing: MissingDocument[]): string {
  if (missing.length === 0) return "Every document the contract mentions was uploaded.";
  return `${missing.map((m) => m.name).join(", ")}: referenced, not uploaded.`;
}
