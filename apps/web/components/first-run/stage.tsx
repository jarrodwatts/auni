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
 * isn't there): Auni, a title under it, what the step shows, and its one way on (`action`), a
 * pill the column's width. Auni and the title hold still while what's under them comes and goes
 * (the code once a sign-in starts, the wallet once a key is read): they stand a third of the way
 * down the room the page leaves, and what the step shows flows from under the title, so only a
 * step too tall for the room lifts them. The way on is where every first-run step keeps it, as
 * the take keeps its box: on a computer right under what the step shows, one group with it; on a
 * phone at the foot, in thumb's reach, as the reference board docks Use this wallet and Copy. A
 * step that can be left has a way back in the page's corner row (`StageCorner`), where a place's
 * bar puts its own.
 *
 * Auni is the director's for the place the step is in (its `AuniScope`, whose parts report what
 * is true: the AI's sign-in, a secret going in, a try that failed), never a mood picked here. A
 * step about the owner's AI shows the two joined (`beside`, the AI's own mark): what the owner
 * lends Auni, shown rather than said, the link still while the step waits on the owner and
 * running while Auni waits on the AI (`linking`).
 *
 *   computer                                   phone
 *   <                                          <
 *              (o) ── [✦]                                (o) ── [✦]
 *         Sign in to Scripted AI                    Sign in to Scripted AI
 *   [            AUNI-DEMO            ]       [           AUNI-DEMO           ]
 *   (  Copy code and open sign-in     )
 *                                             (  Copy code and open sign-in   )
 */
export function FirstRunStage({
  beside,
  linking = false,
  title,
  back,
  dialog = false,
  action,
  children,
}: {
  /** What Auni is joined to here: the owner's AI, as its own mark (`BrainMark`). */
  readonly beside?: ReactNode;
  /** Auni waits on what's beside it (the AI's sign-in), not on the owner: the link runs. */
  readonly linking?: boolean;
  readonly title: ReactNode;
  /** The way back, when the step can be left (`BackButton`). */
  readonly back?: ReactNode;
  /** The step is a dialog's whole page: its title is the dialog's. */
  readonly dialog?: boolean;
  /** The one way on: under the rest on a computer, at the foot on a phone. */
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
            step however much it shows; only a step too tall for the room lifts them. The way on
            ends that room: at its foot on a phone (`mt-auto`), and on a computer 24px under what
            the step shows. */}
        <div className="grid flex-1 grid-rows-[1fr_auto_2fr]">
          <div className={cn(STATE_COLUMN, "row-start-2 flex flex-col items-center")}>
            {/* The AI's tile is drawn to its box's edge, where Auni's drop rounds off short of it,
                so the pair stands a little closer to the title to read as one head. */}
            <AuniWith
              size={STATE_AUNI}
              direction={direction}
              beside={beside}
              linking={linking}
              className={beside ? "mb-3" : "mb-4"}
            />
            {dialog ? <DialogTitle asChild>{heading}</DialogTitle> : heading}
          </div>
          <div className="row-start-3 flex flex-col">
            {children ? <div className={cn(STATE_COLUMN, "mt-6")}>{children}</div> : null}
            {action ? (
              <StateWayOn className="mt-auto pt-6 sm:mt-6 sm:pt-0">{action}</StateWayOn>
            ) : null}
          </div>
        </div>
      </div>
      {back ? <StageCorner>{back}</StageCorner> : null}
    </section>
  );
}

/**
 * Auni, the director's, and what it's joined to (the owner's AI, as its own mark, the size Auni
 * is), one thin neutral line between them, as a link is drawn: a scene, not a sentence. It holds
 * still while the step waits on the owner (a row of dots read as a loading indicator there).
 * While Auni waits on the AI itself (`linking`: its sign-in under way), a short stroke of ink runs
 * along the line from Auni to the AI, then rests; where motion is reduced, the line alone.
 *
 *   (o) ── [✦]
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
  /** Auni waits on what's beside it, not on the owner: the AI's sign-in is under way. */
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
            className={cn("mx-3", styles.link)}
          />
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
 * where a chat's is, the points just over it, and Auni and the question in the room over them,
 * four parts of it above and one below, so the question and its points read together (the points'
 * room measured, so a different count of them never overlaps; a sheet the box opens takes their
 * place, and Auni moves only for one taller than the room under the question). A start that was
 * lost (`lost`) keeps the box, its words back in it and its Send the way to send them again, and
 * says what happened in the question's place, as a whole-page moment does (Auni at 56, a 20/600
 * title), with no points under it: the box and what's over it are the whole page, centred on a
 * computer as any step is and the box at a phone's thumb (the launch that failed covered the
 * page, so nothing is seen to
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
 *
 *   lost, on a computer
 *                    (o)
 *         Couldn’t confirm it was sent
 *   ( BTC holds 90k                      (^) )
 */
export function TakeStage({
  mascot,
  question,
  lost,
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
  /**
   * What became of the take just sent, when its start was lost, said in the question's place:
   * Auni (sorry, the director's) at 56 over it at 20/600, the box under it holding the words.
   */
  readonly lost?: string;
  readonly box: ReactNode;
  readonly points?: ReactNode;
  readonly corner?: ReactNode;
  /**
   * The page's loading state: it looks the same but takes nothing in (a tap would land on
   * controls about to be replaced).
   */
  readonly preview?: boolean;
}) {
  const anchored = points != null && !lost;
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
              // On a phone, Auni and the question stand in the room over what the box keeps at
              // the thumb (the starting points, --points-room), four parts of it over them to one
              // under, so the question reads with the points it asks about: at two to one it
              // stood some 110px over them and only 16 over the box (2026-12-02 council).
              "flex flex-1 flex-col items-center pb-(--points-room)",
              anchored
                ? "sm:absolute sm:inset-x-0 sm:bottom-full sm:pb-4"
                : cn("sm:flex-none", lost ? "sm:pb-6" : "sm:pb-4"),
            )}
          >
            <div
              aria-hidden
              className={cn(anchored ? "flex-[4_1_0]" : "flex-[1_1_0]", "sm:hidden")}
            />
            {/* One mascot a view: a dialog that brings its own (Bring your wallet) hides this. Its
                place is where a take's Auni flies from into the chat's turn mark as it's sent. */}
            <div data-hero-mascot="">
              <Auni
                follows={!preview}
                {...(mascot ? { mood: mascot } : direction)}
                size={lost ? STATE_AUNI : HERO_AUNI}
                className="mb-4"
              />
            </div>
            {lost ? (
              <h1 className={STATE_TITLE}>{lost}</h1>
            ) : (
              <h1 className="text-center text-question text-balance text-ink">{question}</h1>
            )}
            {/* A sheet the box opens (--sheet-room, composer-popover.tsx) takes the points' place
                and as much of this room as it needs: Auni and the question hold still while it
                fits, 2rem clear of it, and glide up only for one taller than that. */}
            <div
              aria-hidden
              className="min-h-[max(2rem,calc(var(--sheet-room,0px)+2rem-var(--points-room,0px)))] flex-[1_1_0] transition-[min-height] duration-300 ease-standard motion-reduce:transition-none sm:hidden"
            />
          </div>
          <div className="group/hero relative flex flex-col">
            {box}
            {anchored ? (
              // On a short phone there's no room over the box, so they follow it. While a sheet
              // the box opened stands here, they step aside: the sheet never cuts across them.
              // Under the box on a computer they are its own: 12px under it, so the first row's
              // words (8px into it) stand about as far from the box as from each other, one group
              // with it, not a list of links of their own.
              <div
                ref={pointsRoom}
                className="absolute inset-x-0 bottom-full pb-4 transition-opacity duration-150 ease-standard group-has-[[data-slot=composer-control][aria-expanded=true]]/hero:pointer-events-none group-has-[[data-slot=composer-control][aria-expanded=true]]/hero:opacity-0 sm:static sm:pt-3 sm:pb-0 [@media(max-height:35rem)]:static [@media(max-height:35rem)]:pt-3 [@media(max-height:35rem)]:pb-0"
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
    // Gone (a start that was lost shows none), they leave no room behind.
    return () => {
      watch.disconnect();
      stage.style.removeProperty("--points-room");
    };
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
