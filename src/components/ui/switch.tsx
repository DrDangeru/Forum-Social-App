"use client"

import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"

import "./switch.css"

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={className ? `switch ${className}` : "switch"}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb className="switch__thumb" />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
