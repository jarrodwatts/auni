"use client";

import { ChevronLeft, Info } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";

import { Auni, type AuniHandle, type AuniState } from "@/components/brand/auni";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Every first-run screen, the take and each step before it (lending Auni their AI, signing in to
 * it, bringing a wallet), as one place: Auni, a title under it, what the step shows, and its one
 * way on (`action`). On a computer it is one column, optically centred on the page; on a phone
 * Auni and the title stand in the middle of what's left, and the way on sits at the thumb, as a
 * chat's box does. A step that can be left has a way back in its corner.
 *
 *   computer                                phone
 *                                           <
 *                  (o)
 *            Bring your wallet                         (o)
 *   [ Paste your private key   (Paste) ]         Bring your wallet
 *       (lock) Stays on this computer      [ Paste your private key (Paste) ]
 *   (          Use this wallet         )      (lock) Stays on this computer
 *
 *                                          (        Use this wallet         )
 */
export function FirstRunStage({
  mascot,
  auni,
  title,
  question = false,
  back,
  dialog = false,
  wide = false,
  action,
  children,
}: {
  readonly mascot: AuniState;
  /** Auni reads along: it leans toward what this handle points it at (the take's caret). */
  readonly auni?: Ref<AuniHandle>;
  readonly title: string;
  /** The take's own question (32/400), where a step has a title (20/600). */
  readonly question?: boolean;
  /** The way back, when the step can be left (`BackButton`). */
  readonly back?: ReactNode;
  /** The step is a dialog's whole page: its title is the dialog's. */
  readonly dialog?: boolean;
  /** As wide as a take's box (40rem), where a step is a phone's width on any screen. */
  readonly wide?: boolean;
  /** The one way on: under the rest on a computer, at the foot of a phone's screen. */
  readonly action?: ReactNode;
  readonly children?: ReactNode;
}) {
  const heading = (
    <h1
      className={cn(
        "text-center text-balance text-ink outline-none",
        question ? "text-question" : "text-title",
      )}
    >
      {title}
    </h1>
  );
  const column = cn("mx-auto w-full", wide ? "max-w-[40rem]" : "max-w-[22.5rem]");
  return (
    <section className="relative h-full min-h-0 overflow-hidden bg-paper">
      {/* The page's padding sets where the middle is: on a computer a little more under than
          over, so the column sits just above the true centre, where the eye takes it to be. */}
      <div className="absolute inset-0 flex flex-col overflow-y-auto px-4 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-12 sm:pt-16 sm:pb-[calc(4rem+8vh)]">
        <div className="relative flex flex-1 flex-col sm:my-auto sm:flex-none">
          {back}
          {/* On a phone Auni and the title take the middle of what the way on leaves, a touch
              high; on a computer they simply lead the column. */}
          <div className="flex flex-1 flex-col pb-[6vh] sm:flex-none sm:pb-0">
            <div className={cn(column, "my-auto flex flex-col items-center sm:my-0")}>
              <Auni ref={auni} follows={auni !== undefined} state={mascot} size={56} />
              <div className="mt-6">
                {dialog ? <DialogTitle asChild>{heading}</DialogTitle> : heading}
              </div>
              {children ? <div className="mt-8 w-full">{children}</div> : null}
            </div>
          </div>
          {action ? (
            // Under a step's title alone it keeps the gap the step's content would.
            <div className={cn(column, "pt-4", children || question ? "sm:pt-6" : "sm:pt-8")}>
              {action}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/**
 * A step's way back: a chevron, 44px to tap, named for what it does. On a phone it is in the
 * screen's top corner, where a phone's back always is; on a computer it stands at the column's
 * top corner, over Auni, so it belongs to the step rather than to an empty page's edge: half the
 * step's 22.5rem column left of the middle, less the 12px its chevron sits in from its own edge.
 */
export function BackButton({
  label = "Back",
  ...props
}: ComponentProps<typeof Button> & { readonly label?: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="absolute -start-2 -top-14 z-10 text-ink-2 hover:text-ink sm:start-[calc(50%-11.25rem-0.75rem)] sm:-top-16"
      {...props}
    >
      <ChevronLeft aria-hidden className="size-5" />
      <span className="sr-only">{label}</span>
    </Button>
  );
}

/**
 * An (i) whose words are one hover, tap or Tab away, and read out after the thing it sits by. A
 * span, not a button: a tap on words toggles a tip (page.tsx's TapTip), where one on a button
 * would only press it.
 */
export function InfoTip({
  tip,
  label = "About this",
}: {
  readonly tip: string;
  readonly label?: string;
}) {
  return (
    <Tip tip={tip}>
      <span
        tabIndex={0}
        className="auni-touch-target relative grid size-6 flex-none cursor-default place-items-center rounded-full text-ink-2 transition-colors hover:text-ink focus-ring"
      >
        <Info aria-hidden className="size-4" />
        <span className="sr-only">
          {label}: {tip}
        </span>
      </span>
    </Tip>
  );
}
