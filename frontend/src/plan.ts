export type Work = {
  name: string;
  hours: string;
  requires: string;
  included: boolean;
};
export type Plan = {
  currency: string;
  rate: string;
  cost: string;
  expenses: string;
  cap: string;
  capacity: string;
  weeks: string;
  target: string;
  actual: string;
  stage: string;
  lines: Work[];
};
export const empty = (name = ""): Work => ({
  name,
  hours: "",
  requires: "",
  included: true,
});
export function initial(names: string[]): Plan {
  return {
    currency: "INR",
    rate: "",
    cost: "",
    expenses: "",
    cap: "",
    capacity: "",
    weeks: "",
    target: "",
    actual: "",
    stage: "Planning",
    lines: names.length
      ? names.slice(0, 40).map((x) => empty(x.slice(0, 500)))
      : [empty()],
  };
}
export function validatePlan(p: Plan) {
  const small = (v: unknown, n = 24) =>
    typeof v === "string" && v.length <= n && !/[\r\n\0]/.test(v);
  if (
    !p ||
    !["INR", "USD", "GBP", "EUR"].includes(p.currency) ||
    !["Planning", "Active", "Completed", "Archived"].includes(p.stage) ||
    ![
      p.rate,
      p.cost,
      p.expenses,
      p.cap,
      p.capacity,
      p.weeks,
      p.target,
      p.actual,
    ].every((x) => small(x)) ||
    !Array.isArray(p.lines) ||
    !p.lines.length ||
    p.lines.length > 40 ||
    !p.lines.every(
      (l) =>
        l &&
        small(l.name, 500) &&
        small(l.hours) &&
        small(l.requires) &&
        typeof l.included === "boolean",
    )
  )
    throw Error("Invalid plan");
}
function num(s: string, zero = false, max = 9999999) {
  if (
    !/^\d{1,7}(?:\.\d{1,2})?$/.test(s) ||
    (!zero && !Number(s)) ||
    Number(s) > max
  )
    throw Error("Enter a valid amount");
  return Math.round(Number(s) * 100);
}
export function calculate(p: Plan, selected: boolean) {
  validatePlan(p);
  const work = p.lines.filter((l) => !selected || l.included);
  if (!work.length) throw Error("Keep at least one item in the alternative.");
  if (work.some((l) => !l.name.trim())) throw Error("Name each deliverable.");
  for (const l of work) {
    const seen = new Set<Work>();
    for (let cur = l; cur.requires;) {
      seen.add(cur);
      const parent = p.lines[Number(cur.requires) - 1];
      if (!parent || seen.has(parent))
        throw Error("Check the dependency for " + l.name + ".");
      if (!work.includes(parent))
        throw Error(
          l.name + " needs " + parent.name + ". Restore it or defer both.",
        );
      cur = parent;
    }
  }
  const hours = work.reduce((v, l) => v + num(l.hours, false, 1000), 0);
  const fee = Math.round((hours * num(p.rate)) / 100);
  if (!fee) throw Error("Check hours and rate.");
  const weeks = p.capacity
    ? Math.ceil(hours / num(p.capacity, false, 1000))
    : null;
  const gap = p.cap ? num(p.cap, true) - fee : null;
  const late =
    weeks !== null && p.weeks ? weeks > num(p.weeks, false, 1000) / 100 : null;
  const profit =
    p.cost && p.expenses
      ? fee -
        Math.round((hours * num(p.cost, true)) / 100) -
        num(p.expenses, true)
      : null;
  const margin = profit === null ? null : (100 * profit) / fee;
  const low =
    margin !== null && p.target
      ? margin < num(p.target, true, 100) / 100
      : null;
  return {
    hours: hours / 100,
    fee,
    weeks,
    gap,
    late,
    profit,
    margin,
    low,
    work,
  };
}
export function estimate(p: Plan, selected: boolean) {
  try {
    return calculate(p, selected);
  } catch {
    return null;
  }
}
export function clientPlan(p: Plan, selected: boolean) {
  const v = calculate(p, selected);
  return [
    "Scope option · " + (selected ? "Alternative" : "Original"),
    ...v.work.map((x) => "• " + x.name),
    "Estimated fee · " + p.currency + " " + (v.fee / 100).toFixed(2),
    v.weeks === null
      ? "Timing to be confirmed"
      : "Estimated working weeks · " + v.weeks,
    "Subject to confirmation. Existing terms stay unchanged.",
  ].join("\n");
}
