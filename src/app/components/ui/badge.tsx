import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

const badgeVariants = cva(
 "inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        default:
 "border-border bg-card text-accent-foreground",
        secondary:
 "border-border bg-card text-foreground-secondary",
        destructive:
 "border-border bg-card text-destructive [&:not(:has(svg))]:before:size-2 [&:not(:has(svg))]:before:rounded-full [&:not(:has(svg))]:before:bg-current [&:not(:has(svg))]:before:content-['']",
        success:
 "border-border bg-card text-(--wv-status-passed) [&:not(:has(svg))]:before:size-2 [&:not(:has(svg))]:before:rounded-full [&:not(:has(svg))]:before:bg-current [&:not(:has(svg))]:before:content-['']",
        warning:
 "border-border bg-card text-(--wv-status-waiting) [&:not(:has(svg))]:before:size-2 [&:not(:has(svg))]:before:rounded-full [&:not(:has(svg))]:before:bg-current [&:not(:has(svg))]:before:content-['']",
        outline:
 "text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
