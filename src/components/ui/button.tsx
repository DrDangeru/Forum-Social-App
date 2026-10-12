import * as React from "react";
import { buttonVariants, type ButtonVariant, type ButtonSize } from "./buttonVariants";

const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }
>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={buttonVariants({ variant, size, className })}
        ref={ref}
        {...props}
      />
    );
  }
) ;

Button.displayName = "Button";

export { Button };
