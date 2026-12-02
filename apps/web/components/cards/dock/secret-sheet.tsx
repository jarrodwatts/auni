"use client";

import { ChevronUp } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { PairAgain } from "@/components/auth/pair-again";
import { FieldButton } from "@/components/private-input/field-button";
import { PrivateInput } from "@/components/private-input/private-input";
import { GetKey } from "@/components/private-input/secret-input";
import { usePrivateField } from "@/components/private-input/use-private-field";
import { useAuniReport } from "@/components/brand/director";
import { cn } from "@/lib/utils";

import { Marks, SHEET_COLUMN_CLASS, WaitingLine } from "./move-sheet";
import type { SecretAsk, SheetModel } from "./sheet-model";
import { PlainSheet, type DockedSheet } from "./sheet-motion";

/**
 * Auni asking for a secret, docked above the composer as every ask is (direction.md 5, "Asks
 * use the same sheet"), in the one column every docked sheet stands in. A key is a small form, so it
 * reads down one left edge: its head is the app's logo and Auni's ask, with where to get a key
 * at its end, then the private field, which ends on Paste and, once a key is in, on Save (ink once
 * it looks like a key, by the app's logo and a tick), and Decline as quiet words under it: one
 * field, never a second slab that reads as another. Folded to one line (a phone scrolled far up, or while Auni answers something newer)
 * it is that same head alone, a whole pill 12px over the box: the logo and the words never move.
 * Auni's sentence on why is its reply's; a screen reader hears it with the sheet. What is typed
 * goes only to core's `/private/:id` (see PrivateInput), which saves it and settles the ask; the
 * sheet then sinks, and the thread keeps its row.
 *
 *   .--------------------------------------------------.
 *   | (E) Paste your Elfa key           Get a key  ↗   |
 *   | [ API key                              (Paste) ] |   pasted: [ (E) ▬ ▬ ▬ ▬  ✓ 👁 (Save) ]
 *   |                     Decline                      |
 *   '--------------------------------------------------'
 *   ( (E) Paste your Elfa key                        ^ )   <- folded
 */
export function SecretSheet({
  card,
  model,
  front,
  edge,
  compact = false,
  docked,
  linked,
  onMotion,
  onDecline,
  onSaved,
  onResize,
  onBringForward,
  onExpand,
}: {
  readonly card: SecretAsk;
  readonly model: SheetModel;
  readonly front: boolean;
  /** How far behind the front it waits: 0 in front, else its edge shows (MoveSheetProps.edge). */
  readonly edge: number;
  readonly compact?: boolean;
  /** The dock's room, which Auni looks toward (MoveSheetProps.docked). */
  readonly docked: Element | null;
  /** A chat app's link opened the chat for this card: the cursor goes in its field. */
  readonly linked: boolean;
  readonly onMotion: (motion: DockedSheet | null) => void;
  readonly onDecline: () => void;
  readonly onSaved: () => void;
  readonly onResize: () => void;
  readonly onBringForward: () => void;
  readonly onExpand: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef({ onMotion, onResize });
  useLayoutEffect(() => {
    latest.current = { onMotion, onResize };
  });
  const loaded = usePrivateField(card.field);
  const [declining, setDeclining] = useState(false);
  // In front, it waits on the owner: Auni's director has Auni wait on them, looking toward it.
  useAuniReport(front && !compact && !declining ? { kind: "card", at: docked } : null);
  // Back in front after a decline core couldn't be told of, it waits again: Decline is ready.
  const [wasFront, setWasFront] = useState(front);
  if (front !== wasFront) {
    setWasFront(front);
    if (front) setDeclining(false);
  }
  const whyId = useId();

  useLayoutEffect(() => {
    if (!root.current || !top.current) return undefined;
    latest.current.onMotion(new PlainSheet(root.current, top.current));
    return () => latest.current.onMotion(null);
  }, []);

  // Its field can grow (a key checked, a refusal said): the dock gives it the room.
  useEffect(() => {
    const sheet = root.current;
    if (!sheet) return undefined;
    let height = sheet.offsetHeight;
    const watch = new ResizeObserver(() => {
      if (sheet.offsetHeight === height) return;
      height = sheet.offsetHeight;
      latest.current.onResize();
    });
    watch.observe(sheet);
    return () => watch.disconnect();
  }, []);

  // Opened from a chat app's link to it: the cursor in its field, once it is in front.
  const ready = loaded.kind === "ready";
  useEffect(() => {
    if (linked && front && ready) input.current?.focus({ preventScroll: true });
  }, [front, linked, ready]);

  const decline = () => {
    if (!front || declining) return;
    setDeclining(true);
    onDecline();
  };
  const link = ready ? loaded.field.link : null;
  const wallet = ready && loaded.field.confirms;

  return (
    // In the one column every docked sheet stands in (SHEET_COLUMN_CLASS), so a key and a move
    // share their edges.
    <div className={SHEET_COLUMN_CLASS}>
      <section
        ref={root}
        role="group"
        aria-label={model.aria}
        aria-describedby={model.context ? whyId : undefined}
        aria-hidden={!front || compact || undefined}
        inert={!front || compact}
        data-sheet={model.id}
        data-secret=""
        // Waiting behind the front, it shows only as its edge and the line on it (WaitingLine).
        data-edge={edge > 0 ? edge : undefined}
        className="relative origin-top px-5 pt-6 pb-[50px] text-center sm:px-8"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !front) return;
          event.preventDefault();
          decline();
        }}
      >
        {/* Whole, every corner round, 12px clear of the composer: the section runs on 18px
            under the box's top edge, where the dock is clipped, so the surface stops 30px up. */}
        <div
          aria-hidden
          data-part="surface"
          className={cn(
            "absolute inset-x-0 top-0 bottom-[30px] rounded-sheet bg-sheet shadow-float",
            // Folded, the line is the whole of it: a pill of its own (below).
            compact && "opacity-0",
          )}
        />
        <div ref={top} className="relative transition-opacity duration-200">
          <div className="flex h-7 min-w-0 items-center gap-2.5 text-start text-heading text-ink">
            <SheetHead model={model} />
            {link ? <GetKey href={link} /> : null}
          </div>
          {model.context ? (
            <p id={whyId} className="sr-only">
              {model.context}
            </p>
          ) : null}
          <div className="mt-4 w-full text-left">
            {loaded.kind === "ready" ? (
              <PrivateInput
                named
                headed
                field={loaded.field}
                words={{
                  check: "Check key",
                  preview: "This key signs for",
                  confirm: wallet ? "Add to wallet" : card.action,
                }}
                secondary={{ label: "Decline", busy: declining, onClick: decline, under: true }}
                inputRef={input}
                onDone={onSaved}
              />
            ) : loaded.kind === "loading" ? (
              // The field and Decline under it, so the sheet doesn't grow once it's read.
              <div aria-hidden className="h-28 sm:h-26" />
            ) : (
              <div className="flex flex-col gap-3">
                {loaded.kind === "pair_again" ? (
                  <PairAgain then="Then paste it here." />
                ) : (
                  <p className="text-caption text-ink-2">
                    {loaded.kind === "gone"
                      ? "There's nothing to paste here anymore."
                      : "Couldn't reach Auni. Try again."}
                  </p>
                )}
                <FieldButton tone="quiet" busy={declining} busyLabel="Declining" onClick={decline}>
                  Decline
                </FieldButton>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Folded: its head alone, the logo and words where the open sheet has them, as a whole
          pill 12px over the box (the dock leaves it that room), which opens the sheet again. */}
      <button
        type="button"
        tabIndex={compact ? 0 : -1}
        aria-hidden={!compact}
        onClick={onExpand}
        className={cn(
          "absolute inset-x-0 top-0 z-[3] flex h-[52px] items-center gap-2.5 rounded-full bg-sheet ps-5 pe-4 text-start text-heading text-ink shadow-float transition-opacity duration-150 focus-ring sm:ps-8 sm:pe-6",
          compact ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <SheetHead model={model} />
        <ChevronUp aria-hidden className="size-4 flex-none text-ink-3" />
      </button>

      <WaitingLine model={model} edge={edge} onBringForward={onBringForward} />
    </div>
  );
}

/** Whose key and what Auni asks, the same open and folded: the app's logo, then its caption. */
function SheetHead({ model }: { readonly model: SheetModel }) {
  return (
    <>
      {model.marks[0]?.kind === "app" ? (
        <AppMark id={model.marks[0].app} size={24} bare />
      ) : (
        <Marks marks={model.marks} size={24} on="sheet" />
      )}
      <span className="min-w-0 flex-1 truncate">{model.caption}</span>
    </>
  );
}
