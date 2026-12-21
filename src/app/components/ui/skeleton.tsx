import { cn } from "./utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("wv-bone", className)}
      {...props}
    />
  );
}

export { Skeleton };
