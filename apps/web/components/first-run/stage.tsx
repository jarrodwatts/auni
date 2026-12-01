"use client";

import { ChevronLeft, Info } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";

import { Auni, type AuniHandle, type AuniState } from "@/components/brand/auni";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** A step's column: a phone's width on any screen. */
const COLUMN = "mx-auto w-full max-w-[22.5rem]";

/**
 * Each first-run step before the take (lending Auni their AI, signing in to it, bringing a
 * wallet) as one place: Auni, a title under it, what the step shows, and its one way on
 * (`action`). Auni and the title hold still while what's under them comes and goes (the code once
 * a sign-in starts, the wallet once a key is read): they stand a third of the way down the room
 * the page leaves, and the rest flows from under the title, so only a step too tall for the room
 * lifts them. On a phone the way on sits at the thumb, as a
 * chat's box does, with whatever goes with it just over it (the code it copies, the line that
 * says where a key stays). A step that can be left has a way back in the page's own top corner.
 *
 *   computer                                phone
 *   <                                       <
 *                  (o)
 *            Bring your wallet                         (o)
 *   [ Private key              (Paste) ]         Bring your wallet
 *       (lock) Stays on this computer      [ Private key            (Paste) ]
 *   (          Use this wallet         )
 *
 *                                              (lock) Stays on this computer
 *                                          (        Use this wallet         )
 */
export function FirstRunStage({
  mascot,
  title,
  back,
  dialog = false,
  action,
  children,
}: {
  readonly mascot: AuniState;
  /** Words, or an AI's mark and name. */
  readonly title: ReactNode;
  /** The way back, when the step can be left (`BackButton`). */
  readonly back?: ReactNode;
  /** The step is a dialog's whole page: its title is the dialog's. */
  readonly dialog?: boolean;
  /** The one way on: under the rest on a computer, at the foot of a phone's screen. */
  readonly action?: ReactNode;
  readonly children?: ReactNode;
}) {
  const heading = (
    <h1 className="text-center text-title text-balance text-ink outline-none">{title}</h1>
  );
  return (
    <section className="relative h-full min-h-0 overflow-hidden bg-paper">
      <div className="absolute inset-0 flex flex-col overflow-y-auto px-4 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-12 sm:pb-16">
        {/* Rows: room over Auni and the title, them, and room under them that what the step
            shows flows into, at 1:2. The way on is in that room too, at its foot on a phone, so
            Auni and the title stand at the same height on every step however much the way on
            holds; only a step too tall for the room lifts them. */}
        <div className="grid flex-1 grid-rows-[1fr_auto_2fr]">
          <div className={cn(COLUMN, "row-start-2 flex flex-col items-center")}>
            <Auni state={mascot} size={56} />
            <div className="mt-6">
              {dialog ? <DialogTitle asChild>{heading}</DialogTitle> : heading}
            </div>
          </div>
          <div className="row-start-3 flex flex-col pt-8 sm:pt-10">
            {children ? <div className={COLUMN}>{children}</div> : null}
            {action ? (
              <div className={cn(COLUMN, "mt-auto pt-4 sm:mt-0", children ? "sm:pt-5" : "sm:pt-0")}>
                {action}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {back}
    </section>
  );
}

/**
 * The first take's place, as a new take's (conversation-welcome.tsx's `TakeHero`): on a computer
 * the box's top edge 5rem above the middle of the page, Auni and the question just over it and
 * the starting points just under it, neither in its flow. On a phone the box is at the thumb,
 * where a chat's is, the points just over it, and Auni and the question in the middle of the rest,
 * the points again out of its flow. So the points never move Auni, the question or the box. With
 * none under it (a start that was lost), the box and what's over it are the whole page, centred
 * on a computer as any step is (the launch that failed covered the page, so nothing is seen to
 * move). One axis: all of it centred, in a column of 40rem. A way in that is not a take (Bring
 * your wallet) is `corner`: the page's top end corner, out of the take, where a step's way back
 * is at the other.
 *
 *   computer                                       phone
 *                                 (Bring wallet)                      (Bring wallet)
 *                    (o)                                       (o)
 *              What’s your take?                         What’s your take?
 *   ( I think…                           (^) )   <- 50% - 5rem
 *       (B) BTC fell 1.7% today. Why?                (B) BTC fell 1.7% today. Why?
 *       (P) A December rate cut at 66%. Test it      (P) A December rate cut at 66%. Test it
 *                                                  ( I think…                       (^) )
 */
export function TakeStage({
  auni,
  mascot,
  question,
  box,
  points,
  corner,
}: {
  /** Auni reads along: it leans toward what this handle points it at (the take's caret). */
  readonly auni?: Ref<AuniHandle>;
  readonly mascot: AuniState;
  /** The take's own question, at 32/400. */
  readonly question: string;
  readonly box: ReactNode;
  readonly points?: ReactNode;
  readonly corner?: ReactNode;
}) {
  const anchored = points != null;
  return (
    <section className="relative h-full min-h-0 overflow-hidden bg-paper">
      <div
        className={cn(
          "absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-12",
          anchored
            ? "sm:pt-0 sm:pb-8 sm:before:flex-none sm:before:basis-[max(0px,calc(50%-5rem))] sm:[@media(max-height:34rem)]:before:basis-[max(0px,calc(100%-12rem))]"
            : // Centred a little high, as the eye expects (more room under than over).
              "sm:pt-8 sm:pb-20",
        )}
      >
        <div
          className={cn(
            "relative mx-auto flex w-full max-w-[40rem] flex-1 flex-col sm:flex-none",
            !anchored && "sm:my-auto",
          )}
        >
          <div
            className={cn(
              "flex flex-1 flex-col items-center justify-center pb-[6vh]",
              anchored ? "sm:absolute sm:inset-x-0 sm:bottom-full sm:pb-4" : "sm:flex-none sm:pb-4",
            )}
          >
            {/* One mascot a view: a dialog that brings its own (Bring your wallet) hides this. */}
            <div data-hero-mascot="">
              <Auni
                ref={auni}
                follows={auni !== undefined}
                state={mascot}
                size={56}
                className="mb-4"
              />
            </div>
            <h1 className="text-center text-question text-balance text-ink">{question}</h1>
          </div>
          <div className="relative flex flex-col">
            {box}
            {points ? (
              // On a short phone there's no room over the box, so they follow it.
              <div className="absolute inset-x-0 bottom-full pb-3 sm:static sm:pt-6 sm:pb-0 [@media(max-height:35rem)]:static [@media(max-height:35rem)]:pt-3 [@media(max-height:35rem)]:pb-0">
                {points}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {corner ? <div className="absolute end-3 top-3 z-10 sm:end-5 sm:top-5">{corner}</div> : null}
    </section>
  );
}

/**
 * A step's way back: a chevron, 44px to tap, named for what it does, in the page's own top
 * corner, where a phone's back always is, on a computer too: over the column it floated in the
 * page, on no edge of its own.
 */
export function BackButton({
  label = "Back",
  ...props
}: ComponentProps<typeof Button> & { readonly label?: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="absolute start-2 top-2 z-10 text-ink-2 hover:text-ink sm:start-4 sm:top-4"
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
