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

// ---------- The body's words ----------

interface Ctx {
  /** How many documents were uploaded. */
  docs: number;
  /** How many rules the playbook has. */
  rules: number;
  /** When ClauseCheck checked the contract. */
  ranAt: string;
  reviewer: string;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** A count in words up to ten, as a letter writes it; digits above. */
const word = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const counted = (n: number, one: string, many = `${one}s`, inWords = false) => `${inWords ? word(n) : n} ${n === 1 ? one : many}`;
/** "A", "A and B", "A, B and C". */
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** A document's name as a sentence says it: "the Order Form", but "Exhibit C" (a lettered or numbered part takes none). */
const the = (doc: string) => (/^the\s/i.test(doc) || /^(Exhibit|Schedule|Annex|Appendix|Attachment|Addendum|Part)\s+\S+$/i.test(doc) ? doc : `the ${doc}`);
const docs = (ds: string[]) => list(ds.map(the));
const contract = (c: Ctx) => (c.docs === 1 ? "the contract" : `the ${c.docs} attached documents`);
const attached = (c: Ctx) => (c.docs === 1 ? "the attached contract" : `the ${c.docs} attached documents`);

/** Why an item comes to counsel, in plain words, each reason once. */
function why(it: HandoffItem, c: Ctx): string[] {
  const out: string[] = [];
  if (it.sentBy === "reviewer") out.push("I’d like your view on this one.");
  const missing = `${docs(it.dependsOn)}, which ${it.dependsOn.length === 1 ? "isn’t" : "aren’t"} attached`;
  const none = c.docs === 1 ? "The contract doesn’t address it" : `None of the ${c.docs} attached documents addresses it`;
  // Not found and a missing document that could cover it: one thought, as the missing document may be where it is.
  if (it.notFound && it.dependsOn.length) out.push(`${none}; it may be in ${missing}.`);
  else if (it.notFound) out.push(`${none}.`);
  else if (it.dependsOn.length) out.push(`It depends on ${missing}.`);
  if (it.unverified.length) out.push(`ClauseCheck couldn’t match its quote from ${list(it.unverified)} to ${contract(c)} word for word, so please read ${list(it.unverified)} yourself.`);
  if (it.reasons.includes("Two documents conflict")) out.push("Two of the attached documents say different things about it.");
  if (!it.standardFix) out.push("Your playbook has no standard fix for it.");
  return out;
}

/** Why routing had suggested counsel, for a line Dana decided otherwise, in plain words. */
function routingSaid(reasons: RoutingReason[]) {
  const plain: Record<RoutingReason, string> = {
    "Not found": "the contract doesn’t address it",
    "Depends on a document not uploaded": "it depends on a document that isn’t attached",
    "No standard fix": "your playbook has no standard fix for it",
    "Quote not verified": "its quote couldn’t be matched word for word",
    "Two documents conflict": "two documents say different things about it",
  };
  return `ClauseCheck suggested sending it to you, as ${list(reasons.map((r) => plain[r]))}.`;
}

const quoteLines = (it: HandoffItem, lead: string) =>
  it.quotes.map((q) => `${lead}${q.role === "precedence" ? `${q.ref}, the order of precedence` : q.ref}: “${q.text}”`);

/** How many rules ClauseCheck flagged and how many Dana decided herself, as the end of the check's sentence. */
function decisions(h: Handoff) {
  const { flags, confirmed, leftAsSuggested: left } = h.tally;
  const them = flags === 1 ? "it" : flags === 2 ? "both" : `all ${flags}`;
  if (!flags) return "and flagged none of them.";
  if (!confirmed) return `and flagged ${flags}; I’ve left ${them} as it suggested.`;
  if (!left) return `and flagged ${flags}; I decided ${them} myself.`;
  return `and flagged ${flags}: I decided ${confirmed} myself and left ${left} as it suggested.`;
}

/** The rules the email doesn't list, in a sentence, or nothing. */
function notListed(h: Handoff, inWords = false) {
  const n = h.notListed;
  const parts = [
    n.passed && `${counted(n.passed, "rule", "rules", inWords)} the contract meets`,
    n.preferredHandled && `${counted(n.preferredHandled, "Preferred rule", "Preferred rules", inWords)} I’m handling`,
    n.preferredDismissed && `${counted(n.preferredDismissed, "Preferred rule", "Preferred rules", inWords)} I dismissed`,
  ].filter(Boolean) as string[];
  return parts.length ? list(parts) : "";
}

/** The closing line's meaning, with the check's date the only date, and the decisions in it. */
function closing(h: Handoff, c: Ctx) {
  return `ClauseCheck checked ${contract(c)} on ${formatDate(new Date(c.ranAt))} against your playbook (${c.rules} rules, approved ${PLAYBOOK_APPROVED}) ${decisions(h)} Every quote here was matched word for word against ${attached(c)}. Any document the contract relies on that isn’t attached wasn’t checked.`;
}

const lineTail = (l: HandoffLine) => (l.overrode?.length ? ` ${routingSaid(l.overrode)}` : "");

/** The body: a short letter from the reviewer to counsel, in the first person, with no sign-off (her own email signature
 *  covers it). What she needs from counsel (each item's reason in plain words, said once, then the contract's words, the
 *  rule and the standard fix), what she's handling, what she'll request from the vendor, what isn't listed, and one
 *  closing sentence on the check: its date (the only date: the email carries the date it's sent), the playbook, the
 *  decisions, and what wasn't checked. No leading spaces, never two blank lines in a row, so a paste keeps it. */
function letter(h: Handoff, c: Ctx) {
  const n = h.items.length;
  const out: string[] = ["Hi,", ""];
  out.push(
    n
      ? `I’ve checked the attached contract against your playbook with ClauseCheck. ${cap(word(n))} ${n === 1 ? "point needs" : "points need"} your review; ${n === 1 ? "it’s" : "they’re"} below with the contract’s exact words and your standard fix.`
      : "I’ve checked the attached contract against your playbook with ClauseCheck. Nothing needs your review this time; here’s what I’m doing with the rest.",
  );
  if (n) {
    out.push("", "What I need from you:");
    h.items.forEach((it, i) => {
      out.push("", `${i + 1}. ${it.title} (${it.tag}). ${why(it, c).filter((s) => s !== "Your playbook has no standard fix for it." || !it.standardFix).join(" ")}`.trimEnd());
      out.push(...quoteLines(it, "The contract, "));
      if (it.ruleText) out.push(`Your rule: ${it.ruleText}`);
      if (it.standardFix) out.push(`Your standard fix: “${it.standardFix}”`);
    });
  }
  if (h.handled.length || h.dismissed.length) {
    out.push("", "What I’m handling:");
    for (const l of h.handled) out.push(`- ${l.title}: I’ll send your standard fix.${lineTail(l)}`);
    for (const l of h.dismissed) out.push(`- ${l.title}: I’ve dismissed it (${l.reason ?? "no reason given"}).${lineTail(l)}`);
  }
  if (h.toRequest.length) {
    out.push("", "What I’ll request from the vendor:");
    for (const l of h.toRequest) out.push(`- ${cap(docs(l.documents!))}, for ${l.title}. The contract meets the rule but relies on ${l.documents!.length === 1 ? "it" : "them"}.`);
  }
  const nl = notListed(h, true);
  out.push("", `${nl ? `I haven’t listed ${nl}. ` : ""}${closing(h, c)}`);
  return out.join("\n");
}

export function buildHandoff(input: HandoffInput): Handoff {
  // `prepared` no longer shows in the body (Dec 17): the email carries the date it is sent.
  const { run, documents, playbook, vendor, decisions } = input;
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

  // ---- The body, plain text: a short letter from the reviewer (Adi's pick, Dec 17, /proto/handoff5) ----
  const body = letter({ subject, body: "", tally, items, handled, dismissed, toRequest, notListed, attachments: [], contract }, { docs: documents.length, rules: playbook.rules.length, ranAt: run.ranAt, reviewer });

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
