"use client";

import type { SignInView } from "@auni/shared";
import { Check, LockKeyhole } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useAuniReporter } from "@/components/brand/director";
import { Tip } from "@/components/page/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { typeIntoSignIn } from "@/lib/data/brains";
import { useClipboardCopy } from "@/lib/use-clipboard-copy";

import { signInPage } from "./sign-in-page";

/**
 * A CLI's own sign-in, as its two parts: what the owner reads (`shows`), and what they do with
 * it (`way`). Codex shows a code to enter on its page: the code, in a field of its own that copies
 * it at a tap, is what's read; the page is the way, its button copying the code on its way, so
 * pasting it there is all that's left. Claude Code's page gives a code back, so there is nothing
 * to read, only what to do, in the order it's done: the page, then its prompt here to paste that
 * code into (`PromptReply`). Until the CLI says where its page is, the way holds still. Settings
 * stacks the two under the AI's row (`BrainSignIn`); first run puts what's read under its title
 * and the way where each of its steps keeps its way on. `onAct` hears the owner take the code or
 * open the page.
 *
 *     [            AUNI-DEMO             ]     shows: the code, copied by a tap
 *     (    Copy code and open sign-in     )     way: the main action, saying both things it does
 */
export function useBrainSignIn({
  view,
  name,
  machine,
  onAct,
}: {
  readonly view: SignInView | null;
  readonly name: string;
  readonly machine: string;
  readonly onAct?: () => void;
}): { readonly shows: ReactNode; readonly way: ReactNode } {
  const clipboard = useClipboardCopy();
  if (view === null) return { shows: null, way: <SignInPending>Opening sign-in</SignInPending> };
  if (view.kind === "code") {
    const copy = () => {
      clipboard.copy(view.code);
      onAct?.();
    };
    return {
      shows: (
        <SignInCode code={view.code} copied={clipboard.copiedValue === view.code} onCopy={copy} />
      ),
      way: <OpenSignInPage url={view.url} onOpen={copy} copies />,
    };
  }
  const page = signInPage(view.output);
  return {
    shows: null,
    way: (
      <div className="flex flex-col gap-4">
        {page ? (
          <OpenSignInPage url={page} onOpen={onAct} />
        ) : (
          <SignInPending>Opening sign-in</SignInPending>
        )}
        <PromptReply view={view} name={name} machine={machine} />
      </div>
    ),
  };
}

/** A CLI's sign-in under an AI's row (Settings): what's read, then what to do, one under the other. */
export function BrainSignIn(props: Parameters<typeof useBrainSignIn>[0]) {
  const { shows, way } = useBrainSignIn(props);
  return (
    <div className="flex flex-col gap-4">
      {shows}
      {way}
    </div>
  );
}

/**
 * Where the page's button will be, held while the CLI starts or Auni checks what the owner did:
 * the same pill, not yet ready, saying what's under way.
 */
export function SignInPending({ children }: { readonly children: string }) {
  return (
    <span
      role="status"
      aria-busy
      className={buttonVariants({
        variant: "secondary",
        size: "lg",
        className: "pointer-events-none w-full text-ink-2",
      })}
    >
      {children}
    </span>
  );
}

/**
 * The page to sign in on, as the one ink pill, named for what pressing it does: the AI is named
 * over it already (its row, or first run's title). It opens in a new tab; where the page asks for
 * the code over it (`copies`), it takes the code on its way, and says so, so the owner knows the
 * code is ready to paste there.
 */
function OpenSignInPage({
  url,
  onOpen,
  copies = false,
}: {
  readonly url: string;
  readonly onOpen?: () => void;
  readonly copies?: boolean;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={onOpen}
      className={buttonVariants({ size: "lg", className: "w-full" })}
    >
      {copies ? "Copy code and open sign-in" : "Open sign-in page"}
    </a>
  );
}

/**
 * Codex's device code, as a field that is itself the copy: the code alone, centred on the page's
 * one axis, and a tap anywhere on it copies it; once it has (or the page's pill did, on its
 * way), a tick hangs off the code's end, so the code never moves. No copy mark of its own: the
 * pill is the one copy the page shows. Large enough to read across a room and type on another
 * device: Geist Mono at `text-code` (20/28), the one size a code is set in.
 *
 *   [            AUNI-DEMO            ]     copied:   [            AUNI-DEMO ✓          ]
 */
function SignInCode({
  code,
  copied,
  onCopy,
}: {
  readonly code: string;
  readonly copied: boolean;
  readonly onCopy: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={`Copy the code ${code}`}
      className="flex h-14 w-full cursor-pointer items-center justify-center rounded-field bg-well px-10 transition-colors duration-150 ease-standard hover:bg-ink/8 focus-ring"
    >
      <span className="relative flex min-w-0">
        <code className="min-w-0 truncate font-mono text-code text-ink">{code}</code>
        {copied ? (
          <Check
            aria-hidden
            className="absolute start-full top-1/2 ms-2 size-5 -translate-y-1/2 text-ink duration-150 animate-in fade-in-0"
            strokeWidth={2.25}
          />
        ) : null}
      </span>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}

/**
 * A CLI's own sign-in prompt (Claude Code's): the code its page gives back, pasted here. What is
 * pasted lives in this component alone, goes only to core's private field for this sign-in, and
 * on to the CLI's prompt; the CLI prints no echo of it, so it shows nowhere, and Auni looks away
 * while it goes in, as at every private field. What the CLI printed is there to read, folded, for
 * when it says something else.
 */
function PromptReply({
  view,
  name,
  machine,
}: {
  readonly view: Extract<SignInView, { kind: "terminal" }>;
  readonly name: string;
  readonly machine: string;
}) {
  const [line, setLine] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const report = useAuniReporter();

  const send = () => {
    if (!line.trim() || sending) return;
    setSending(true);
    setError(null);
    typeIntoSignIn(view.field, line)
      .then(() => setLine(""))
      .catch(() => setError(`Couldn't send the code to ${name}. Try again.`))
      .finally(() => setSending(false));
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex h-14 items-center gap-3 rounded-field bg-well ps-4 pe-1.5 focus-field sm:h-12"
        onFocus={() => report({ kind: "secret" })}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) report(null);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Tip tip={`Only ${name} on ${machine} sees it`}>
          <span tabIndex={0} className="grid flex-none place-items-center rounded-full focus-ring">
            <LockKeyhole aria-hidden className="size-4 text-ink-2" />
            <span className="sr-only">Private</span>
          </span>
        </Tip>
        <input
          type="password"
          value={line}
          aria-label={`Code from ${name} sign-in`}
          placeholder="Paste the code"
          disabled={sending}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          onChange={(event) => setLine(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent font-mono text-body text-ink outline-none placeholder:font-sans placeholder:text-ink-2 sm:text-ui"
        />
        <Button type="submit" size="sm" disabled={!line.trim() || sending}>
          Send
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-center text-ui text-danger">
          {error}
        </p>
      ) : null}
      <details className="group text-center text-caption text-ink-2">
        <summary className="mx-auto w-fit cursor-pointer list-none rounded-full px-2 py-1 hover:text-ink focus-ring [&::-webkit-details-marker]:hidden">
          What {name} printed
        </summary>
        {/* A few lines of it, fading at the foot and scrolling for the rest, so a long link it
            printed never pushes the sign-in out of view. */}
        <pre className="mt-2 max-h-[84px] overflow-y-auto rounded-field bg-wash px-3 pt-2.5 pb-4 text-left font-mono text-caption whitespace-pre-wrap wrap-anywhere text-ink [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
          <span className="text-ink-3">$ {view.command}</span>
          {"\n"}
          {view.output}
        </pre>
      </details>
    </div>
  );
}
