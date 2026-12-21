// How the app waits. The mark fills from the tip up, the way a record is
// completed, while the seven traits the test measures pass underneath. Lists
// wait as plain shapes of what is coming, with one light passing over them.
import { useState } from "react";
import { useIsFetching } from "@tanstack/react-query";

const TRAITS = ["Trust", "Integrity", "Accountability", "Communication", "Teamwork", "Ethics", "Confidentiality"];

// The kit's symbol, src/wv/logo/symbol.svg, split so its two parts can move.
const SHIELD = "M7.79 140.61C5.76 151.45 4.91 162.56 3.77 173.52C1.43 196.08 -0.14 218.81 0.1 241.52C0.34 264.44 1.41 287.46 11.13 308.52C13.4 313.45 16.71 318.08 19.81 322.52C26 331.41 32.96 339.53 40.28 347.52C54.19 362.71 69.08 377.03 84.66 390.52C93.94 398.55 103.62 406.07 112.95 414.02C122.28 406.07 131.96 398.55 141.24 390.52C156.82 377.03 171.71 362.71 185.63 347.52C192.94 339.53 199.9 331.41 206.09 322.52C209.19 318.08 212.5 313.45 214.77 308.52C224.49 287.46 225.56 264.44 225.8 241.52C226.04 218.81 224.47 196.08 222.13 173.52C220.99 162.56 220.14 151.45 218.11 140.61Z";

const Mark = () => (
  <svg viewBox="0 0 226 414.02" aria-hidden="true" className="wv-loader__mark">
    <g className="wv-loader__ground">
      <circle cx="112.95" cy="61.18" r="61.1" />
      <path d={SHIELD} />
    </g>
    <g className="wv-loader__fill">
      <path className="wv-loader__shield" d={SHIELD} />
      <circle className="wv-loader__head" cx="112.95" cy="61.18" r="61.1" />
    </g>
  </svg>
);

/** A whole screen or panel that is not ready. `full` takes the height of the window. */
export const Loader = ({ label = "Loading", hint, full }: { label?: string; hint?: string; full?: boolean }) => {
  const [turn, setTurn] = useState(0);
  return (
    <div className="wv-loader" data-full={full || undefined} role="status">
      <span className="wv-loader__stage" onAnimationIteration={(e) => { if (e.animationName === "wv-loader-line") setTurn((t) => t + 1); }}>
        <Mark />
        <span className="wv-loader__line" aria-hidden="true" />
      </span>
      <span className="wv-loader__words">
        <span className="wv-loader__label">{label}</span>
        <span key={turn} className="wv-loader__trait" aria-hidden="true">{hint ?? TRAITS[turn % TRAITS.length]}</span>
      </span>
    </div>
  );
};

/** The same mark at text size, for a button that is working. */
export const LoaderMark = ({ className = "" }: { className?: string }) => (
  <span className={`wv-loader-mark ${className}`} aria-hidden="true"><Mark /></span>
);

const Bone = ({ className = "" }: { className?: string }) => <span className={`wv-bone ${className}`} />;

/** Cards that are on their way. */
export const LoadingCards = ({ count = 3, className = "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6", label = "Loading" }: {
  count?: number; className?: string; label?: string;
}) => (
  <div role="status" aria-label={label} className={`wv-arriving ${className}`}>
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="rounded-card bg-card shadow-resting p-6 flex flex-col gap-4" style={{ "--i": i } as React.CSSProperties}>
        <div className="flex items-center gap-3">
          <Bone className="w-11 h-11 rounded-control" />
          <div className="flex-1 space-y-2"><Bone className="h-4 w-3/5" /><Bone className="h-3 w-2/5" /></div>
        </div>
        <Bone className="h-3 w-full" />
        <Bone className="h-3 w-4/5" />
        <div className="flex gap-3 border-t border-border pt-4"><Bone className="h-10 flex-1" /><Bone className="h-10 w-10" /></div>
      </div>
    ))}
  </div>
);

/** A table that is on its way. */
export const LoadingTable = ({ rows = 5, label = "Loading" }: { rows?: number; label?: string }) => (
  <div role="status" aria-label={label} className="wv-arriving rounded-card bg-card shadow-resting overflow-hidden">
    <div className="flex gap-6 px-6 h-12 items-center bg-(--wv-surface-sunken)">
      <Bone className="h-3 w-24" /><Bone className="h-3 w-16 ml-auto" /><Bone className="h-3 w-16" />
    </div>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-4 px-6 py-4 border-t border-border" style={{ "--i": i } as React.CSSProperties}>
        <Bone className="w-10 h-10 rounded-control shrink-0" />
        <div className="flex-1 space-y-2"><Bone className="h-4 w-2/5 max-w-56" /><Bone className="h-3 w-1/4 max-w-36" /></div>
        <Bone className="h-4 w-16 hidden sm:block" /><Bone className="h-9 w-20" />
      </div>
    ))}
  </div>
);

/** One block of a known height, such as a chart. */
export const LoadingBlock = ({ className = "h-56", label = "Loading" }: { className?: string; label?: string }) => (
  <div role="status" aria-label={label} className={`wv-arriving ${className}`}><Bone className="w-full h-full rounded-control" /></div>
);

/** A thin line along the top of the page while anything is being fetched. */
export const FetchLine = () => {
  const busy = useIsFetching() > 0;
  return <span className="wv-fetchline" data-busy={busy || undefined} aria-hidden="true" />;
};
