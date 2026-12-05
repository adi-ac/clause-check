import { readFile } from "node:fs/promises";
import type { ContractDocument, ContractSet, Playbook } from "./types.ts";

export async function loadPlaybook(path: string): Promise<Playbook> {
  const playbook = JSON.parse(await readFile(path, "utf8")) as Playbook;
  if (!Array.isArray(playbook.rules) || playbook.rules.length === 0) {
    throw new Error(`${path} has no rules.`);
  }
  const ids = new Set<string>();
  for (const r of playbook.rules) {
    if (!r.id || !r.title || !r.text) throw new Error(`${path}: a rule is missing its id, title or text.`);
    if (ids.has(r.id)) throw new Error(`${path}: rule id ${r.id} appears twice.`);
    if (!Array.isArray(r.subjects) || r.subjects.length === 0 || r.subjects.some((x) => !x.trim())) {
      throw new Error(`${path}: rule ${r.id} needs at least one subject.`);
    }
    ids.add(r.id);
  }
  return playbook;
}

/** Each path is one document in the set, in the JSON shape of data/northwind-msa.json. */
export async function loadContractSet(paths: string[]): Promise<ContractSet> {
  const documents: ContractDocument[] = [];
  for (const path of paths) {
    const doc = JSON.parse(await readFile(path, "utf8")) as ContractDocument;
    if (!doc.file || !Array.isArray(doc.clauses) || doc.clauses.length === 0) {
      throw new Error(`${path} needs a file name and at least one clause.`);
    }
    documents.push(doc);
  }
  return { documents };
}
