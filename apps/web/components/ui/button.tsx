// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/ui/button.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

/**
 * Every button in Auni, as classes, for a `<Button>` or anything that must look like one (a
 * link, a Radix trigger, a dialog's action). Halo's: every button is a pill.
 *
 *   primary      the main action: an ink pill with paper words (Use this wallet, Review, Copy);
 *                not ready yet, it recedes: a wash pill with its words in 45% ink (`ink-3`, what's
 *                disabled), never a mid-grey slab with white words, the heaviest and least legible
 *                thing on a form that waits for the owner. Every main action that waits,
 *                anywhere, is this one.
 *   secondary    the other way: a wash pill with ink words (Cancel, Not now, Edit)
 *   ghost        words or an icon alone until pointed at: toolbars and a row's actions
 *   destructive  red words on a wash pill: a button that starts something hard to take back
 *                (Disconnect), which then asks
 *   danger       that ask's own answer, the one red fill: a pill with paper words (Delete, in
 *                ConfirmDialog), so doing what can't be undone never looks like a routine ink
 *                action
 *   link         cobalt words, underlined while pointed at
 *
 * Sizes, each a step bigger on a phone: `lg` 52px, a sheet's or a form's main action; `md` 40;
 * `sm` 32 in rows and headers; `xs` 28; `icon`, `icon-sm` and `icon-xs` are round. On a touch
 * screen a 44px hit area lies over it, so the box never grows. Money moves are never a button:
 * they are the hold (components/cards/dock/hold-pill.tsx).
 */
const buttonVariants = cva(
  "auni-touch-target relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none transition-[background-color,color,scale] duration-150 ease-standard focus-ring [&:active:not([aria-haspopup])]:scale-[0.97] motion-reduce:[&:active:not([aria-haspopup])]:scale-100 disabled:pointer-events-none disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-paper hover:bg-ink/88 disabled:bg-wash disabled:text-ink-3 disabled:opacity-100 aria-disabled:bg-wash aria-disabled:text-ink-3 aria-disabled:opacity-100",
        secondary: "bg-wash text-ink hover:bg-ink/8 data-[state=open]:bg-ink/8",
        ghost: "text-ink hover:bg-hover data-[state=open]:bg-hover",
        destructive: "bg-wash text-danger hover:bg-ink/8",
        danger: "bg-danger text-paper hover:bg-danger/88",
        link: "h-auto px-0 text-auni underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-8 px-3.5 text-ui sm:h-7 sm:px-3 sm:text-caption [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-9 px-4 text-body sm:h-8 sm:px-3.5 sm:text-ui",
        md: "h-11 px-5 text-body sm:h-10 sm:text-ui",
        lg: "h-13 px-6 text-body",
        icon: "size-11 sm:size-10",
        "icon-sm": "size-9 sm:size-8",
        "icon-xs":
          "size-8 sm:size-7 [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0 sm:h-auto sm:px-0" }],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonVariants = VariantProps<typeof buttonVariants>;

function Button({
  className,
  variant = "primary",
  size = "md",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  ButtonVariants & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants, type ButtonVariants };
