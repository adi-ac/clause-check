// Word-for-word quote check. Matching ignores only whitespace and line breaks,
// hyphenation at line ends, and straight versus curly quotes. The text shown is
// always the contract's original text for the matched span.

const QUOTE_MAP: Record<string, string> = {
  "‘": "'", "’": "'", "‚": "'", "‛": "'", "′": "'",
  "“": '"', "”": '"', "„": '"', "‟": '"', "″": '"',
};

interface Normalized {
  text: string;
  /** map[i] = index in the original string of normalized character i. */
  map: number[];
}

/** Normalize for matching, keeping a map back to the original characters. */
export function normalize(input: string): Normalized {
  const out: string[] = [];
  const map: number[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];

    // Hyphenation at a line end: "termi-\n  nation" -> "termination".
    if (ch === "-" && /[A-Za-z]/.test(input[i - 1] ?? "")) {
      const rest = input.slice(i + 1);
      const m = /^[ \t]*\r?\n\s*/.exec(rest);
      if (m && /[A-Za-z]/.test(rest[m[0].length] ?? "")) {
        i += 1 + m[0].length;
        continue;
      }
    }

    // Any run of whitespace (spaces, tabs, line breaks, non-breaking spaces) -> one space.
    if (/\s/.test(ch)) {
      let j = i;
      while (j < input.length && /\s/.test(input[j])) j++;
      if (out.length > 0 && j < input.length) {
        out.push(" ");
        map.push(i);
      }
      i = j;
      continue;
    }

    out.push(QUOTE_MAP[ch] ?? ch);
    map.push(i);
    i++;
  }
  return { text: out.join(""), map };
}

export type QuoteMatch =
  | { found: true; original: string }
  | { found: false };

/** Find `quote` in `source`. Returns the source's original text for the matched span. */
export function findQuote(source: string, quote: string): QuoteMatch {
  const q = normalize(quote).text;
  if (q.length === 0) return { found: false };
  const s = normalize(source);
  const at = s.text.indexOf(q);
  if (at === -1) return { found: false };
  const start = s.map[at];
  const end = s.map[at + q.length - 1] + 1;
  return { found: true, original: source.slice(start, end) };
}
