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

// ---------- The body's words ----------

interface Ctx {
  /** How many documents were uploaded. */
  docs: number;
  /** How many rules the playbook has. */
  rules: number;
  /** When ClauseCheck checked the contract. */
  ranAt: string;
}

/** "A", "A and B", "A, B and C". */
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A document's name as a sentence says it: "the Order Form", but "Exhibit C" (a lettered or numbered part takes none). */
const the = (doc: string) => (/^the\s/i.test(doc) || /^(Exhibit|Schedule|Annex|Appendix|Attachment|Addendum|Part)\s+\S+$/i.test(doc) ? doc : `the ${doc}`);
const docs = (ds: string[]) => list(ds.map(the));
const notProvided = (ds: string[]) => `${docs(ds)}, which ${ds.length === 1 ? "wasn’t" : "weren’t"} provided`;
const contractWord = (c: Ctx) => (c.docs === 1 ? "the contract" : `the ${c.docs} documents provided`);

/** Joins blocks with one blank line between them, dropping empty ones, so there are never two blank lines in a row. */
const blocks = (...bs: (string[] | false)[]) =>
  bs
    .filter((b): b is string[] => Array.isArray(b))
    .map((b) => b.filter((x) => x !== "").join("\n"))
    .filter((b) => b.trim())
    .join("\n\n");

/** A cited clause: "§8.1: “…”", the order-of-precedence clause marked. */
const quoted = (q: HandoffItem["quotes"][number]) => `${q.ref}${q.role === "precedence" ? " (order of precedence)" : ""}: “${q.text}”`;

/** Why an item needs counsel, in the third person, each reason once. */
function why(it: HandoffItem, c: Ctx): string[] {
  const out: string[] = [];
  const none = c.docs === 1 ? "Not addressed by the contract" : `Not addressed by any of the ${c.docs} documents provided`;
  // Not found and a missing document that could cover it: one thought, as the missing document may be where it is.
  if (it.notFound && it.dependsOn.length) out.push(`${none}; it may be in ${notProvided(it.dependsOn)}.`);
  else if (it.notFound) out.push(`${none}.`);
  else if (it.dependsOn.length) out.push(`Depends on ${notProvided(it.dependsOn)}.`);
  if (it.unverified.length) out.push(`The quote from ${list(it.unverified)} couldn’t be matched to ${contractWord(c)} word for word; ${list(it.unverified)} needs reading directly.`);
  if (it.reasons.includes("Two documents conflict")) out.push("Two of the documents provided say different things about it.");
  if (!it.standardFix) out.push("The playbook has no standard fix.");
  if (it.sentBy === "reviewer") out.push("Sent to counsel in review; ClauseCheck had suggested otherwise.");
  return out;
}

/** Why routing had suggested counsel, for a line Dana decided otherwise, in plain words. */
const PLAIN: Record<RoutingReason, string> = {
  "Not found": "the contract doesn’t address it",
  "Depends on a document not uploaded": "it depends on a document that wasn’t provided",
  "No standard fix": "the playbook has no standard fix",
  "Quote not verified": "its quote couldn’t be matched word for word",
  "Two documents conflict": "two documents say different things about it",
};
const overrode = (l: HandoffLine) => (l.overrode?.length ? ` ClauseCheck had suggested counsel, as ${list(l.overrode.map((r) => PLAIN[r]))}.` : "");
/** A line not for counsel: whether it was chosen in review or left as ClauseCheck suggested, and, where review overrode a
 *  suggestion of counsel, why ClauseCheck had suggested it. No person is named (Adi, Dec 17): the brief reads the same
 *  whoever sends it. */
const how = (l: HandoffLine) => (l.leftAsSuggested ? "left as suggested" : "chosen in review");

/** The rules the brief doesn't list, as phrases. */
function notListed(h: Handoff) {
  const n = h.notListed;
  return [
    n.passed && plural(n.passed, "rule met by the contract", "rules met by the contract"),
    n.preferredHandled && plural(n.preferredHandled, "Preferred rule handled", "Preferred rules handled"),
    n.preferredDismissed && plural(n.preferredDismissed, "Preferred rule dismissed", "Preferred rules dismissed"),
  ].filter(Boolean) as string[];
}

/** How the flags were decided, naming no one: "ClauseCheck flagged 7: 3 decisions made in review, 4 left as suggested." */
function decided(h: Handoff) {
  const { flags, confirmed, leftAsSuggested: left } = h.tally;
  const all = (what: string) => `ClauseCheck flagged ${flags}: ${flags === 1 ? what : `all ${flags} ${what}`}.`;
  if (!flags) return "ClauseCheck flagged none.";
  if (!confirmed) return all("left as suggested");
  if (!left) return all("decided in review");
  return `ClauseCheck flagged ${flags}: ${plural(confirmed, "decision")} made in review, ${left} left as suggested.`;
}

/** The body (Adi's pick B, Dec 17, /proto/handoff10; headed sections before it, /proto/handoff9, and a letter before
 *  that, /proto/handoff5): a memo that reads as a brief, not an email. No greeting or sign-off, no "I"/"you", no
 *  person's name (Adi, Dec 17: decisions are "made in review" or "left as suggested"), nothing in all caps, plain text that pastes cleanly (no leading spaces,
 *  never two blank lines in a row). A header block (Contract, Playbook, Checked, For counsel: N), then each issue
 *  numbered with its title and tag, the contract's words, why it needs counsel, the rule and the standard fix; then
 *  "Handled without counsel", "To request from the vendor", what isn't listed, and the decisions and what wasn't
 *  checked. A section with nothing in it is left out. The check's date is the only date: the email carries the date
 *  it's sent. */
function memo(h: Handoff, c: Ctx) {
  const handled = [
    ...h.handled.map((l) => `- ${l.title}: standard fix to be sent (${how(l)}).${overrode(l)}`),
    ...h.dismissed.map((l) => (l.leftAsSuggested ? `- ${l.title}: dismissed (left as suggested).${overrode(l)}` : `- ${l.title}: dismissed in review, reason: ${l.reason ?? "none given"}.${overrode(l)}`)),
  ];
  const request = h.toRequest.map((l) => `- ${cap(docs(l.documents!))}, for ${l.title}: the contract meets the rule but relies on ${l.documents!.length === 1 ? "it" : "them"}.`);
  const nl = notListed(h);
  return blocks(
    [
      // Not "Contract:" (Dec 18): a plain text that starts with a scheme-shaped word and a colon is pasted as one link
      // in Safari and Notes, its address the whole brief, percent-encoded. "Contract review" has a space before the colon.
      `Contract review: ${h.contract}`,
      `Playbook: ${c.rules} rules, approved ${PLAYBOOK_APPROVED}`,
      `Checked: ${formatDate(new Date(c.ranAt))}, by ClauseCheck`,
      `For counsel: ${h.items.length}`,
    ],
    ...h.items.map((it, i) => [
      `${i + 1}. ${it.title} (${it.tag})`,
      ...it.quotes.map(quoted),
      why(it, c).join(" "),
      it.ruleText ? `Rule: ${it.ruleText}` : "",
      it.standardFix ? `Standard fix: “${it.standardFix}”` : "",
    ]),
    handled.length > 0 && ["Handled without counsel", ...handled],
    request.length > 0 && ["To request from the vendor", ...request],
    nl.length > 0 && [`Not listed: ${list(nl)}.`],
    [`${decided(h)} Quotes were matched word for word against ${contractWord(c)}; documents not provided weren’t checked.`],
  );
}

export function buildHandoff(input: HandoffInput): Handoff {
  // `prepared` no longer shows in the body (Dec 17): the email carries the date it is sent.
  const { run, documents, playbook, vendor, decisions } = input;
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
    ? `Contract review: ${contract}, ${plural(items.length, "item")} for counsel`
    : `Contract review: ${contract}, nothing for counsel`;
  const tally = { items: items.length, flags, confirmed, leftAsSuggested: flags - confirmed };

  // ---- The body, plain text: a memo (Adi's pick B, Dec 17, /proto/handoff10) ----
  const body = memo({ subject, body: "", tally, items, handled, dismissed, toRequest, notListed, attachments: [], contract }, { docs: documents.length, rules: playbook.rules.length, ranAt: run.ranAt });

  return {
    subject,
    body,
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
