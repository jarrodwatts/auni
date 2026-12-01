// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/ui/input.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A field's look, Halo's: a wash fill at a field's corner (`well`: raised white on a wash
 * surface), with no edge, and a cobalt ring while
 * it's typed in (`focus-field`). 48px tall on a phone with 16px words so iOS doesn't zoom, 44px
 * and 14px at sm and up. For an `<Input>`, a `<textarea>`, or anything that must look like one;
 * `font-mono` for a key or an address. A field that failed says so in red around it. (A secret
 * the owner types goes in a PrivateInput, components/private-input, which wears this too.)
 */
const inputClass =
  "h-12 w-full min-w-0 rounded-field bg-well px-4 text-body text-ink transition-[background-color] duration-150 ease-standard placeholder:text-ink-2 focus-field disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:outline-solid aria-invalid:outline-danger sm:h-11 sm:text-ui [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none";

function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" type={type} className={cn(inputClass, className)} {...props} />;
}

export { Input, inputClass };
