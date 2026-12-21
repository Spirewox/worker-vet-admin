import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

/** The name of a button that shows only an icon, on hover and on focus.
 *  The button keeps its own aria-label: a phone has no hover. */
export const Tip = ({ text, side = "top", children }: { text: string; side?: "top" | "bottom" | "left" | "right"; children: React.ReactElement }) => (
  <Tooltip delayDuration={300}>
    <TooltipTrigger asChild>{children}</TooltipTrigger>
    <TooltipContent side={side} sideOffset={6}>{text}</TooltipContent>
  </Tooltip>
);
