// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/ui/switch.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

/**
 * Halo's switch: an ink track when it's on, an ink-3 one when it's off (3:1 on every surface, so
 * an off switch still shows where it is), and a raised knob gliding across in 150ms. 28 x 46 on
 * a phone, 24 x 40 at sm and up; a touch screen gets a 44px hit area over it (globals.css).
 */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch relative inline-flex h-7 w-11.5 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-[background-color] duration-200 ease-standard focus-ring disabled:cursor-not-allowed disabled:opacity-40 data-[state=checked]:bg-ink data-[state=unchecked]:bg-ink-3 sm:h-6 sm:w-10",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-6 rounded-full bg-raised shadow-knob transition-[translate] duration-150 ease-standard data-[state=checked]:translate-x-4.5 data-[state=unchecked]:translate-x-0 sm:size-5 sm:data-[state=checked]:translate-x-4"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
