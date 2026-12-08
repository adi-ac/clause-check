// Take out the sentence of a finding's reason that only restates the playbook's rule, since the flag box
// (flag-box.tsx) shows the rule in its own row. Adi's change to Ledger, Dec 8.
//
// Why this is sound: the findings prompt (lib/analyzers/prompt.ts) asks for the reason as "what the contract
// says and how it compares with the rule", addressing the reviewer as "you" and saying "your playbook". So the
// comparison is the sentence that names the playbook, and it takes two shapes in the saved runs:
//   - the playbook as the subject, one clause: "Your playbook caps renewal increases at 7%." That only restates
//     the rule, and goes.
//   - a verdict, or the playbook plus a finding: "That meets your playbook's Net 30 standard.", "Your playbook
//     wants a 7% cap, and nothing here sets any cap." These say something the rule row doesn't, and stay.
// A sentence goes only if it starts "Your playbook", has no second clause (", and", ", but", ";", "while",
// "whereas", "although") and isn't the reason's only sentence. restatement.test.ts runs this over every
// saved run. The structured alternative, a separate field for the comparison in the prompt's output, would
// need the pipeline changed and every contract run again.

// A sentence ends at . ! or ? (and any closing quote) followed by a space and a capital, so "99.9%",
// "§4.3" and "U.S." inside a sentence don't split it.
const BOUNDARY = /(?<=[.!?]["”’)]?)\s+(?=[A-Z"“(§])/;
const SECOND_CLAUSE = /,\s*(and|but|yet|so)\b|;|\b(while|whereas|although|though)\b/i;

export function sentences(text: string) {
  return text.trim().split(BOUNDARY).map((s) => s.trim()).filter(Boolean);
}

/** True for a sentence whose only job is to say what the playbook requires. */
export function restatesRule(sentence: string) {
  return /^your playbook\b/i.test(sentence) && !SECOND_CLAUSE.test(sentence);
}

/** The reason without its rule-restating sentences; never empty. */
export function withoutRestatement(reason: string) {
  const all = sentences(reason);
  const kept = all.filter((s) => !restatesRule(s));
  return kept.length && kept.length < all.length ? kept.join(" ") : reason;
}
