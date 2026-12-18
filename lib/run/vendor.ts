// The vendor's name from a contract's parties line (Adi, Dec 18: "where a run needs it"): the party that isn't the
// customer, without its legal form. "Northwind Cloud, Inc. (“Provider”) and Halvorsen & Co. (“Customer”)" →
// "Northwind Cloud". Null when the line doesn't say which party is which.

const FORMS = /,?\s+(Inc|Inc\.|LLC|L\.L\.C\.|Ltd|Ltd\.|Limited|Corp|Corp\.|Corporation|GmbH|S\.A\.|B\.V\.|PLC|Co\.)$/i;

export function vendorFromParties(parties: string | undefined): string | null {
  if (!parties) return null;
  const pieces = parties.split(/\s+and\s+/i);
  const named = pieces
    .map((p) => {
      const role = p.match(/[“"(]\s*[“"]?([A-Za-z][\w -]*?)[”"]?\s*[)”"]/)?.[1]?.trim() ?? "";
      const name = p.replace(/\s*\(.*$/, "").replace(/[,;]\s*$/, "").trim();
      return { role, name };
    })
    .filter((x) => x.name);
  const vendor = named.find((x) => x.role && !/customer|client|subscriber|you/i.test(x.role)) ?? null;
  if (!vendor) return null;
  // A description after the name goes: "Trelica Limited, a 1Password company" → "Trelica Limited".
  let name = vendor.name.replace(/^the\s+/i, "").replace(/,\s+(a|an|the)\s.*$/i, "");
  for (let i = 0; i < 2 && FORMS.test(name); i++) name = name.replace(FORMS, "").trim();
  return name || null;
}
