import { totals, money, terms } from "./ledger.ts";
import { clientText, format, questions, type Draft } from "./rules.ts";

export function clientMessage(d: Draft, short = false, voice = "Professional") {
  const items = questions(d.rows).filter(
    (x) => x.selected && x.kind !== "Context",
  );
  if (!items.length) return "No questions selected.";
  const hello = d.client ? "Hi " + d.client + "," : "Hello,";
  const list = items
    .map((x, i) => i + 1 + ". " + x.question)
    .join(short ? "\n" : "\n\n");
  const title = d.title === "Project brief" ? "the project" : d.title;
  if (voice !== "Professional") {
    const intro =
      voice === "Friendly"
        ? "Thanks for sharing your ideas! Could you help me with a few details before I quote?"
        : voice === "Direct"
          ? "Please confirm these points before I finalise the quote."
          : "Quote final karne se pehle, kya aap ye points confirm kar sakte hain?";
    return clientText(
      (short ? "" : "Subject: Details for " + title + "\n\n") +
        hello +
        " " +
        intro +
        "\n\n" +
        list +
        (short
          ? ""
          : "\n\n" +
            (voice === "Hinglish introduction" ? "Dhanyavaad!" : "Thank you!")),
    );
  }
  return clientText(
    short
      ? hello +
          " could you confirm these details for " +
          title +
          "?\n\n" +
          list +
          "\n\nA numbered reply is fine. Thank you!"
      : "Subject: Scope questions for " +
          title +
          "\n\n" +
          hello +
          "\n\nBefore we confirm the scope for " +
          title +
          ", could you clarify the following?\n\n" +
          list +
          "\n\nPlease reply by number. If a decision is still open, we’ll keep it out of the agreed work.\n\nThank you" +
          (d.studio ? ",\n" + d.studio : "!"),
  );
}
export function handoff(d: Draft, reviewed = false) {
  const lines = format(d, "Brief", reviewed).split("\n");
  const fields = [
    d.client && "Prepared for   " + d.client,
    d.studio && "Prepared by   " + d.studio,
    d.reference && "Reference   " + d.reference,
  ].filter(Boolean) as string[];
  if (fields.length) lines.splice(2, 0, ...fields.map(clientText));
  if (d.ledger) {
    const b = d.ledger,
      t = totals(b);
    lines.splice(
      1,
      lines.length - 1,
      b.sample ? "Sample agreement" : "Agreement recorded by preparer",
      ...fields.map(clientText),
      "",
      "Current scope",
      ...terms(b)
        .split("\n")
        .map((s) => "- " + clientText(s)),
      "",
      "Commercial terms",
      "- Agreed fee including accepted changes · " +
        money(t.agreed, b.currency),
      "- Current delivery · " + clientText(t.delivery),
    );
    if (b.deferred?.length)
      lines.push(
        "",
        "Deferred · outside this agreement",
        ...b.deferred.map((q) => "- " + clientText(q) + " — To be confirmed"),
      );
    if (b.orders.some((o) => !o.decision))
      lines.push(
        "- A separate proposal is pending and excluded from this total.",
      );
  }
  return lines.join("\n");
}
export function changes(before: Draft, after: Draft) {
  const items = (d: Draft) =>
    handoff(d)
      .split("\n")
      .slice(2)
      .filter((s) => /^(- |\[[ x]\] |Prepared |Reference )/.test(s));
  const a = items(before),
    b = items(after);
  function minus(x: string[], y: string[]) {
    const left = y.slice();
    return x.filter((line) => {
      const i = left.indexOf(line);
      if (i < 0) return true;
      left.splice(i, 1);
      return false;
    });
  }
  return { added: minus(b, a), removed: minus(a, b) };
}
