import React from "react";
import { badgeVariants, type BadgeVariant, type BadgeSize } from "./badge-variants";

export function Badge(
  { className, variant, size, ...props }: React.HTMLAttributes<HTMLDivElement> & { variant?: BadgeVariant; size?: BadgeSize }
) {
  return (
    <div className={badgeVariants({ variant, size, className })} {...props} />
  );
}
