"use client";

import type { ActivityItemWire, ActivityStoryWire } from "@auni/shared";
import { ArrowRight, ArrowUpRight, MessageSquare } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { useStartNew } from "@/components/app/use-start-conversation";
import { AssetLogo, LogoImage, NoMark } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { buttonVariants } from "@/components/ui/button";
import { chatHref } from "@/lib/app-links";
import type { Thread } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

import { stampAt } from "@/components/portfolio/value-chart-scale";

import { amountText, TONE_CLASS_NAME } from "./activity-groups";

type ThreadRef = Pick<Thread, "id" | "title"> | undefined;

const OUTSIDE_RING = "flex rounded-full ring-2 ring-negative/70 ring-offset-1";

/**
 * What an item is about: its asset's logo, else for a move of cash alone the logo of where the
 * cash went (the venue's, for cash taken out of it), else a neutral glyph. One a venue did
 * that leaves the owner something to decide wears a ring in the loss colour.
 */
export function ItemMark({
  item,
  size,
}: {
  readonly item: ActivityItemWire;
  readonly size: number;
}) {
  const src =
    item.logo?.src ??
    (item.kind === "move"
      ? (item.receipt.steps.find((step) => step.logoUrl)?.logoUrl ?? null)
      : null);
  const logo = <AssetLogo holding={{ logoUrl: src }} size={size} />;
  return item.kind === "outside" && item.decision ? (
    <span className={OUTSIDE_RING}>{logo}</span>
  ) : (
    logo
  );
}

/**
 * What an item moved, where its row ends: the amount in its tone, and beside it, quietly, what of
 * a move nothing confirmed, as core says it ("Closed, not confirmed": the owner closed it while
 * it was held). Every place that lists a move says both, so none reads one as gone through. A
 * long one wraps within its end of the row, never pushing the row's name out; the amount stays
 * whole.
 */
export function ItemValue({
  item,
  className,
}: {
  readonly item: ActivityItemWire;
  readonly className?: string;
}) {
  const unconfirmed = item.kind === "move" ? item.unconfirmed : null;
  if (!item.amount && !unconfirmed) return null;
  return (
    <span
      className={cn(
        "flex max-w-48 min-w-0 flex-wrap items-baseline justify-end gap-x-2 text-right",
        className,
      )}
    >
      {unconfirmed ? (
        <span className="font-normal whitespace-normal text-pretty text-muted-foreground">
          {unconfirmed}
        </span>
      ) : null}
      {item.amount ? (
        <span className={cn("whitespace-nowrap", TONE_CLASS_NAME[item.amount.tone])}>
          {amountText(item.amount)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A move's receipt, as T3's sheet: its mark, what it was and when, the amount, what left and what
 * arrived as two tiles, its facts as label and value lines, where to see it on its chain, and at
 * its foot the take it belongs to, a tap from its chat. Every fact the record holds is here, and
 * what of a move nothing confirmed.
 */
export function ActivityReceipt({
  item,
  thread,
}: {
  readonly item: ActivityItemWire;
  readonly thread: ThreadRef;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <header className="flex items-center gap-4 px-4 pt-5 pr-13 pb-3 sm:px-6 sm:pt-6 sm:pr-14 sm:pb-4">
          <ItemMark item={item} size={40} />
          <div className="min-w-0">
            <h2 className="text-heading text-ink">{item.title}</h2>
            <p className="text-ui text-muted-foreground">
              {stampAt(Date.parse(item.at), "day-time")}
            </p>
          </div>
        </header>
        <div className="flex flex-col gap-6 px-4 pt-1 pb-6 sm:px-6">
          {item.amount ? (
            <p className={cn("text-card-money tabular-nums", TONE_CLASS_NAME[item.amount.tone])}>
              {amountText(item.amount)}
            </p>
          ) : null}
          {item.kind === "move" && item.unconfirmed ? (
            <p className="text-ui text-muted-foreground">{item.unconfirmed}</p>
          ) : null}
          {item.kind === "move" ? (
            item.receipt.story ? (
              <Story story={item.receipt.story} />
            ) : (
              <Steps steps={item.receipt.steps} />
            )
          ) : item.kind === "outside" ? (
            <WhatHappened receipt={item.receipt} thread={thread} decision={item.decision} />
          ) : (
            <Lines
              lines={[
                [
                  item.amount?.direction === "out" ? "Sent" : "Received",
                  item.receipt.moved
                    .map(({ amount, symbol }) => `${amount} ${symbol}`)
                    .join(" and "),
                ],
                ["Network", item.receipt.network],
                ...(item.receipt.counterparty
                  ? [
                      [
                        item.amount?.direction === "out" ? "To" : "From",
                        item.receipt.counterparty,
                      ] as const,
                    ]
                  : []),
              ]}
            />
          )}
        </div>
      </div>
      {thread && !(item.kind === "outside" && item.decision) ? <TakeFoot thread={thread} /> : null}
    </div>
  );
}

function Story({ story }: { readonly story: ActivityStoryWire }) {
  const sides = [story.gave, story.got].filter((side) => side !== null);
  const lines = [
    ...story.levels.map(({ label, price }) => [label, price] as const),
    ...story.facts.map(({ label, value }) => [label, value] as const),
  ];
  return (
    <>
      {sides.length > 0 ? (
        <div className="flex items-center gap-2">
          {sides.map((side, index) => (
            <Fragment key={side.label}>
              {index > 0 ? (
                <ArrowRight aria-hidden className="size-4 flex-none text-muted-foreground" />
              ) : null}
              <Side label={side.label} value={side.value} place={side.place} tone={side.tone} />
            </Fragment>
          ))}
        </div>
      ) : null}
      {lines.length > 0 ? <Lines lines={lines} /> : null}
      {story.links.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {story.links.map(({ label, url }) => (
            <a
              key={url}
              className={buttonVariants({ variant: "outline", size: "sm" })}
              href={url}
              rel="noreferrer"
              target="_blank"
            >
              {label}
              <ArrowUpRight aria-hidden />
            </a>
          ))}
        </div>
      ) : null}
    </>
  );
}

/** Label and value lines, as T3's dl rows: the label muted, the value medium at the end. */
function Lines({ lines }: { readonly lines: readonly (readonly [string, string])[] }) {
  return (
    <dl className="flex flex-col">
      {lines.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4 py-2 text-ui not-first:border-t not-first:border-hairline-soft"
        >
          <dt className="flex-none text-muted-foreground">{label}</dt>
          <dd className="min-w-0 text-right font-medium wrap-anywhere text-ink tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** What a move did, in order, where it isn't one step told whole. */
function Steps({
  steps,
}: {
  readonly steps: Extract<ActivityItemWire, { kind: "move" }>["receipt"]["steps"];
}) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => (
        <li key={index} className="flex min-h-9 items-center gap-2.5 py-1.5">
          <LogoImage src={step.logoUrl} size={20} fallback={<NoMark size={20} />} />
          <span className="min-w-0 flex-1 text-ui text-ink">{step.text}</span>
          {step.amountUsd ? (
            <span className="flex-none text-ui font-medium text-ink tabular-nums">
              {formatUsd(step.amountUsd)}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function WhatHappened({
  receipt,
  thread,
  decision,
}: {
  readonly receipt: Extract<ActivityItemWire, { kind: "outside" }>["receipt"];
  readonly thread: ThreadRef;
  readonly decision: boolean;
}) {
  const startNew = useStartNew();
  const ask = buttonVariants({ size: "md", className: "w-full" });
  return (
    <>
      <div className="flex items-center gap-2">
        <Side label="Before" value={receipt.before} />
        <ArrowRight aria-hidden className="size-4 flex-none text-muted-foreground" />
        <Side label="After" value={receipt.after} />
      </div>
      <Lines lines={[["By", receipt.by]]} />
      <p className="text-ui text-muted-foreground">{receipt.why}</p>
      {!decision ? null : thread ? (
        <PlaceLink href={chatHref(thread.id)} thread={thread.id} className={ask}>
          Ask Auni
        </PlaceLink>
      ) : (
        <Link href="/app/new" onClick={startNew} className={ask}>
          Ask Auni
        </Link>
      )}
    </>
  );
}

/** One side of a move, on a tile: what left or what arrived, and where; what side it is one hover away. */
function Side({
  label,
  value,
  place,
  tone = "neutral",
}: {
  readonly label: string;
  readonly value: string;
  readonly place?: string | null;
  readonly tone?: keyof typeof TONE_CLASS_NAME;
}) {
  return (
    <Tip tip={place ? `${label}: ${value} on ${place}` : `${label}: ${value}`}>
      <div className="min-w-0 flex-1 rounded-control border border-border/70 bg-background/55 px-3 py-2.5 text-center">
        <p className="sr-only">{label}</p>
        <p className={cn("text-ui font-medium wrap-anywhere tabular-nums", TONE_CLASS_NAME[tone])}>
          {value}
        </p>
        {place ? <p className="text-caption text-muted-foreground">on {place}</p> : null}
      </div>
    </Tip>
  );
}

/** The take a move belongs to, at the sheet's foot, a tap from its chat. */
function TakeFoot({ thread }: { readonly thread: NonNullable<ThreadRef> }) {
  return (
    <footer className="flex flex-none items-center border-t border-border bg-muted/72 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
      <Tip tip="View chat">
        <PlaceLink
          href={chatHref(thread.id)}
          thread={thread.id}
          className={cn(
            buttonVariants({ variant: "ghost-ink", size: "sm" }),
            "min-w-0 justify-start",
          )}
        >
          <MessageSquare aria-hidden />
          <span className="truncate">{thread.title}</span>
          <span className="sr-only">, view chat</span>
        </PlaceLink>
      </Tip>
    </footer>
  );
}
