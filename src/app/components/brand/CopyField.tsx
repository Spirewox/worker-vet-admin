import { useEffect, useState } from "react";
import { plainLink } from "../../lib/shortLink";
import { Icon } from "./icons";
import { Tick } from "./Dropdown";

/** A link to pass on. The button says so once it is copied. */
export const CopyField = ({ label, url }: { label: string; url: string }) => {
  const [state, setState] = useState<"ready" | "copied" | "failed">("ready");
  useEffect(() => {
    if (state === "ready") return;
    const t = setTimeout(() => setState("ready"), 2400);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setState("copied"); } catch { setState("failed"); }
  };
  return (
    <div className="wv-copy">
      <span className="wv-copy__label">{label}</span>
      <div className="wv-copy__row">
        <a href={url} target="_blank" rel="noopener noreferrer">{plainLink(url)}</a>
        <button type="button" onClick={copy} aria-label={`Copy the link, ${plainLink(url)}`}>
          {state === "copied" ? <Tick /> : <Icon name="copy" className="w-4 h-4" />}
          <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Not copied" : "Copy"}</span>
        </button>
      </div>
    </div>
  );
};
