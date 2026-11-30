// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/switch.tsx,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

/**
 * T3 Code's switch: 18 x 30 (22 x 38 on a phone), blue when on, the input's grey when off, its
 * knob gliding across in 150ms. Off, it wears a field's edge too, since that grey alone barely
 * shows on a card. A touch screen gets a 44px hit area over it (globals.css).
 */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch relative inline-flex h-5.5 w-9.5 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-[background-color] duration-200 ease-standard focus-ring disabled:cursor-not-allowed disabled:opacity-64 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input data-[state=unchecked]:inset-ring data-[state=unchecked]:inset-ring-field-edge sm:h-4.5 sm:w-7.5",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        // Off, the knob is the page's colour (a grey in the dark); on, the page's colour on blue.
        className="pointer-events-none block size-4.5 rounded-full shadow-knob transition-[translate,background-color] duration-150 ease-standard data-[state=checked]:translate-x-4 data-[state=checked]:bg-background data-[state=unchecked]:translate-x-0 data-[state=unchecked]:bg-knob sm:size-3.5 sm:data-[state=checked]:translate-x-3"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
