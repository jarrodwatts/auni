"use client";

import { ChevronLeft, Info } from "lucide-react";
import { useCallback, type ComponentProps, type ReactNode } from "react";

import { Auni, type AuniMood, type AuniSize } from "@/components/brand/auni";
import type { Direction } from "@/components/brand/direction";
import { useAuni } from "@/components/brand/director";
import { Tip } from "@/components/page/page";
import { STATE_AUNI, STATE_COLUMN, STATE_TITLE, StateWayOn } from "@/components/page/state-page";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import styles from "./first-run.module.css";

/**
 * Each first-run step before the take (lending Auni their AI, signing in to it, bringing a
 * wallet) as one place, drawn as every whole-page moment is (state-page.tsx: a gate, a page that
 * isn't there): Auni, a title under it, what the step shows, and its one way on (`action`)
 * right under that, a pill the column's width, at every width, so a field, the line on where
 * it goes and the button that sends it read as one group. Auni and the title hold still while
 * what's under them comes and goes (the code once a sign-in starts, the wallet once a key is
 * read): they stand a third of the way down the room the page leaves, and the rest flows from
 * under the title, so only a step too tall for the room lifts them. A step that can be left has
 * a way back in the page's corner row (`StageCorner`), where a place's bar puts its own.
 *
 * Auni is the director's for the place the step is in (its `AuniScope`, whose parts report what
 * is true: the AI's sign-in, a secret going in, a try that failed), never a mood picked here. A
 * step about the owner's AI shows the two joined (`beside`, the AI's own mark): what the owner
 * lends Auni, shown rather than said; the link runs while it is still being made.
 *
 *   <
 *              (o) • • • [✦]              (o)
 *               Scripted AI         Bring your wallet
 *   (           Sign in           )   [ Private key      (Paste) ]
 *                                      (lock) Stays on this computer
 */
export function FirstRunStage({
  beside,
  title,
  back,
  dialog = false,
  action,
  children,
}: {
  /** What Auni is joined to here: the owner's AI, as its own mark (`BrainMark`). */
  readonly beside?: ReactNode;
  readonly title: ReactNode;
  /** The way back, when the step can be left (`BackButton`). */
  readonly back?: ReactNode;
  /** The step is a dialog's whole page: its title is the dialog's. */
  readonly dialog?: boolean;
  /** The one way on, under the rest. */
  readonly action?: ReactNode;
  readonly children?: ReactNode;
}) {
  const direction = useAuni();
  const heading = <h1 className={cn(STATE_TITLE, "outline-none")}>{title}</h1>;
  return (
    <section className="relative h-full min-h-0 overflow-hidden bg-paper">
      <div className="absolute inset-0 flex flex-col overflow-y-auto px-4 pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-12 sm:pb-16">
        {/* Rows: room over Auni and the title, them, and room under them that what the step
            shows flows into, at 1:2, so Auni and the title stand at the same height on every
            step however much the way on holds; only a step too tall for the room lifts them. */}
        <div className="grid flex-1 grid-rows-[1fr_auto_2fr]">
          <div className={cn(STATE_COLUMN, "row-start-2 flex flex-col items-center")}>
            {/* The AI's tile is drawn to its box's edge, where Auni's drop rounds off short of it,
                so the pair stands a little closer to the title to read as one head. */}
            <AuniWith
              size={STATE_AUNI}
              direction={direction}
              beside={beside}
              linking
              className={beside ? "mb-3" : "mb-4"}
            />
            {dialog ? <DialogTitle asChild>{heading}</DialogTitle> : heading}
          </div>
          <div className="row-start-3 flex flex-col">
            {children ? <div className={cn(STATE_COLUMN, "mt-6")}>{children}</div> : null}
            {action ? <StateWayOn>{action}</StateWayOn> : null}
          </div>
        </div>
      </div>
      {back ? <StageCorner>{back}</StageCorner> : null}
    </section>
  );
}

/**
 * Auni, the director's, and what it's joined to (the owner's AI, as its own mark, the size Auni
 * is), three quiet dots between them, as a link is drawn: a scene, not a sentence. While the link
 * is still being made (`linking`), a light runs along the dots from Auni to the AI, so even a
 * still frame reads as a way between the two, never an ellipsis; made, or long past, they rest.
 *
 *   (o) • • • [✦]
 */
export function AuniWith({
  size,
  direction,
  beside,
  linking = false,
  still = false,
  className,
}: {
  readonly size: AuniSize;
  readonly direction: Direction;
  readonly beside?: ReactNode;
  /** The link to what's beside is still being made: the AI isn't signed in yet. */
  readonly linking?: boolean;
  /** A picture of the moment, long past (an older answer's). */
  readonly still?: boolean;
  readonly className?: string;
}) {
  return (
    <div className={cn("flex items-center", className)}>
      <Auni size={size} still={still} {...direction} />
      {beside ? (
        <>
          <span
            aria-hidden
            data-linking={linking && !still ? "" : undefined}
            className={cn("mx-3 flex items-center gap-1.5", styles.link)}
          >
            {[0, 1, 2].map((dot) => (
              <span key={dot} className="size-1 rounded-full" />
            ))}
          </span>
          {beside}
        </>
      ) : null}
    </div>
  );
}

/**
 * The top of a first-run page: a row the height of a place's bar (52px, `PlaceHeader`), with the
 * page's one corner control in it, a step's way back at its start or the take's way in (Bring your
 * wallet) at its end. Both stand on the row's middle, their ink the same distance in from their
 * edge (the chevron sits inside its 44px button, words inside their pill), so the two mirror each
 * other and a step's Back lands where a chat's does on a phone.
 */
function StageCorner({
  end = false,
  children,
}: {
  readonly end?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[52px] items-center ps-2 pe-3 *:pointer-events-auto sm:ps-3 sm:pe-4",
        end && "justify-end",
      )}
    >
      {children}
    </div>
  );
}

/** The take's Auni, over its question: a character, not an icon over 32 px words. */
export const HERO_AUNI = 72;

/**
 * Where every take begins, first run's and each new take's (conversation-welcome.tsx): on a computer
 * the box's top edge 5rem above the middle of the page, Auni and the question just over it and
 * the starting points just under it, neither in its flow. On a phone the box is at the thumb,
 * where a chat's is, the points just over it, and Auni and the question in the middle of the room
 * over them (the points' room measured, so a different count of them never overlaps, and a
 * sheet's, which takes theirs while it's open). With
 * none under it (a start that was lost), the box and what's over it are the whole page, centred
 * on a computer as any step is (the launch that failed covered the page, so nothing is seen to
 * move). One axis: all of it centred, in a column of 40rem. A way in that is not a take (Bring
 * your wallet) is `corner`: the end of the page's corner row (`StageCorner`), out of the take,
 * mirroring a step's way back at its start.
 *
 *   computer                                       phone
 *                                 (Bring wallet)                      (Bring wallet)
 *                    (o)
 *              What’s your take?                                (o)
 *   ( I think…                           (^) )   <- 50% - 5rem   What’s your take?
 *       (B) BTC fell 1.7% today. Why?
 *       (P) A December rate cut at 66%. Test it
 *                                                    (B) BTC fell 1.7% today. Why?
 *                                                    (P) A December rate cut at 66%. Test it
 *                                                  ( I think…                       (^) )
 */
export function TakeStage({
  mascot,
  question,
  box,
  points,
  corner,
  preview = false,
}: {
  /**
   * Auni's mood for a still moment (the page loading); without it, Auni is the take's own, the
   * director's: listening as the owner types, its eyes on the caret.
   */
  readonly mascot?: AuniMood;
  /** The take's own question, at 32/400. */
  readonly question: string;
  readonly box: ReactNode;
  readonly points?: ReactNode;
  readonly corner?: ReactNode;
  /**
   * The page's loading state: it looks the same but takes nothing in (a tap would land on
   * controls about to be replaced).
   */
  readonly preview?: boolean;
}) {
  const anchored = points != null;
  const direction = useAuni();
  const pointsRoom = usePointsRoom();
  return (
    <section
      className="relative h-full min-h-0 overflow-hidden bg-paper"
      data-sheet-room=""
      inert={preview}
      aria-busy={preview || undefined}
    >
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
              // On a phone, Auni and the question stand in the middle of the room over what the
              // box keeps at the thumb: the starting points (--points-room), or a sheet the box
              // opened, whichever is taller (--sheet-room, composer-popover.tsx), so a sheet
              // never cuts across the question; they glide up when one needs the room.
              "flex flex-1 flex-col items-center justify-center pb-[calc(max(var(--points-room,0px),var(--sheet-room,0px))+2rem)] transition-[padding] duration-300 ease-standard motion-reduce:transition-none",
              anchored ? "sm:absolute sm:inset-x-0 sm:bottom-full sm:pb-4" : "sm:flex-none sm:pb-4",
            )}
          >
            {/* One mascot a view: a dialog that brings its own (Bring your wallet) hides this. Its
                place is where a take's Auni flies from into the chat's turn mark as it's sent. */}
            <div data-hero-mascot="">
              <Auni
                follows={!preview}
                {...(mascot ? { mood: mascot } : direction)}
                size={HERO_AUNI}
                className="mb-4"
              />
            </div>
            <h1 className="text-center text-question text-balance text-ink">{question}</h1>
          </div>
          <div className="group/hero relative flex flex-col">
            {box}
            {points ? (
              // On a short phone there's no room over the box, so they follow it. While a sheet
              // the box opened stands here, they step aside: the sheet never cuts across them.
              <div
                ref={pointsRoom}
                className="absolute inset-x-0 bottom-full pb-3 transition-opacity duration-150 ease-standard group-has-[[data-slot=composer-control][aria-expanded=true]]/hero:pointer-events-none group-has-[[data-slot=composer-control][aria-expanded=true]]/hero:opacity-0 sm:static sm:pt-6 sm:pb-0 [@media(max-height:35rem)]:static [@media(max-height:35rem)]:pt-3 [@media(max-height:35rem)]:pb-0"
              >
                {points}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {corner ? <StageCorner end>{corner}</StageCorner> : null}
    </section>
  );
}

/**
 * How much room the starting points take over a phone's box, as `--points-room` on the stage,
 * so Auni and the question stand just over them: nothing while they follow the box (a short
 * phone) or stand under it (a computer).
 */
function usePointsRoom() {
  return useCallback((points: HTMLDivElement | null) => {
    const stage = points?.closest("section");
    if (!points || !stage) return undefined;
    const measure = () =>
      stage.style.setProperty(
        "--points-room",
        getComputedStyle(points).position === "absolute" ? `${points.offsetHeight}px` : "0px",
      );
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(points);
    return () => watch.disconnect();
  }, []);
}

/** The question a take begins with, the same on first run and every new take: by name once known. */
export function takeQuestion(name: string | null | undefined): string {
  return name ? `What’s your take, ${name}?` : "What’s your take?";
}

/**
 * A step's way back: a chevron, 44px to tap, named for what it does, at the start of the page's
 * corner row (`FirstRunStage`'s `back`), where a phone's back always is, on a computer too: over
 * the column it floated in the page, on no edge of its own.
 */
export function BackButton({
  label = "Back",
  ...props
}: ComponentProps<typeof Button> & { readonly label?: string }) {
  return (
    <Button variant="ghost" size="icon" className="text-ink-2 hover:text-ink" {...props}>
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
