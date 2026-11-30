// The page's layout adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/
// components/onboarding/WelcomePage.tsx), commit 50a1a636. MIT License, Copyright (c) 2026 T3
// Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import type { BrainsWire } from "@auni/shared";
import { ArrowRight, Laptop, LockKeyhole, MessageSquareText } from "lucide-react";
import type { ReactNode } from "react";

import { AppMark } from "@/components/apps/app-mark";
import { BrainRow } from "@/components/brains/brain-row";
import { Mascot } from "@/components/brand/mascot";

/**
 * First run when no AI can think yet, the one thing that stops it, laid out as T3's welcome page:
 * Auni and the question, then a band of the owner's AIs, each made ready from here, and a band
 * with a tiny scene of where their login goes (into their own AI, on the machine Auni runs on,
 * and no further). The moment one is ready, first run moves on to the take.
 */
export function PickYourAi({
  brains,
  machine,
}: {
  readonly brains: BrainsWire;
  readonly machine: string;
}) {
  return (
    <section className="h-full min-h-0 overflow-y-auto bg-background">
      <div className="mx-auto w-full max-w-3xl px-6 pt-12 pb-10 sm:pt-20">
        <Mascot alt="" priority size={40} state="listening" className="auni-onb-mascot mb-4" />
        <h1 className="text-title text-foreground">Pick your AI</h1>
        <p className="mt-1.5 text-ui text-pretty text-muted-foreground">
          Auni thinks with your own Claude or ChatGPT login, on{" "}
          <span className="text-foreground">{machine}</span>. It counts toward that plan.
        </p>
        <div className="mt-10 border-t border-hairline">
          <Band label="Your AI">
            {brains.blocked ? (
              <p role="alert" className="py-2.5 text-ui text-ink-soft">
                {brains.blocked}
              </p>
            ) : (
              <ul className="flex flex-col">
                {brains.rows.map((item) => (
                  <BrainRow key={item.row.id} item={item} machine={machine} />
                ))}
              </ul>
            )}
          </Band>
          <Band label="Your login">
            <LoginStaysHere ids={brains.rows.map(({ row }) => row.id)} machine={machine} />
          </Band>
        </div>
      </div>
    </section>
  );
}

/** One of T3's bands: its name in a narrow column at the left, what it holds beside it. */
function Band({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className="grid gap-x-10 border-b border-hairline py-4 sm:grid-cols-[6rem_minmax(0,1fr)]"
    >
      <h2 className="text-ui leading-10 text-muted-foreground">{label}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/**
 * Where a login goes, as three frames: the owner signs in to their AI, the login stays in it on
 * `machine`, and Auni asks that AI to think. Auni never keeps a copy (core's agent/sign-in.ts).
 */
function LoginStaysHere({
  ids,
  machine,
}: {
  readonly ids: readonly string[];
  readonly machine: string;
}) {
  return (
    <figure className="py-2">
      <ol className="grid max-w-md grid-cols-[1fr_auto_1fr_auto_1fr] items-start">
        <Frame at={0} label="You sign in">
          <span className="flex -space-x-1.5">
            {ids.slice(0, 2).map((id) => (
              <span key={id} className="rounded-compact ring-2 ring-background">
                <AppMark id={id} size={24} />
              </span>
            ))}
          </span>
        </Frame>
        <Arrow at={1} />
        <Frame at={2} label={`It stays on ${machine}`}>
          <span className="relative">
            <Laptop aria-hidden className="size-6 text-foreground" />
            <LockKeyhole
              aria-hidden
              className="absolute -right-1 -bottom-0.5 size-3 rounded-full bg-background text-foreground"
            />
          </span>
        </Frame>
        <Arrow at={3} />
        <Frame at={4} label="Auni asks it to think">
          <MessageSquareText aria-hidden className="size-6 text-foreground" />
        </Frame>
      </ol>
      <figcaption className="mt-3 text-caption text-muted-foreground">
        Auni never keeps a copy of your login.
      </figcaption>
    </figure>
  );
}

/** How long after the one before each part of the scene comes in. */
const STEP_MS = 90;

function Frame({
  at,
  label,
  children,
}: {
  readonly at: number;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <li
      className="auni-stagger-in flex min-w-0 flex-col items-center gap-1.5 text-center"
      style={{ animationDelay: `${200 + at * STEP_MS}ms` }}
    >
      <span className="grid h-7 place-items-center">{children}</span>
      <span className="text-caption text-pretty text-ink-soft">{label}</span>
    </li>
  );
}

function Arrow({ at }: { readonly at: number }) {
  return (
    <li
      aria-hidden
      className="auni-stagger-in mt-1.5 px-1 text-icon-muted sm:px-2"
      style={{ animationDelay: `${200 + at * STEP_MS}ms` }}
    >
      <ArrowRight className="size-4" />
    </li>
  );
}
