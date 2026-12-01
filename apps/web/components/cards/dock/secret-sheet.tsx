"use client";

import { APP_LISTINGS } from "@auni/shared";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { PairAgain } from "@/components/auth/pair-again";
import { FieldButton } from "@/components/private-input/field-button";
import { PrivateInput } from "@/components/private-input/private-input";
import { usePrivateField } from "@/components/private-input/use-private-field";
import { cn } from "@/lib/utils";

import { Marks } from "./move-sheet";
import type { SecretAsk, SheetModel } from "./sheet-model";
import { PlainSheet, type DockedSheet } from "./sheet-motion";

/**
 * Auni asking for a secret, docked above the composer as every ask is (direction.md 5, "Asks
 * use the same sheet"): the app's mark and Auni's ask as its caption, then the private field the
 * secret is typed into, Decline beside its one button. Auni's sentence on why, and where to get
 * a key, are one tap away under the caption. What is typed goes only to core's `/private/:id`
 * (see PrivateInput), which saves it and settles the ask; the sheet then sinks, and the thread
 * keeps its row.
 */
export function SecretSheet({
  card,
  model,
  front,
  edge,
  compact = false,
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
  readonly edge: boolean;
  readonly compact?: boolean;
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
  const [open, setOpen] = useState(false);
  const [declining, setDeclining] = useState(false);
  // Back in front after a decline core couldn't be told of, it waits again: Decline is ready.
  const [wasFront, setWasFront] = useState(front);
  if (front !== wasFront) {
    setWasFront(front);
    if (front) setDeclining(false);
  }
  const detailsId = useId();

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
    // As wide as what it holds (a field and its button, about 456px) and no wider, centred over
    // the box: a key is a small form, not a money moment, so it leaves no empty shoulders.
    <div className="relative sm:mx-auto sm:max-w-[520px]">
      <section
        ref={root}
        role="group"
        aria-label={model.aria}
        aria-hidden={!front || compact || undefined}
        inert={!front || compact}
        data-sheet={model.id}
        data-secret=""
        className="relative origin-top px-5 pt-6 pb-[46px] text-center sm:px-8"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !front) return;
          event.preventDefault();
          // The innermost thing first: open details shut, and only then does Escape decline.
          if (open) setOpen(false);
          else decline();
        }}
      >
        {/* Whole, every corner round, 8px clear of the composer: the section runs on 18px under
            the box's top edge, where the dock is clipped, so the surface stops 26px up. */}
        <div
          aria-hidden
          className={cn(
            "absolute inset-x-0 top-0 bottom-[26px] rounded-sheet shadow-float transition-colors duration-200",
            // Waiting behind the front, its edge is the wash: another card.
            edge ? "bg-wash" : "bg-sheet",
          )}
        />
        <div ref={top} className="relative">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            className="group/face mx-auto flex h-6 max-w-full items-center justify-center gap-2 rounded-stage text-heading text-ink focus-ring"
          >
            {/* Whose key it is shows once, at the field's start. */}
            <span className="min-w-0 truncate">{model.caption}</span>
            <ChevronDown
              aria-hidden
              strokeWidth={2.25}
              className={cn(
                "size-3.5 flex-none text-ink-3 transition-transform duration-150 group-hover/face:text-ink",
                open && "rotate-180",
              )}
            />
          </button>
          <div
            id={detailsId}
            hidden={!open}
            className="mt-2 w-full text-caption text-pretty text-ink-2"
          >
            {model.context ? <p>{model.context}</p> : null}
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 font-medium text-auni hover:underline focus-ring"
              >
                {getKey(card.app ?? (loaded.kind === "ready" ? loaded.field.app : undefined))}
                <ArrowUpRight aria-hidden className="size-3.5" strokeWidth={2.4} />
              </a>
            ) : null}
          </div>
          <div className="mt-4 w-full text-left">
            {loaded.kind === "ready" ? (
              <PrivateInput
                named
                inField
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
              <div aria-hidden className="h-[124px]" />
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

      {/* One line, which opens the sheet again: on a phone scrolled far up, or while Auni answers
          something the owner said since it was made. */}
      <button
        type="button"
        tabIndex={compact ? 0 : -1}
        aria-hidden={!compact}
        onClick={onExpand}
        className={cn(
          "absolute inset-x-0 top-0 z-[3] flex h-[52px] items-center gap-2.5 px-4 text-left text-body font-medium text-ink transition-opacity duration-150",
          compact ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        {/* Whose key, by its logo alone, as its field shows it. */}
        {model.marks[0]?.kind === "app" ? (
          <AppMark id={model.marks[0].app} size={22} bare />
        ) : (
          <Marks marks={model.marks} size={22} on="sheet" />
        )}
        <span className="min-w-0 flex-1 truncate">{model.caption}</span>
        <ChevronDown aria-hidden className="size-4 rotate-180 text-ink-2" />
      </button>

      {/* Behind the front: its edge to see, a button to bring it forward. */}
      {edge ? (
        <button
          type="button"
          aria-label={`Bring forward: ${model.aria}`}
          onClick={onBringForward}
          className="auni-touch-target absolute inset-x-0 -top-2.5 z-[4] h-4 rounded-t-sheet focus-ring-inset"
        />
      ) : null}
    </div>
  );
}

/** Where to get one, by the app's name: "Get an Elfa key"; "Get a key" for one the web can't name. */
function getKey(app: string | undefined): string {
  const name = APP_LISTINGS.find(({ id }) => id === app)?.name;
  if (!name) return "Get a key";
  return `Get ${/^[aeiou]/iu.test(name) ? "an" : "a"} ${name} key`;
}
