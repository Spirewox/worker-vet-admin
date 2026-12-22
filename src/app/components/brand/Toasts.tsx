import { ToastContainer, cssTransition, type CloseButtonProps, type IconProps } from "react-toastify";
import { Icon } from "./icons";

// A toast rises from 8 px below and fades, as everything else here does.
const rise = cssTransition({ enter: "wv-toast-in", exit: "wv-toast-out", collapseDuration: 200 });

const MARKS: Record<string, string> = { success: "passed", error: "failed", warning: "alert" };
const Mark = ({ type }: IconProps) => (
  <span className="wv-toasts__mark" data-type={type}><Icon name={MARKS[type] ?? "notification"} filled className="w-4 h-4" /></span>
);

const Close = ({ closeToast }: CloseButtonProps) => (
  <button type="button" className="wv-toasts__close" aria-label="Close this message" onClick={closeToast}><Icon name="failed" filled className="w-4 h-4" /></button>
);

/** Short messages at the foot of the screen. Put this once, at the top of the app. */
export const Toasts = () => (
  // A press here stays here. Otherwise an open window takes it for a press
  // outside itself, and closes with whatever was typed in it.
  <div className="wv-toasts" onPointerDown={(e) => e.stopPropagation()}>
    <ToastContainer position="bottom-right" transition={rise} icon={Mark} closeButton={Close} role="status" limit={3} aria-label="Messages" />
  </div>
);
