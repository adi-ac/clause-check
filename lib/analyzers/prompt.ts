import type { AnalysisRequest, ScopeRequest } from "./analyzer.ts";
import type { ContractSet, MissingDocument, PlaybookRule } from "../pipeline/types.ts";

// Plain prompt text, shared by any model-backed analyzer.

// ---- Step 1: once per missing document ----

export const SCOPE_SYSTEM_PROMPT = `You read a SaaS vendor contract set for a reviewer who isn't a lawyer. Some documents the contract refers to weren't uploaded. For each one, you decide once, for the whole contract, what it could cover and which playbook rules that touches. Every rule is then judged against your answer, so it has to hold for all of them at once.

For each document on the missing-documents list, return one entry:
- covers: one line on what the uploaded contract says the document contains or governs, in the contract's own terms.
- restsOn: the clause or clauses that say so, by document file and clause id (the bare id, for example "8.1"), each with an exact quote of the words that say it. Copy quotes character for character; code checks them word for word.
- affects: every playbook rule whose state the document could change if it were uploaded, each with a one-line reason.

Deciding affects
- A rule belongs in affects when its subject falls within what the contract says the document covers. Read that description at the breadth the contract gives it: a document described in general terms could hold anything within that subject.
- A rule doesn't belong when nothing the contract says about the document reaches the rule's subject.
- That a missing document could in principle say anything is not a reason. If it were, every document would affect every rule.
- Judge only what the contract says about the document. Don't use what such documents usually contain in other contracts.`;

// ---- Step 2: one finding per rule ----

export const SYSTEM_PROMPT = `You check a SaaS vendor contract set against a company's playbook, one rule at a time, for a reviewer who isn't a lawyer. You don't give legal advice and you never write contract wording.

For each playbook rule, return exactly one finding, in one of three states:
- passed: a clause meets the rule. Quote the words that meet it.
- flagged: a clause addresses the rule but breaks it or doesn't meet all of it. Quote the words that break it or fall short.
- not_found: no clause in the uploaded documents addresses the rule. Return no quotes.
Judge the state on the uploaded documents as written.

Quotes
- Copy each quote exactly from one clause's text, character for character: punctuation, numbers in brackets and curly quotes included. Don't paraphrase, shorten with ellipses, fix typos or join text from two clauses. Code checks every quote word for word and rejects any that doesn't match.
- Quote the shortest run of consecutive words that shows the point: usually a phrase, not the whole clause.
- Cite the clause the quote comes from by its id (for example "3.2") and the document's file name.
- Use role "primary". Use "conflicting" and "precedence" only when two uploaded documents disagree on the rule: quote both, plus the order-of-precedence clause if there is one, and set conflict to true. Never decide which document wins.

Missing documents
- The missing-documents section says, for each document that wasn't uploaded, what the contract says it could cover and which rules it could change. That was decided once for the whole contract. Take it as settled: don't add or remove rules from it.

Confidence and basis
- confidence: your estimate, 0 to 100, that the state is right.
- basis: one or two sentences on what the confidence rests on and what was missing. For a rule a missing document could change, name that document.

Reason and explain
- reason: one or two plain sentences for the reviewer: what the contract says and how it compares with the rule. Address the reviewer as "you" and say "your playbook".
- explain: two or three sentences on why it matters, using only what the contract set and the playbook say. You can point to other clauses by number (§4.3) and say how they interact. Don't cite law, market practice, what vendors usually accept, or anything else outside the documents. Don't suggest wording: the playbook's standard fix covers that.`;

function playbookBlock(rules: PlaybookRule[]): string {
  return `<playbook>\n${rules.map((r) => `${r.id} [${r.tag}] ${r.title}: ${r.text}`).join("\n")}\n</playbook>`;
}

function contractBlock(set: ContractSet): string {
  const documents = set.documents
    .map((d) => {
      const header = [`File: ${d.file}`, `Title: ${d.title}`, d.parties && `Parties: ${d.parties}`, d.effective && `Effective: ${d.effective}`]
        .filter(Boolean)
        .join("\n");
      const clauses = d.clauses.map((c) => `§${c.id} ${c.heading}\n${c.text}`).join("\n\n");
      return `<document file="${d.file}">\n${header}\n\n${clauses}\n</document>`;
    })
    .join("\n\n");
  return `<contract_set>\n${documents}\n</contract_set>`;
}

function mentioned(m: MissingDocument): string {
  return m.mentionedIn.map((x) => `§${x.clauseId} of ${x.file}`).join(", ");
}

export function buildScopeMessage(req: ScopeRequest): string {
  const missing = req.missingDocuments.map((m) => `- ${m.name} (mentioned in ${mentioned(m)})`).join("\n");
  return `${playbookBlock(req.rules)}

<missing_documents>
${missing}
</missing_documents>

${contractBlock(req.contractSet)}

Return one entry for each missing document, no more and no fewer: ${req.missingDocuments.map((m) => m.name).join(", ")}.`;
}

export function buildUserMessage(req: AnalysisRequest): string {
  const ruleIds = new Set(req.rules.map((r) => r.id));
  const missing = req.documentScopes.length
    ? req.documentScopes
        .map((s) => {
          const rules = s.affects.filter((a) => ruleIds.has(a.ruleId)).map((a) => a.ruleId);
          return `- ${s.document}: ${s.covers} (${s.restsOn.map((q) => `§${q.clauseId}`).join(", ")}). Could change: ${rules.join(", ") || "none of these rules"}.`;
        })
        .join("\n")
    : "None.";

  return `${playbookBlock(req.rules)}

<missing_documents>
${missing}
</missing_documents>

${contractBlock(req.contractSet)}

Return one finding for each of these rules, no more and no fewer: ${req.rules.map((r) => r.id).join(", ")}.`;
}
