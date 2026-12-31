import { type Draft, clientText, questions, checks } from "./rules.ts";
import { initial, calculate, empty, clientPlan, type Plan } from "./plan.ts";
import { money, currencies, totals } from "./ledger.ts";
import { CopyAction } from "./Evidence.tsx";
export function Simulator({
  draft,
  update,
  copy,
  back,
}: {
  draft: Draft;
  update: (x: Plan) => void;
  copy: (x: string) => Promise<boolean>;
  back: () => void;
}) {
  const plan =
    draft.plan ||
    initial(
      draft.rows
        .filter((r) => !r.removed && r.kind === "Agreed work" && !r.ai)
        .map((r) => r.text),
    );
  const change = (patch: Partial<Plan>) => update({ ...plan, ...patch });
  const fmt = (n: number) => money(n, plan.currency);
  function number(
    key:
      | "rate"
      | "cap"
      | "capacity"
      | "cost"
      | "expenses"
      | "weeks"
      | "target"
      | "actual",
    name: string,
    max = 9999999,
    zero = false,
  ) {
    const x = plan[key];
    return (
      <label>
        {name}
        <input
          aria-label={name}
          type="text"
          inputMode="decimal"
          maxLength={10}
          placeholder="—"
          value={x}
          onChange={(e) => change({ [key]: e.target.value })}
        />
        {x &&
          (!/^\d{1,7}(?:\.\d{1,2})?$/.test(x) ||
            Number(x) > max ||
            (!zero && !Number(x))) && (
            <small role="alert">
              {zero
                ? "Enter zero or a positive value"
                : "Enter a positive value"}{" "}
              up to {max}, with at most two decimals.
            </small>
          )}
      </label>
    );
  }
  function result(alt: boolean) {
    try {
      const v = calculate(plan, alt);
      return (
        <>
          <h3>{fmt(v.fee)}</h3>
          <p>
            {v.hours} hours ·{" "}
            {v.weeks === null ? "Capacity needed" : v.weeks + " working weeks"}
          </p>
          {v.gap !== null && (
            <p>
              {fmt(Math.abs(v.gap))} {v.gap < 0 ? "over budget" : "remaining"}
            </p>
          )}
          {v.late && <strong>Beyond your delivery window</strong>}
          <p>
            Private contribution
            <br />
            <b>
              {v.profit === null
                ? "Costs needed"
                : fmt(v.profit) + " · " + v.margin!.toFixed(1) + "%"}
            </b>
          </p>
          {v.low && <p className="fieldError">Below your target margin</p>}
          <details>
            <summary>Client version</summary>
            <pre>{clientText(clientPlan(plan, alt))}</pre>
            <CopyAction
              label="Copy option"
              value={clientText(clientPlan(plan, alt))}
              copy={copy}
            />
          </details>
        </>
      );
    } catch (e) {
      return (
        <p>
          {(e as Error).message === "Enter a valid amount"
            ? "Enter valid hours and selling rate. Check any limits or costs you entered."
            : (e as Error).message}
        </p>
      );
    }
  }
  return (
    <section className="simulation">
      <div className="line">
        <h2>ScopeLab · Compare plans</h2>
        <button onClick={back}>Back to brief</button>
      </div>
      <p>
        Use your own estimates. This planning copy stays separate from the
        agreement. Save privately to keep it.
      </p>
      {draft.rows.filter((r) => !r.removed && r.kind === "Agreed work" && !r.ai)
        .length > 40 &&
        !draft.plan && (
          <p className="fieldError">
            Showing the first 40 deliverables. Group or split the work before
            quoting.
          </p>
        )}
      {draft.ledger && (
        <p>
          Recorded agreement ·{" "}
          {money(totals(draft.ledger).agreed, draft.ledger.currency)} ·{" "}
          {totals(draft.ledger).delivery}
        </p>
      )}
      <div className="simGrid">
        <div>
          <div className="inputs">
            <label>
              Currency
              <select
                aria-label="Currency"
                value={plan.currency}
                onChange={(e) => change({ currency: e.target.value })}
              >
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {number("rate", "Selling rate / hour")}
            {number("cap", "Budget cap", 9999999, true)}
            {number("capacity", "Hours / week", 1000)}
            {number("weeks", "Available weeks", 1000)}
          </div>
          <h3>Deliverables</h3>
          <p className="caption">
            All items form the original. Untick an item to defer it in the
            alternative. Check names before sharing.
          </p>
          {plan.lines.map((l, i) => {
            const patch = (x: Partial<typeof l>) =>
              change({
                lines: plan.lines.map((w, j) => (j === i ? { ...w, ...x } : w)),
              });
            return (
              <div className="workLine" key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={l.included}
                    onChange={() => patch({ included: !l.included })}
                    aria-label={"Include item " + (i + 1)}
                  />{" "}
                  {i + 1}
                </label>
                <input
                  aria-label={"Deliverable " + (i + 1)}
                  value={l.name}
                  maxLength={500}
                  placeholder="Work item"
                  onChange={(e) => patch({ name: e.target.value })}
                />
                <input
                  aria-label={"Effort " + (i + 1)}
                  inputMode="decimal"
                  maxLength={8}
                  placeholder="Hours"
                  value={l.hours}
                  onChange={(e) => patch({ hours: e.target.value })}
                />
                <select
                  aria-label={"Dependency " + (i + 1)}
                  value={l.requires}
                  onChange={(e) => patch({ requires: e.target.value })}
                >
                  <option value="">Independent</option>
                  {plan.lines.map(
                    (_, j) =>
                      j !== i && (
                        <option key={j} value={j + 1}>
                          Needs #{j + 1}
                        </option>
                      ),
                  )}
                </select>
                <button
                  disabled={
                    plan.lines.length === 1 ||
                    plan.lines.some((x) => +x.requires === i + 1)
                  }
                  onClick={() =>
                    change({
                      lines: plan.lines
                        .filter((_, j) => j !== i)
                        .map((x) =>
                          +x.requires > i + 1
                            ? { ...x, requires: String(+x.requires - 1) }
                            : x,
                        ),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            );
          })}
          <button
            className="outline"
            disabled={plan.lines.length >= 40}
            onClick={() => change({ lines: [...plan.lines, empty()] })}
          >
            + Add deliverable
          </button>
          <h3>Profitability Guardian</h3>
          <p className="caption">
            Private estimates. Enter zero for no expenses. Costs use the same
            hourly basis and fixed expenses in both options.
          </p>
          <div className="inputs">
            {number("cost", "Internal cost / hour", 9999999, true)}
            {number("expenses", "Fixed expenses", 9999999, true)}
            {number("target", "Target margin %", 100, true)}
            <label>
              Project stage
              <select
                aria-label="Project stage"
                value={plan.stage}
                onChange={(e) => change({ stage: e.target.value })}
              >
                {["Planning", "Active", "Completed", "Archived"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {number("actual", "Actual hours", 40000)}
          </div>
          {["Completed", "Archived"].includes(plan.stage) && (
            <div className="privacyLine">
              <b>Closeout review</b>
              <p>
                {checks(draft.rows).filter((r) => !r.done).length} unchecked
                deliverables · {questions(draft.rows).length} unanswered brief
                questions ·{" "}
                {draft.ledger?.orders.filter((o) => !o.decision).length || 0}{" "}
                pending proposals.
              </p>
              <p>
                {draft.ledger
                  ? "Confirm the final terms with the client."
                  : "No agreement recorded."}{" "}
                {plan.actual
                  ? "Review actual hours before saving."
                  : "Enter actual hours for a comparison."}{" "}
                Save a version for Insights. Stage changes never approve work.
              </p>
            </div>
          )}
        </div>
        <aside className="scenario" aria-live="polite">
          {[false, true].map((b) => (
            <article key={String(b)}>
              <small>{b ? "Alternative" : "Original"}</small>
              {result(b)}
            </article>
          ))}
        </aside>
      </div>
    </section>
  );
}
