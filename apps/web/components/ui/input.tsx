// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/input.tsx,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A field's look: T3 Code's raised box with an edge you can see (3:1 on whatever it sits on, where
 * T3's is a faint hairline), at a control's corner, that turns blue with a soft halo as it's typed
 * in. 32px tall, 36px and 16px words on a phone so iOS doesn't zoom. For an `<Input>`, a
 * `<textarea>`, or anything that must look like one; `font-mono` for a key or an address. (A
 * secret the owner types goes in a PrivateInput, components/private-input, which wears this too.)
 */
const inputClass =
  "h-9 w-full min-w-0 rounded-control border border-field-edge bg-field px-[calc(--spacing(3)-1px)] text-touch text-ink shadow-control outline-none transition-[border-color,box-shadow] duration-150 ease-standard placeholder:text-faint focus-field disabled:cursor-not-allowed disabled:opacity-64 disabled:shadow-none aria-invalid:border-destructive/36 sm:h-8 sm:text-ui [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none";

function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" type={type} className={cn(inputClass, className)} {...props} />;
}

export { Input, inputClass };
