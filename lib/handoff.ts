// The handoff to counsel (BRIEF.md, "The handoff to counsel"): what Dana pastes into the email she sends counsel with
// the contract attached. Built only from structured fields (the run's states, quotes, routes and missing documents,
// the playbook, and Dana's decisions), never from anything the model wrote in its own words (finding, Explain,
// confidence basis). Same run, same decisions, same date: same handoff.
//
// The rule for what's in it: counsel sees in full what they must act on (items), in one line what they might object
// to (lines), and only a count of the rest.

import type { CheckedQuote, ContractDocument, PipelineOutput, Playbook, PlaybookRule, Route, RuleResult } from "./pipeline/types.ts";

/** Dana's decision on one flag, as the review holds it. A half-made dismissal (no reason picked) isn't one. */
export interface HandoffDecision {
  kind: Route | "dismiss";
  reason?: string;
}

export interface HandoffInput {
  run: PipelineOutput;
  documents: ContractDocument[];
  playbook: Playbook;
  /** The vendor's short name, e.g. "Northwind Cloud". */
  vendor: string;
  decisions: Record<string, HandoffDecision>;
  /** When the handoff was made (the known limit: it says when it was made). */
  prepared: Date;
  /** Who reviewed. The brief's persona; the app has no accounts. */
  reviewer?: string;
}

/** Why routing sent a rule to counsel, in the brief's fixed words, from structured facts only. */
export type RoutingReason = "Not found" | "Depends on a document not uploaded" | "No standard fix" | "Quote not verified" | "Two documents conflict";

export interface HandoffItem {
  ruleId: string;
  title: string;
  tag: PlaybookRule["tag"];
  ruleText: string;
  sentBy: "routing" | "reviewer";
  reasons: RoutingReason[];
  leftAsSuggested: boolean;
  /** The cited words, verified ones only, with their § (primary, or both sides of a conflict and the precedence clause). */
  quotes: { ref: string; text: string; role: CheckedQuote["role"] }[];
  /** § numbers whose quote failed the check: shown as "Quote not verified", never as the contract's words. */
  unverified: string[];
  notFound: boolean;
  dependsOn: string[];
  standardFix: string | null;
}

export interface HandoffLine {
  ruleId: string;
  title: string;
  /** "handle": Dana sends counsel's standard fix; "dismiss": with her reason; "request": a Partially Passed rule. */
  kind: "handle" | "dismiss" | "request";
  reason?: string;
  documents?: string[];
  leftAsSuggested: boolean;
  /** Routing had suggested counsel, and Dana chose otherwise: counsel may want to object. */
  overrode?: RoutingReason[];
}

export interface Handoff {
  subject: string;
  body: string;
  /** For the send step: the count before Copy. */
  tally: { items: number; flags: number; confirmed: number; leftAsSuggested: number };
  items: HandoffItem[];
  handled: HandoffLine[];
  dismissed: HandoffLine[];
  toRequest: HandoffLine[];
  notListed: { passed: number; preferredDismissed: number; preferredHandled: number };
  /** What Dana attaches herself. */
  attachments: string[];
  contract: string;
}

/** The playbook has no version field yet (BRIEF.md, Open): the date Adi approved it. */
export const PLAYBOOK_APPROVED = "Dec 6";
export const REVIEWER = "Dana";

/** "§8.1", or the clause's own name when it has no number (a Preamble). */
export function sectionRef(clauseId: string) {
  return /^\d/.test(clauseId) ? `§${clauseId}` : clauseId;
}

export function formatDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "Master Subscription Agreement (version 2.0.0)" → "MSA"; a title that isn't an agreement stays as it is. */
export function shortTitle(title: string) {
  const t = title.replace(/\s*\(.*?\)\s*/g, " ").trim();
  if (!/Agreement$/.test(t)) return t;
  return t.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join("");
}

export function routingReasons(r: RuleResult): RoutingReason[] {
  const out: RoutingReason[] = [];
  if (r.state === "not_found") out.push("Not found");
  if (r.dependsOnMissing.length) out.push("Depends on a document not uploaded");
  if (r.state === "flagged" && !r.standardFix) out.push("No standard fix");
  if (r.quotes.some((q) => q.check === "unverified")) out.push("Quote not verified");
  if (r.conflict) out.push("Two documents conflict");
  return out;
}

const isFlag = (r: RuleResult) => r.state !== "passed";

/** Contract order: the uploaded documents in order, then each document's clauses in order. A rule no clause addresses
 *  comes first, as its note sits beside the parties line in Margin. */
function contractOrder(documents: ContractDocument[]) {
  const pos = new Map<string, number>();
  let i = 0;
  for (const d of documents) for (const c of d.clauses) pos.set(`${d.file}#${c.id}`, i++);
  return (r: RuleResult) => {
    const q = r.quotes.find((x) => x.role === "primary") ?? r.quotes[0];
    return q ? (pos.get(`${q.file}#${q.clauseId}`) ?? i) : -1;
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function buildHandoff(input: HandoffInput): Handoff {
  const { run, documents, playbook, vendor, decisions, prepared } = input;
  const reviewer = input.reviewer ?? REVIEWER;
  const rules = new Map(playbook.rules.map((r) => [r.id, r]));
  const at = contractOrder(documents);
  const results = [...run.results].sort((a, b) => at(a) - at(b) || Number(a.ruleId.slice(1)) - Number(b.ruleId.slice(1)));

  const items: HandoffItem[] = [];
  const handled: HandoffLine[] = [];
  const dismissed: HandoffLine[] = [];
  const toRequest: HandoffLine[] = [];
  const notListed = { passed: 0, preferredDismissed: 0, preferredHandled: 0 };
  let flags = 0;
  let confirmed = 0;

  for (const r of results) {
    const rule = rules.get(r.ruleId);
    const title = rule?.title ?? r.ruleTitle;
    const tag = rule?.tag ?? r.tag;
    if (!isFlag(r)) {
      // A passed rule needs no decision. One that depends on a missing document is a line naming the document.
      if (r.dependsOnMissing.length) toRequest.push({ ruleId: r.ruleId, title, kind: "request", documents: r.dependsOnMissing, leftAsSuggested: false });
      else notListed.passed++;
      continue;
    }
    flags++;
    const d = decisions[r.ruleId];
    if (d) confirmed++;
    const kind = d?.kind ?? r.suggestedRoute ?? "counsel";
    const left = !d;
    const reasons = routingReasons(r);
    if (kind === "counsel") {
      const verified = r.quotes.filter((q) => q.check === "verified" && (r.conflict || q.role === "primary"));
      items.push({
        ruleId: r.ruleId,
        title,
        tag,
        ruleText: rule?.text ?? "",
        // Sent by routing when routing suggested counsel, whether Dana confirmed it or left it; by Dana when she chose it.
        sentBy: r.suggestedRoute === "counsel" ? "routing" : "reviewer",
        reasons,
        leftAsSuggested: left,
        quotes: verified.map((q) => ({ ref: sectionRef(q.clauseId), text: q.text, role: q.role })),
        unverified: [...new Set(r.quotes.filter((q) => q.check === "unverified").map((q) => sectionRef(q.clauseId)))],
        notFound: r.state === "not_found",
        dependsOn: r.dependsOnMissing,
        standardFix: rule?.standardFix ?? null,
      });
      continue;
    }
    const overrode = r.suggestedRoute === "counsel" ? reasons : undefined;
    if (kind === "handle") {
      if (tag === "Required") handled.push({ ruleId: r.ruleId, title, kind: "handle", leftAsSuggested: left, overrode });
      else notListed.preferredHandled++;
    } else {
      if (tag === "Required") dismissed.push({ ruleId: r.ruleId, title, kind: "dismiss", reason: d?.reason, leftAsSuggested: left, overrode });
      else notListed.preferredDismissed++;
    }
  }

  const doc = documents[0];
  const contract = `${vendor} ${shortTitle(doc?.title ?? "contract")}`;
  const subject = items.length
    ? `Contract review: ${contract}, ${plural(items.length, "item")} for you`
    : `Contract review: ${contract}, nothing for you`;
  const tally = { items: items.length, flags, confirmed, leftAsSuggested: flags - confirmed };

  // ---- The body, plain text ----
  const out: string[] = [];
  out.push(`${vendor}, ${doc?.title ?? "contract"}`);
  out.push(
    `${items.length ? `${plural(items.length, "item")} for you.` : "Nothing needs you this time."} Decisions: ${confirmed} confirmed by ${reviewer}, ${tally.leftAsSuggested} left as suggested.`,
  );
  out.push(`Prepared ${formatDate(prepared)}.`);

  if (items.length) {
    out.push("", "FOR YOU");
    items.forEach((it, i) => {
      out.push("", `${i + 1}. ${it.title} (${it.tag})`);
      if (it.ruleText) out.push(`   Your rule: ${it.ruleText}`);
      const who = it.sentBy === "routing" ? `Sent by routing: ${it.reasons.join("; ")}.` : `Sent by ${reviewer}.`;
      out.push(`   ${who}${it.leftAsSuggested ? " Left as suggested." : ""}`);
      if (it.notFound) out.push(`   No clause in the ${plural(documents.length, "uploaded document")} covers it.`);
      for (const q of it.quotes) {
        const label = q.role === "precedence" ? `${q.ref} (order of precedence)` : q.ref;
        out.push(`   ${label}: “${q.text}”`);
      }
      for (const ref of it.unverified) out.push(`   ${ref}: Quote not verified.`);
      if (it.dependsOn.length) out.push(`   Depends on: ${it.dependsOn.join(", ")} (not uploaded)`);
      out.push(it.standardFix ? `   Your standard fix: “${it.standardFix}”` : "   Your playbook has no standard fix for this rule.");
    });
  }

  const tail = (l: HandoffLine) => (l.leftAsSuggested ? " Left as suggested." : "") + (l.overrode?.length ? ` Routing suggested counsel: ${l.overrode.join("; ")}.` : "");
  if (handled.length) {
    out.push("", `${reviewer.toUpperCase()} WILL HANDLE`);
    for (const l of handled) out.push(`- ${l.title} (Required): sending your standard fix.${tail(l)}`);
  }
  if (dismissed.length) {
    out.push("", `${reviewer.toUpperCase()} DISMISSED`);
    for (const l of dismissed) out.push(`- ${l.title} (Required): ${l.reason ?? "no reason given"}.${tail(l)}`);
  }
  if (toRequest.length) {
    out.push("", "TO REQUEST");
    for (const l of toRequest) out.push(`- ${l.title} (Partially Passed): request ${l.documents!.join(" and ")}.`);
  }

  const counts = [
    notListed.passed && `${notListed.passed} passed`,
    notListed.preferredDismissed && `${notListed.preferredDismissed} Preferred dismissed`,
    notListed.preferredHandled && `${notListed.preferredHandled} Preferred handled`,
  ].filter(Boolean);
  if (counts.length) out.push("", `Not listed: ${counts.join(", ")}.`);

  out.push(
    "",
    `Checked with ClauseCheck on ${formatDate(new Date(run.ranAt))} against your playbook (${plural(playbook.rules.length, "rule")}, approved ${PLAYBOOK_APPROVED}). Every quote was matched word for word against the uploaded documents. Any document the contract relies on that isn't attached was not checked.`,
  );

  return {
    subject,
    body: out.join("\n"),
    tally,
    items,
    handled,
    dismissed,
    toRequest,
    notListed,
    attachments: documents.map((d) => d.file),
    contract,
  };
}

/** The whole email as one text, the subject first. Copy takes the body only (Adi, Dec 15: it pastes cleanly into an
 *  email's body) and the subject has its own Copy; this is for tests and for reading a handoff whole. */
export function handoffText(h: Handoff) {
  return `Subject: ${h.subject}\n\n${h.body}`;
}

/** Open in email, half-built on purpose (BRIEF.md): the subject filled in; the body is copied, not put in the link. */
export function mailtoSubject(h: Handoff) {
  return `mailto:?subject=${encodeURIComponent(h.subject)}`;
}
