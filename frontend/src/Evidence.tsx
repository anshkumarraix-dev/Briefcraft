import { useEffect, useState } from "react";
import {
  Check,
  CircleHelp,
  CircleAlert,
  PenLine,
  Copy,
  ChevronDown,
  ArrowUpRight,
} from "lucide-react";
import { type Row } from "./rules.ts";

import { createPortal } from "react-dom";
const labels = ["Confirmed", "Unclear", "Missing"];
const icons = [Check, CircleAlert, CircleHelp];
export function linkGroup(r: Row) {
  if (r.kind === "Missing" || (!r.quote && !r.manual && !r.reply)) return 2;
  return ["Unclear", "Conflict"].includes(r.kind) ? 1 : 0;
}
export function Untangle() {
  return (
    <div className="untangle" aria-hidden="true">
      <svg viewBox="0 0 190 68" fill="none">
        {labels.map((label, i) => (
          <path
            key={label}
            className={"tone" + i}
            pathLength="1"
            d={
              [
                "M4 28C19 5 56 64 60 34S14 8 31 49S98 11 58 21S57 63 86 38S115 8 185 8",
                "M4 45C45 72 91 4 41 16S29 78 72 48S35 1 47 35S112 34 185 34",
                "M4 16C71 61 73 8 32 32S64 75 61 30S7 56 69 40S111 60 185 60",
              ][i]
            }
          />
        ))}
      </svg>
      <div>
        {labels.map((label, i) => {
          const Icon = icons[i];
          return (
            <span key={label} className={"tone" + i}>
              <Icon />
              {label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
export function Evidence({
  rows,
  active,
  onSelect,
  onEdit,
  onResolve,
}: {
  rows: Row[];
  active?: Row;
  onSelect: (x: Row) => void;
  onEdit: (x: Row) => void;
  onResolve: (x: Row) => void;
}) {
  const [path, setPath] = useState("");
  useEffect(() => {
    let raf = 0;
    function draw() {
      const a = document.querySelector(".letter mark"),
        b = document.querySelector(".point.chosen"),
        box = a?.closest(".letter");
      if (!a || !b || !box || innerWidth <= 760) {
        setPath("");
        return;
      }
      const r = a.getClientRects()[0],
        z = b.getBoundingClientRect(),
        clip = box.getBoundingClientRect();
      if (
        !r ||
        r.y < clip.top - 2 ||
        r.bottom > clip.bottom ||
        z.top < 65 ||
        z.top > innerHeight
      ) {
        setPath("");
        return;
      }
      const y = r.y + r.height / 2,
        end = z.y + z.height / 2,
        x = r.right + 2;
      setPath(
        "M" +
          x +
          " " +
          y +
          " C" +
          (clip.right + 40) +
          " " +
          y +
          " " +
          (z.left - 52) +
          " " +
          end +
          " " +
          (z.left + 1) +
          " " +
          end,
      );
    }
    const refresh = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    refresh();
    const timer = setTimeout(refresh, 320);
    window.addEventListener("resize", refresh);
    window.addEventListener("scroll", refresh, true);
    document.addEventListener("toggle", refresh, true);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh, true);
      document.removeEventListener("toggle", refresh, true);
    };
  }, [active, rows]);
  return (
    <div className="evidence">
      {path &&
        createPortal(
          <svg aria-hidden="true" className="thread">
            <path key={active?.id} d={path} pathLength="1" />
          </svg>,
          document.body,
        )}
      {labels.map((label, i) => {
        const group = rows.filter(
          (r) => r.kind !== "Context" && linkGroup(r) === i,
        );
        const Icon = icons[i];
        return (
          <details key={label} className={"group tone" + i} open>
            <summary>
              <Icon />
              <strong>{label}</strong>
              <span>{group.length}</span>
              <ChevronDown />
            </summary>
            {group.length === 0 && (
              <p className="caption">
                {
                  [
                    "No confirmed work yet.",
                    "No unclear wording identified.",
                    "No missing decisions identified.",
                  ][i]
                }
              </p>
            )}
            {group.map((r) => (
              <div
                className={"point" + (active?.id === r.id ? " chosen" : "")}
                key={r.id}
              >
                <button
                  className="tracePoint"
                  onClick={() =>
                    r.quote && i !== 2
                      ? onSelect(r)
                      : r.question
                        ? onResolve(r)
                        : onEdit(r)
                  }
                >
                  <span>
                    {r.kind === "Excluded" && <b>Excluded · </b>}
                    {r.kind === "Conflict" && <b>Conflict · </b>}
                    {r.ai && <b>Suggestion · </b>}
                    {r.text}
                    {(i === 2 ||
                      !r.quote ||
                      r.quote !== r.text ||
                      r.manual ||
                      r.reply) && (
                      <small>
                        {i === 2
                          ? "To be confirmed"
                          : r.quote
                            ? (r.manual || r.reply
                                ? "Edited · source “"
                                : "“") +
                              r.quote +
                              "”"
                            : "Added by reviewer · no source"}
                      </small>
                    )}
                  </span>
                </button>
                {r.question && (
                  <button
                    aria-label={"Resolve " + r.question}
                    title="Review in ScopeLab"
                    onClick={() => onResolve(r)}
                  >
                    <ArrowUpRight />
                  </button>
                )}
                <button aria-label={"Edit " + r.text} onClick={() => onEdit(r)}>
                  <PenLine />
                </button>
              </div>
            ))}
          </details>
        );
      })}
    </div>
  );
}
export function CopyAction({
  label,
  value,
  copy,
  disabled = false,
  primary = false,
}: {
  label: string;
  value: string;
  copy: (s: string) => Promise<boolean>;
  disabled?: boolean;
  primary?: boolean;
}) {
  const [done, set] = useState(false);
  useEffect(() => {
    if (done) {
      const id = setTimeout(() => set(false), 1700);
      return () => clearTimeout(id);
    }
  }, [done]);
  useEffect(() => set(false), [value]);
  return (
    <button
      disabled={disabled}
      className={(primary ? "primary" : "outline") + (done ? " copied" : "")}
      onClick={async () => set(await copy(value))}
    >
      {done ? (
        <>
          <Check />
          Copied
        </>
      ) : (
        <>
          <Copy />
          {label}
        </>
      )}
    </button>
  );
}
