// Workervet logo — always the brand file, never typed text or a drawn mark.
import primary from "../../wv/logo/primary.svg";
import symbolUrl from "../../wv/logo/symbol.svg";

// The symbol alone (auth pages). The file is a currentColor mask, so it is
// tinted Vet Blue via mask-image rather than drawn.
export const LogoMark = ({ className = "h-8" }: { className?: string }) => (
  <span
    role="img"
    aria-label="Workervet"
    className={`inline-block bg-primary ${className}`}
    style={{
      aspectRatio: "1 / 1",
      maskImage: `url("${symbolUrl}")`,
      maskRepeat: "no-repeat",
      maskSize: "contain",
      maskPosition: "center",
      WebkitMaskImage: `url("${symbolUrl}")`,
      WebkitMaskRepeat: "no-repeat",
      WebkitMaskSize: "contain",
      WebkitMaskPosition: "center",
    }}
  />
);

// The full lockup. `sub` renders a small qualifier beside the name.
export const Logo = ({
  className = "h-7",
  sub,
}: {
  className?: string;
  /** Kept for old call sites; the lockup is one file now. */
  markClass?: string;
  textClass?: string;
  sub?: string;
}) => (
  <span className="inline-flex items-center gap-2">
    <img src={primary} alt="Workervet" className={className} />
    {sub && (
      <span className="text-label tracking-label uppercase font-semibold text-muted-foreground">
        {sub}
      </span>
    )}
  </span>
);
