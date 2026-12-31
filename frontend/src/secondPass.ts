import { clientText, type Row } from "./rules.ts";

export function publicExcerpt(text: string) {
  return text.split(/(?<=[.!?])(?=\s)/).map(clientText).join("").replace(/[\w.+-]+@[\w.-]+|\+?[\d ()-]{8,}/g, "[redacted]");
}

// Recompute after every redaction so omitted sentences cannot slip back
// into the second field through a derived question or acceptance check.
export function reviewOutline(rows: Row[], excerpt: string) {
  const lines: string[] = [];
  let size = 0, omitted = 0;
  for (const r of rows) {
    if (r.removed || r.ai || r.kind === "Context") continue;
    const line = [r.kind, r.text, r.question, r.check].filter(Boolean).join(" | ");
    if ((!r.quote && r.kind !== "Missing") ||
        (r.quote && !excerpt.includes(r.quote)) ||
        publicExcerpt(line) !== line || size + line.length + 1 > 10000) {
      omitted++;
      continue;
    }
    lines.push(line);
    size += line.length + 1;
  }
  return { text: lines.join("\n"), omitted };
}

// Keep confirmed/unclear sections consistent when a grounded second-pass
// suggestion identifies an unresolved part of a previously asserted term.
// Preserve the original row with evidence and move it out of agreed work.
export function reconcileReview(rows: Row[], suggestions: Row[]): Row[] {
  const result = rows.map(r => ({...r}));
  for (const candidate of suggestions) {
    const s = {...candidate};
    const same = (r: Row) => !!r.quote && r.start < s.start + s.quote.length &&
      s.start < r.start + r.quote.length && !r.removed;
    // A local conflict already provides a blocking decision. Keep its classification.
    if (result.some(r => same(r) && r.kind === "Conflict")) continue;
    const resolved = result.filter(r => same(r) && ["Agreed work","Excluded","Constraints"].includes(r.kind));
    // Don't erase confirmed parts just because a local decision already isolates this same phrase.
    if (result.some(r => same(r) && ["Unclear","Missing"].includes(r.kind) && r.quote === s.quote)) {
      continue;
    }
    if (resolved.length) {
      for (const r of resolved) {
        r.kind = "Unclear";
        r.done = false;
        r.reason = "Review identified an unresolved detail in this term. Confirm it before committing.";
        r.selected = true;
        r.related = [...new Set([...(r.related || []), s.id])];
      }
      s.related = [...new Set([...(s.related || []), ...resolved.map(r=>r.id)])];
    }
    result.push(s);
  }
  return result;
}
