// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ChatComposer.tsx and ComposerPrimaryActions.tsx, commit 50a1a636). MIT License, Copyright (c)
// 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import "./composer.css";

import { MAXIMUM_MESSAGE_CHARACTERS } from "@auni/shared";
import { ListPlus, LoaderCircle } from "lucide-react";
import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { useComposerCaret } from "@/components/app/composer-caret";
import { useComposerDraft } from "@/components/app/composer-drafts";
import { COMPOSER_BOX_SLOT } from "@/components/app/composer-popover";
import {
  COMPOSER_BOX_CLASS_NAME,
  COMPOSER_COLUMN_CLASS_NAME,
  COMPOSER_DOCK_TUCK_PX,
  COMPOSER_PILL_INPUT_CLASS_NAME,
  COMPOSER_PILL_ROW_CLASS_NAME,
  SendArrow,
} from "@/components/app/composer-shell";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** The words grow the box to this tall, then scroll (T3's max-h-52). */
const COMPOSER_MAX_HEIGHT_PX = 208;

function resizeComposerDraft(input: HTMLTextAreaElement): void {
  input.style.height = "0px";
  input.style.height = `${Math.min(input.scrollHeight, COMPOSER_MAX_HEIGHT_PX)}px`;
}

/** A tap anywhere on the box that isn't a control puts the cursor at the end of the draft. */
function focusDraftFromTap(target: EventTarget, input: HTMLTextAreaElement | null): void {
  if (!input || !(target instanceof Element)) return;
  if (target.closest('a, button, input, select, textarea, [role="button"]')) return;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

interface FocusRequest {
  readonly draftKey: string;
  readonly text: string;
  /** The text takes the draft's place: the owner picked these words to send. */
  readonly replace: boolean;
}

let focusRequest: FocusRequest | null = null;
const focusListeners = new Set<() => void>();

/**
 * Focuses the composer with this draft key, now or as soon as it's on screen, with `text` if it's
 * empty, or in place of what's there when `replace`.
 */
export function requestComposerFocus(draftKey: string, text = "", replace = false): void {
  focusRequest = { draftKey, text, replace };
  for (const listener of focusListeners) listener();
}

/** The draft once a focus request lands on it. */
export function draftAfter(current: string, { text, replace }: FocusRequest): string {
  if (!text) return current;
  return replace ? text : current || text;
}

/**
 * Lands a focus request on the box: its draft as draftAfter says, focused with the caret at the
 * end. Returns the draft. React writing new words in puts the caret at their end; words already
 * there (picked twice, or kept from before) would keep it wherever it last was, at the start.
 */
export function landFocusRequest(
  input: Pick<HTMLTextAreaElement, "value" | "focus" | "setSelectionRange">,
  request: FocusRequest,
): string {
  const draft = draftAfter(input.value, request);
  input.focus();
  input.setSelectionRange(draft.length, draft.length);
  return draft;
}

/** What a docked lead (a question Auni is asking) can do with the reply box it sits in. */
interface ComposerLeadControls {
  /** Sends these words as the person's message, leaving any typed draft alone. */
  readonly send: (text: string) => void;
  readonly disabled: boolean;
}

const ComposerLeadContext = createContext<ComposerLeadControls | null>(null);

/** The reply box a docked lead sits in; only valid inside the composer's `lead`. */
export function useComposerLead(): ComposerLeadControls {
  const controls = use(ComposerLeadContext);
  if (!controls) throw new Error("useComposerLead is only for a composer's lead");
  return controls;
}

/**
 * Where Stop is after a press: waiting for the turn to end (it can't be pressed twice, but comes
 * back after `STOP_PENDING_MAX_MS` if the turn never does), or just ended, when whatever takes its
 * place ignores presses for `STOP_LANDED_GUARD_MS`, so a double press on Stop never sends.
 */
type StopPhase = "pending" | "landed" | null;

const STOP_PENDING_MAX_MS = 10_000;
const STOP_LANDED_GUARD_MS = 500;

/** The phase after the turn's state changes: a pending Stop lands when the turn ends. */
export function stopPhaseAfter(phase: StopPhase, running: boolean): StopPhase {
  if (phase === "pending" && !running) return "landed";
  if (phase === "landed" && running) return null;
  return phase;
}

function useStopPhase(running: boolean) {
  const [phase, setPhase] = useState<StopPhase>(null);
  const next = stopPhaseAfter(phase, running);
  if (next !== phase) setPhase(next);
  useEffect(() => {
    if (phase === null) return undefined;
    const timer = setTimeout(
      () => setPhase(null),
      phase === "pending" ? STOP_PENDING_MAX_MS : STOP_LANDED_GUARD_MS,
    );
    return () => clearTimeout(timer);
  }, [phase]);
  return [phase, setPhase] as const;
}

/** On a touch screen a press on Send or Stop leaves the keyboard up. */
function keepFocus(event: PointerEvent<HTMLElement>): void {
  if (event.pointerType !== "mouse") event.preventDefault();
}

interface ComposerProps {
  readonly autoFocus?: boolean;
  readonly busy?: boolean;
  /** Disables both typing and sending (for example, when thread history failed to load). */
  readonly disabled?: boolean;
  /** Persists the draft in sessionStorage under this key so remounts keep it. */
  readonly draftKey?: string;
  readonly initialMessage?: string;
  /** What the words are, for a screen reader: "Message Auni". */
  readonly label?: string;
  /** Inside the box above the words: a question waiting on the person. */
  readonly lead?: ReactNode;
  /** The controls beside Send, at the end of the words' one row: what it may spend, the AI. */
  readonly controls?: ReactNode;
  /** Under the box, at its width: a new take's chip row. */
  readonly below?: ReactNode;
  /**
   * Docked just above the box, out of its flow, so the box never moves for it: a money card's
   * sheet. It sits behind the box, `COMPOSER_DOCK_TUCK_PX` under its top edge, and anything below
   * that line is cut off, so a sheet moved down out of view sinks behind the box.
   */
  readonly dock?: ReactNode;
  /**
   * Starts the box afresh when it changes (the words handed back to edit, say), as a React key
   * would, while what is docked above it carries on: a money sheet mid-move is never redrawn.
   */
  readonly resetKey?: string;
  readonly placeholder: string;
  /** What Send says it does: "Send", or "Start this take". */
  readonly sendLabel?: string;
  /**
   * Send says `sendLabel` in words, a pill, not the arrow: where sending these words again is the
   * moment's one action ("Send again", as a chat's words that may not have reached Auni say it).
   */
  readonly sendWords?: boolean;
  /** Keeps the box grounded and typeable while holding submit until messages finish loading. */
  readonly sendDisabled?: boolean;
  readonly onStop?: () => void;
  readonly onSubmit: (message: string) => void | Promise<void>;
}

/**
 * T3's composer: the box, what docks on its top edge, and what sits under it. The box itself
 * (`ComposerBox`) is drawn afresh on `resetKey`; the dock and what's below are not.
 */
export function Composer({ below, dock, resetKey, ...box }: ComposerProps) {
  return (
    // One provider for every chip's tooltip, so running along them reads each without waiting.
    <TooltipProvider>
      <div className={COMPOSER_COLUMN_CLASS_NAME} data-slot="composer">
        <div className="relative">
          {/* A zero-height anchor on the box's top edge, under it in the stack: what docks here
          rises from behind the box and never pushes it. */}
          <div
            data-slot="composer-dock"
            aria-hidden={dock ? undefined : true}
            className="absolute inset-x-0 z-0 h-0 [clip-path:inset(-200vh_-3rem_0_-3rem)]"
            style={{ bottom: `calc(100% - ${COMPOSER_DOCK_TUCK_PX}px)` }}
          >
            {dock}
          </div>
          <ComposerBox key={resetKey} {...box} />
        </div>
        {below}
      </div>
    </TooltipProvider>
  );
}

function ComposerBox({
  autoFocus = false,
  busy = false,
  controls,
  disabled = false,
  draftKey,
  initialMessage = "",
  label = "Message Auni",
  lead,
  onStop,
  onSubmit,
  placeholder,
  sendDisabled = false,
  sendLabel = "Send",
  sendWords = false,
}: Omit<ComposerProps, "below" | "dock" | "resetKey">) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { clearForSend, message, setMessage } = useComposerDraft({
    draftKey,
    initialMessage,
  });

  // The owner typing here is Auni listening, its eyes on the caret (the director's).
  useComposerCaret(inputRef, message);

  useEffect(() => {
    if (!autoFocus || disabled) return;
    // On a phone the keyboard would cover the answer; it opens for words handed back to edit.
    if (!initialMessage && matchMedia("(pointer: coarse)").matches) return;
    const frame = requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(initialMessage.length, initialMessage.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [autoFocus, disabled, initialMessage]);

  useEffect(() => {
    if (!draftKey || disabled) return;
    const take = () => {
      const input = inputRef.current;
      if (!input || focusRequest?.draftKey !== draftKey) return;
      const request = focusRequest;
      focusRequest = null;
      setMessage(landFocusRequest(input, request));
    };
    take();
    focusListeners.add(take);
    return () => {
      focusListeners.delete(take);
    };
  }, [disabled, draftKey, setMessage]);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    resizeComposerDraft(input);
  }, [message]);

  const [stopPhase, setStopPhase] = useStopPhase(busy);
  const hasWords = message.trim().length > 0;
  const canSend = (!busy || Boolean(onStop)) && !disabled && !sendDisabled;
  const showStop = (busy || stopPhase === "pending") && Boolean(onStop) && !hasWords;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    // A form in one of its menus (Spending's budget) is a portal on the page, but React hands
    // its submit up to this form too: only this form's own submit sends the draft.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    const content = message.trim();
    // A press that lands just after Stop did is the second half of a double press on Stop.
    if (!content || !canSend || stopPhase === "landed") return;
    // The draft ends before the send: a success remounts this composer under a
    // new key, and the fresh mount must not adopt the words just sent.
    clearForSend();
    await onSubmit(content);
  };

  const leadControls: ComposerLeadControls = {
    send: (text) => {
      if (canSend && text.trim()) void onSubmit(text.trim());
    },
    disabled: disabled || !canSend,
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  const words = (
    <>
      <label className="sr-only" htmlFor="auni-message">
        {label}
      </label>
      <textarea
        id="auni-message"
        ref={inputRef}
        rows={1}
        value={message}
        maxLength={MAXIMUM_MESSAGE_CHARACTERS}
        onChange={(event) => {
          setMessage(event.target.value);
          resizeComposerDraft(event.currentTarget);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        enterKeyHint="send"
        className={cn(
          COMPOSER_PILL_INPUT_CLASS_NAME,
          "overflow-y-auto disabled:cursor-not-allowed disabled:opacity-64",
        )}
      />
    </>
  );

  const send = showStop ? (
    <StopButton
      pending={stopPhase === "pending"}
      onStop={() => {
        setStopPhase("pending");
        onStop?.();
      }}
    />
  ) : busy && !onStop ? (
    <PrimaryDisc label="Auni is responding" busy>
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
    </PrimaryDisc>
  ) : (
    <PrimaryDisc
      // Sent while a turn runs, words wait for its end: core answers them next.
      label={busy ? "Queue message" : sendLabel}
      disabled={disabled || !canSend || !hasWords}
      words={sendWords && !busy}
    >
      {busy ? <ListPlus aria-hidden className="size-4" /> : sendWords ? sendLabel : <SendArrow />}
    </PrimaryDisc>
  );

  return (
    <form
      data-slot={COMPOSER_BOX_SLOT}
      className={COMPOSER_BOX_CLASS_NAME}
      onClick={(event) => {
        // A click in one of its menus (a portal on the page) reaches here through React's tree:
        // only a tap on the box itself focuses the draft.
        if (!disabled && event.currentTarget.contains(event.target as Node))
          focusDraftFromTap(event.target, inputRef.current);
      }}
      onSubmit={(event) => void submit(event)}
    >
      {lead ? (
        <div className="px-3 pt-3">
          <ComposerLeadContext value={leadControls}>{lead}</ComposerLeadContext>
        </div>
      ) : null}
      {/* Two chips on a phone take a row of their own under the words (composer.css). */}
      <div data-composer-row="" className={COMPOSER_PILL_ROW_CLASS_NAME}>
        {words}
        {controls ? (
          <div data-composer-controls="" className="flex h-10 flex-none items-center">
            {controls}
          </div>
        ) : null}
        {/* At the row's end, on a phone's second row too (composer.css). */}
        <span className="ms-auto flex h-10 flex-none items-center">{send}</span>
      </div>
    </form>
  );
}

/**
 * Send: Halo's ink disc while there's something to send, a quiet one in the box's own grey before
 * (as the board draws it); it grows a touch under the pointer. With `words`, the same ink as a
 * pill of its words.
 */
function PrimaryDisc({
  label,
  disabled = false,
  busy = false,
  words = false,
  children,
}: {
  readonly label: string;
  readonly disabled?: boolean;
  readonly busy?: boolean;
  readonly words?: boolean;
  readonly children: ReactNode;
}) {
  const button = (
    <button
      type="submit"
      aria-label={words ? undefined : label}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onPointerDown={keepFocus}
      className={cn(
        "auni-touch-target relative flex h-10 flex-none items-center justify-center rounded-full bg-ink text-paper transition-[scale,background-color] duration-150 ease-standard focus-ring enabled:cursor-pointer enabled:hover:scale-105 enabled:hover:bg-ink/88 disabled:bg-ink/7 disabled:text-ink-3 motion-reduce:enabled:hover:scale-100 sm:h-9",
        words ? "px-4 text-body font-medium sm:text-ui" : "w-10 sm:w-9",
      )}
    >
      {children}
    </button>
  );
  // Its words say it; a disc says it in its tooltip.
  if (words) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A disabled button hears no pointer, so its tooltip hangs on a wrapper. */}
        <span className="inline-flex flex-none">{button}</span>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Stop, the same ink disc (never red: red is for money that failed), with a 12px rounded square.
 * Once pressed it waits for the turn to end, and can't be pressed again meanwhile.
 */
function StopButton({
  pending,
  onStop,
}: {
  readonly pending: boolean;
  readonly onStop: () => void;
}) {
  const label = pending ? "Stopping" : "Stop response";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex flex-none">
          <button
            type="button"
            aria-label={label}
            disabled={pending}
            onPointerDown={keepFocus}
            onClick={onStop}
            className="auni-touch-target relative flex size-10 items-center justify-center rounded-full bg-ink text-paper transition-[opacity,background-color] duration-150 ease-standard focus-ring enabled:cursor-pointer enabled:hover:bg-ink/88 disabled:opacity-64 sm:size-9"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
              <rect x="2" y="2" width="8" height="8" rx="1.5" />
            </svg>
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{pending ? "Stopping" : "Stop"}</TooltipContent>
    </Tooltip>
  );
}
