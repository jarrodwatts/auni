// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// alert-dialog.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
"use client";

import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import {
  dialogContentClass,
  dialogOverlayClass,
  dialogPhoneSheetClass,
  dialogViewportFitClass,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * A question that must be answered before anything else: Halo's sheet (dialog.tsx), no close,
 * over a deeper veil than a sheet's (`scrim-ask`) that softens the page out of focus, so the
 * question is the one sharp thing and nothing behind it (an ink pill on a card) competes with its
 * answers. It opens with focus on its
 * question (focusDialogTitle), not on an answer: no answer looks chosen before the owner reaches
 * it, Tab goes to the first, and a stray Enter does nothing.
 */
function AlertDialog({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Root>) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

function AlertDialogContent({
  className,
  overlayClassName,
  sheetOnPhone = false,
  onOpenAutoFocus = focusDialogTitle,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
  overlayClassName?: string;
  /** Up from the bottom edge on a phone, as every Halo sheet is. */
  sheetOnPhone?: boolean;
}) {
  return (
    <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal">
      <AlertDialogPrimitive.Overlay
        data-slot="alert-dialog-overlay"
        className={cn(dialogOverlayClass, "bg-scrim-ask backdrop-blur-xs", overlayClassName)}
      />
      <AlertDialogPrimitive.Content
        data-slot="alert-dialog-content"
        className={cn(
          dialogContentClass,
          dialogViewportFitClass,
          sheetOnPhone && dialogPhoneSheetClass,
          className,
        )}
        onOpenAutoFocus={onOpenAutoFocus}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn("flex flex-col gap-1.5 text-left", className)}
      {...props}
    />
  );
}

/**
 * A question's words set as a typographer would: a straight apostrophe between letters becomes
 * ’, so a chat's own title ("I'm going...") sits right inside the question's curly quotes.
 */
const typeset = (words: React.ReactNode) =>
  typeof words === "string" ? words.replace(/(\p{L})'(\p{L})/gu, "$1\u2019$2") : words;

function AlertDialogTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn("text-title text-pretty text-ink outline-none", className)}
      {...props}
    >
      {typeset(children)}
    </AlertDialogPrimitive.Title>
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("text-body text-pretty text-ink-2 sm:text-ui", className)}
      {...props}
    />
  );
}

function AlertDialogAction({
  className,
  variant = "primary",
  size = "lg",
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    // The class goes through Button so it merges over the variant's, not beside it.
    <Button variant={variant} size={size} className={className} asChild>
      <AlertDialogPrimitive.Action data-slot="alert-dialog-action" {...props} />
    </Button>
  );
}

function AlertDialogCancel({
  className,
  variant = "secondary",
  size = "lg",
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    // The class goes through Button so it merges over the variant's, not beside it.
    <Button variant={variant} size={size} className={className} asChild>
      <AlertDialogPrimitive.Cancel data-slot="alert-dialog-cancel" {...props} />
    </Button>
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
};
