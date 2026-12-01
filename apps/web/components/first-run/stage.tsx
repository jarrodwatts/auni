"use client";

import { ChevronLeft, Info } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Auni, type AuniState } from "@/components/brand/auni";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";

/**
 * A first-run step that stands between the owner and their take (lending Auni their AI, signing
 * in to it, bringing a wallet): the whole page, Auni over a title over the one thing to do, in a
 * column as wide on a computer as on a phone, Auni just where it stands over the take. A step
 * that can be left has a way back in its corner; what explains the step is an (i) by its title.
 *
 *   <
 *                  (o)
 *            Connect your AI (i)
 *      +---------------------------+
 *      | [C] Claude Code (Sign in) |
 *      +---------------------------+
 */
export function FirstRunStage({
  mascot,
  title,
  titleTip,
  back,
  dialog = false,
  children,
}: {
  readonly mascot: AuniState;
  readonly title: string;
  readonly titleTip?: string;
  /** The way back, when the step can be left (`BackButton`). */
  readonly back?: ReactNode;
  /** The step is a dialog's whole page: its title is the dialog's. */
  readonly dialog?: boolean;
  readonly children: ReactNode;
}) {
  const heading = (
    <h1 className="text-center text-title text-balance text-ink outline-none">{title}</h1>
  );
  return (
    <section className="relative h-full min-h-0 overflow-hidden bg-paper">
      {back}
      {/* Auni stands where it stands over the take's question (TakeHero: the box's top 5rem over
          the middle, the question and Auni over that), so going from the take to a step and
          back, only the words under it change; what's under grows down, never moving it. */}
      <div className="absolute inset-0 flex flex-col overflow-y-auto px-4 before:flex-none before:basis-[max(4.5rem,calc(50%-13.25rem))]">
        <div className="mx-auto flex w-full max-w-[22.5rem] flex-col items-center pb-16">
          <Auni state={mascot} size={56} />
          {/* The (i) hangs off the title's end, so the title itself stays centred under Auni. */}
          <div className="relative mt-6">
            {dialog ? <DialogTitle asChild>{heading}</DialogTitle> : heading}
            {titleTip ? (
              <span className="absolute start-full top-1/2 ms-1 -translate-y-1/2">
                <InfoTip tip={titleTip} />
              </span>
            ) : null}
          </div>
          <div className="mt-8 w-full">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** A step's way back: a chevron in the page's top corner, 44px to tap, named for what it does. */
export function BackButton({
  label = "Back",
  ...props
}: ComponentProps<typeof Button> & { readonly label?: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="absolute start-3 top-3 z-10 text-ink-2 hover:text-ink sm:start-5 sm:top-5"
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
