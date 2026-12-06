import type { AnalysisRequest, ScopeRequest } from "./analyzer.ts";
import type { ContractSet, MissingDocument, PlaybookRule } from "../pipeline/types.ts";

// Plain prompt text, shared by any model-backed analyzer.

// ---- Step 1: once per missing document ----

export const SCOPE_SYSTEM_PROMPT = `You read a SaaS vendor contract set for a reviewer who isn't a lawyer. Some documents the contract refers to weren't uploaded. For each one, you decide once, for the whole contract, which subjects from the playbook's subject list it could cover. Code then applies your answer to every rule with that subject.

For each document on the missing-documents list, return one entry:
- covers: one line on what the uploaded contract says the document contains or governs, in the contract's own terms.
- subjects: each subject from the list that the document could cover, spelled exactly as listed. For each, cite the clause that says so (document file and the bare clause id, for example "8.1") and quote the words that say it, character for character; code checks every quote word for word. Return no subjects if the contract connects the document to none.

Deciding subjects
- A subject belongs when what the contract says the document contains falls within it. Read that description at the breadth the contract gives it: a document described in general terms could hold anything within that subject.
- A subject doesn't belong when nothing the contract says about the document reaches it.
- Some contracts limit a document to what they don't settle themselves (for example, details "not defined in" these terms), or name it only to say it ranks above the contract or may vary it. Such a document doesn't cover a subject that a clause in the uploaded documents already settles. It covers that subject only where the contract says the document itself sets that subject's terms.
- That a missing document could in principle say anything is not a reason. If it were, every document would cover every subject.
- Judge only what the contract says about the document. Don't use what such documents usually contain in other contracts.`;

// ---- Step 2: one finding per rule ----

export const SYSTEM_PROMPT = `You check a SaaS vendor contract set against a company's playbook, one rule at a time, for a reviewer who isn't a lawyer. You don't give legal advice and you never write contract wording.

For each playbook rule, return exactly one finding, in one of three states:
- passed: a clause meets the rule. Quote the words that meet it.
- flagged: a clause addresses the rule but breaks it or doesn't meet all of it. Quote the words that break it or fall short.
- not_found: no clause in the uploaded documents addresses the rule. Return no quotes.
Judge the state on the uploaded documents as written.

A clause that explicitly leaves the very thing the rule puts a limit on to a document that wasn't uploaded (for example, "the period set out in the [document]") addresses the rule. Mark it flagged, because the uploaded documents can't show the rule is met, quote the words that hand it over, and name that document in the basis. A clause that leaves a different thing to the document doesn't count, even a related one: a document that sets a price doesn't by that set how much the price may change. A clause meets the rule in its own words only when it states what the rule requires: the level, deadline, period or amount the rule sets (for an uptime rule, the uptime level itself; for a deletion rule, the deadline). Such a clause stays passed when it leaves only other details to a document that wasn't uploaded (for example, the amounts of a remedy the clause itself commits to): quote the words that meet it and name the document in the basis. When the clause leaves what the rule requires to that document, the rule is flagged, naming the document, not passed. A rule that no clause mentions at all stays not_found.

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
  const subjects = [...new Set(req.rules.flatMap((r) => r.subjects))]
    .map((subject) => {
      const rules = req.rules.filter((r) => r.subjects.includes(subject)).map((r) => r.title);
      return `- ${subject} (playbook rules: ${rules.join("; ")})`;
    })
    .join("\n");
  const missing = req.missingDocuments.map((m) => `- ${m.name} (mentioned in ${mentioned(m)})`).join("\n");
  return `<subjects>
${subjects}
</subjects>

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
          const clauses = [...new Set(s.subjects.map((x) => `§${x.quote.clauseId}`))];
          return `- ${s.document}: ${s.covers}${clauses.length ? ` (${clauses.join(", ")})` : ""}. Could change: ${rules.join(", ") || "none of these rules"}.`;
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
