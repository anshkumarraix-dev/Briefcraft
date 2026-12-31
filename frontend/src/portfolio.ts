import { estimate } from "./plan.ts";
import { totals } from "./ledger.ts";
import { type Draft } from "./rules.ts";
export function portfolio(versions: Draft[]) {
  const unique = new Map<string, Draft>();
  for (const d of versions)
    if (d.projectId && !unique.has(d.projectId)) unique.set(d.projectId, d);
  const current = [...unique.values()].filter(
    (d) => !d.ledger?.sample && d.plan?.stage !== "Archived",
  );
  const fees = new Map<string, { agreed: number; pending: number }>();
  const hours: number[] = [];
  for (const d of current) {
    if (d.ledger) {
      const v = totals(d.ledger),
        prev = fees.get(d.ledger.currency) || { agreed: 0, pending: 0 };
      fees.set(d.ledger.currency, {
        agreed: v.agreed + prev.agreed,
        pending: v.pending + prev.pending,
      });
    }
    const p = d.plan,
      base = p && estimate(p, false);
    if (
      p?.stage === "Completed" &&
      base &&
      Number(p.actual) > 0 &&
      Number(p.actual) <= 40000
    )
      hours.push(Number(p.actual) - base.hours);
  }
  return { current, fees, hours };
}
