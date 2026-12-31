import { useEffect, useRef } from "react";
import { BookOpen, X, ArrowRight } from "lucide-react";

export function Guide() {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem("br.guide.v1")) return;
    } catch {}
    const tip = modal.current;
    tip?.show();
    function away(e: Event) {
      if (
        tip?.open &&
        !tip.matches(":modal") &&
        !tip.contains(e.target as Node)
      )
        tip.close();
    }
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, []);
  function dismiss() {
    try {
      localStorage.setItem("br.guide.v1", "seen");
    } catch {}
    modal.current?.close();
  }
  return (
    <>
      <button
        className="guideOpen"
        title="How to use Pactlume"
        aria-label="Quick guide"
        onClick={() => {
          modal.current?.close();
          modal.current?.showModal();
        }}
      >
        <BookOpen />
        <span>Guide</span>
      </button>
      <dialog
        className="guide"
        aria-labelledby="guideTitle"
        ref={modal}
        onClose={() => {
          try {
            localStorage.setItem("br.guide.v1", "seen");
          } catch {}
        }}
      >
        <div className="line">
          <small>PACTLUME　 /　 QUICK GUIDE</small>
          <button aria-label="Close guide" onClick={() => dismiss()}>
            <X />
          </button>
        </div>
        <h2 id="guideTitle">From message to brief</h2>
        <ol>
          <li>
            <strong>Paste the client’s words</strong>Choose Create brief, or
            open a sample to practise.
          </li>
          <li>
            <strong>We check the scope</strong>Pactlume Intelligence checks for
            gaps and conflicting terms. Select any item to see its source.
          </li>
          <li>
            <strong>Settle open questions</strong>Use ScopeLab to compare
            options. If you’re unsure, copy a question for the client.
          </li>
          <li>
            <strong>Price later requests</strong>Record agreed terms in Changes.
            Quote extra work before starting. Save a version in Projects.
          </li>
        </ol>
        <div className="line">
          <span>Nothing saves automatically.</span>
          <button className="primary" onClick={() => dismiss()}>
            Got it <ArrowRight />
          </button>
        </div>
      </dialog>
    </>
  );
}
