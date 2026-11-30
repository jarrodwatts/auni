// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/button.tsx,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

/**
 * Every button in Auni, as classes, for a `<Button>` or anything that must look like one (a
 * link, a Radix trigger, a dialog's action). T3 Code's button, in Auni's words:
 *
 *   primary      blue with white words: the one strong action on a surface (Allow, Send, Save)
 *   secondary    an outlined, raised button: the other way (Cancel, Not now, Copy)
 *   outline      the same look, for a lesser action that still needs an edge
 *   ghost        nothing until pointed at, in a quiet grey: toolbar and row actions
 *   ghost-ink    nothing until pointed at, in ink with grey icons: a toolbar's main controls
 *   destructive  red: something that can't be taken back (Delete, Disconnect)
 *   link         words only, underlined while pointed at
 *
 * Sizes, each one step bigger on a phone: `md` 32px (36 on a phone) anywhere, `sm` 28 in rows
 * and toolbars, `xs` 24, `micro` 20, `lg` 36 for a dialog's or a card's actions; `icon`,
 * `icon-sm`, `icon-xs` and `icon-micro` are square. A control's corner, never a pill unless
 * asked (`pill`). On a touch screen a 44px hit area lies over it, so the box never grows.
 */
const buttonVariants = cva(
  "auni-touch-target relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control border border-transparent font-medium whitespace-nowrap select-none transition-[box-shadow,scale] duration-150 ease-standard focus-ring-control text-touch sm:text-ui [&:active:not([aria-haspopup])]:scale-[0.97] motion-reduce:[&:active:not([aria-haspopup])]:scale-100 disabled:pointer-events-none disabled:opacity-64 aria-disabled:cursor-not-allowed aria-disabled:opacity-64 [&_svg]:pointer-events-none [&_svg]:-mx-0.5 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "border-primary bg-primary text-paper focus-visible:outline-paper shadow-control shadow-primary/24 inset-shadow-highlight hover:bg-primary/90 active:inset-shadow-pressed active:shadow-none disabled:shadow-none",
        secondary:
          "lip border-input bg-field-raised text-foreground shadow-control hover:bg-outline-hover active:shadow-none disabled:shadow-none [&_svg:not([class*='text-'])]:text-muted-foreground",
        outline:
          "lip border-input bg-field-raised text-foreground shadow-control hover:bg-outline-hover active:shadow-none disabled:shadow-none [&_svg:not([class*='text-'])]:text-muted-foreground",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground",
        "ghost-ink":
          "text-foreground hover:bg-accent data-[state=open]:bg-accent [&_svg:not([class*='text-'])]:text-muted-foreground",
        destructive:
          "border-destructive bg-destructive text-paper focus-visible:outline-paper shadow-control shadow-destructive/24 inset-shadow-highlight hover:bg-destructive/90 active:inset-shadow-pressed active:shadow-none disabled:shadow-none",
        link: "h-auto border-0 px-0 underline-offset-4 hover:underline",
      },
      size: {
        micro:
          "h-5 gap-1.5 rounded-item px-[calc(--spacing(1.5)-1px)] text-fine sm:text-fine [&_svg:not([class*='size-'])]:size-3 sm:[&_svg:not([class*='size-'])]:size-3",
        xs: "h-7 gap-1.5 rounded-compact px-[calc(--spacing(2)-1px)] text-ui sm:h-6 sm:text-caption [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-[calc(--spacing(2.5)-1px)] sm:h-7",
        md: "h-9 px-[calc(--spacing(3)-1px)] sm:h-8",
        lg: "h-10 px-[calc(--spacing(3.5)-1px)] sm:h-9",
        icon: "size-9 sm:size-8",
        "icon-sm": "size-8 sm:size-7",
        "icon-xs":
          "size-7 rounded-compact sm:size-6 [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
        "icon-micro": "size-5 rounded-item [&_svg:not([class*='size-'])]:size-3",
      },
      pill: {
        true: "rounded-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      pill: false,
    },
  },
);

type ButtonVariants = VariantProps<typeof buttonVariants>;

function Button({
  className,
  variant = "primary",
  size = "md",
  pill = false,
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
      className={cn(buttonVariants({ variant, size, pill, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants, type ButtonVariants };
