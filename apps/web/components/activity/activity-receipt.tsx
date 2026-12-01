"use client";

import type { ActivityItemWire, ActivityStoryWire } from "@auni/shared";
import { ArrowUpRight, ChevronRight, Globe, MessageSquare } from "lucide-react";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";

import { useStartNew } from "@/components/app/use-start-conversation";
import { AssetLogo, LogoImage, NoMark } from "@/components/brand/marks";
import { Group } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, focusDialogTitle } from "@/components/ui/dialog";
import { Money } from "@/components/ui/money";
import { chatHref } from "@/lib/app-links";
import type { Thread } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

import { sameFigure } from "@/components/portfolio/money-groups";
import { stampAt } from "@/components/portfolio/value-chart-scale";

import { amountText, TONE_CLASS_NAME } from "./activity-groups";

type ThreadRef = Pick<Thread, "id" | "title"> | undefined;

const OUTSIDE_RING = "flex rounded-full ring-2 ring-danger/70 ring-offset-1";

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
 * Whether an item's name already says what it moved ("Saved $4,000"), so its figure isn't said a
 * second time beside it: the same dollars, not a figure that merely starts with them ($4 in $40).
 */
function saysAmount(item: ActivityItemWire): boolean {
  if (!item.amount) return false;
  const figure = formatUsd(item.amount.usd).replace(/[$.]/gu, "\\$&");
  return new RegExp(`${figure}(?![\\d]|[.,]\\d)`, "u").test(item.title);
}

/**
 * What an item moved, where its row ends: the amount (unless its name says it already), and
 * beside it, quietly, what of a move nothing confirmed, as core says it ("Closed, not confirmed":
 * the owner closed it while it was held). Every place that lists a move says both, so none reads
 * one as gone through. A long one wraps within its end of the row, never pushing the row's name
 * out; the amount stays whole.
 */
export function ItemValue({
  item,
  className,
}: {
  readonly item: ActivityItemWire;
  readonly className?: string;
}) {
  const unconfirmed = item.kind === "move" ? item.unconfirmed : null;
  const amount = item.amount && !saysAmount(item) ? item.amount : null;
  if (!amount && !unconfirmed) return null;
  return (
    <span
      className={cn(
        "flex max-w-48 min-w-0 flex-wrap items-baseline justify-end gap-x-2 text-right",
        className,
      )}
    >
      {unconfirmed ? (
        <span className="font-normal whitespace-normal text-pretty text-ink-2">{unconfirmed}</span>
      ) : null}
      {amount ? (
        <span className={cn("whitespace-nowrap", TONE_CLASS_NAME[amount.tone])}>
          {amountText(amount)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A move's receipt as a sheet: centred over the page on a computer, up from the bottom on a
 * phone, as tall as what it says.
 */
export function ReceiptSheet({
  item,
  thread,
  open,
  onOpenChange,
}: {
  readonly item: ActivityItemWire;
  readonly thread: ThreadRef;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        aria-describedby={undefined}
        onOpenAutoFocus={focusDialogTitle}
        className="block sm:max-w-md"
      >
        <ActivityReceipt item={item} thread={thread} Title={DialogTitle} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * A move's receipt, on one centred axis then a list: its mark, what it was, the amount and when;
 * then its facts on a wash stage (what it became, its prices, where it went through), never a
 * figure the head already says; then where it leads, straight on the sheet: the take's chat and
 * the chain's own record.
 * What of a move nothing confirmed is said under its head.
 *
 *           (logo)
 *     Bought Tether Gold
 *            $30
 *       Nov 10, 4:30pm
 *   +-----------------------------+
 *   | You got     0.007738 XAUt0  |
 *   | Price  $3,876.97 per XAUt0  |
 *     o  Open chat               >
 *     o  See it on Monadscan     ^
 */
export function ActivityReceipt({
  item,
  thread,
  Title = "h2",
}: {
  readonly item: ActivityItemWire;
  readonly thread: ThreadRef;
  /** What the title is drawn as: a sheet's own title, so it names the sheet. */
  readonly Title?: ComponentType<{ className?: string; children?: ReactNode }> | "h2";
}) {
  const shown = item.amount && !saysAmount(item) ? item.amount : null;
  const said = (text: string) => item.amount !== null && sameFigure(text, Number(item.amount.usd));
  const toChat = thread && !(item.kind === "outside" && item.decision) ? thread : null;
  const links = item.kind === "move" ? (item.receipt.story?.links ?? []) : [];
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-center px-8 pt-2 text-center">
        <ItemMark item={item} size={48} />
        <Title className="mt-4 text-heading text-balance text-ink">{item.title}</Title>
        {shown ? (
          <p className="mt-1 text-money text-ink">
            <Money value={amountText(shown)} className={TONE_CLASS_NAME[shown.tone]} />
          </p>
        ) : null}
        <p className={cn("text-caption text-ink-2", shown ? "mt-1" : "mt-0.5")}>
          {stampAt(Date.parse(item.at), "day-time")}
        </p>
        {item.kind === "move" && item.unconfirmed ? (
          <p className="mt-3 text-ui font-medium text-ink">{item.unconfirmed}</p>
        ) : null}
      </header>
      {item.kind === "move" ? (
        item.receipt.story ? (
          <Story story={item.receipt.story} said={said} />
        ) : (
          <Steps steps={item.receipt.steps} />
        )
      ) : item.kind === "outside" ? (
        <WhatHappened receipt={item.receipt} thread={thread} decision={item.decision} />
      ) : (
        <Lines
          lines={[
            ...(item.receipt.moved.length === 1 && said(item.receipt.moved[0]!.amount)
              ? []
              : [
                  [
                    item.amount?.direction === "out" ? "Sent" : "Received",
                    item.receipt.moved
                      .map(({ amount, symbol }) => `${amount} ${symbol}`)
                      .join(" and "),
                  ] as const,
                ]),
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
      {toChat || links.length > 0 ? (
        <nav aria-label="Where it leads" className="-mx-2 -mt-2 flex flex-col">
          {toChat ? (
            <PlaceLink href={chatHref(toChat.id)} thread={toChat.id} className={LEADS}>
              <MessageSquare aria-hidden className="size-4 flex-none text-ink-2" />
              <span className="min-w-0 flex-1 truncate">Open chat</span>
              <span className="sr-only">: {toChat.title}</span>
              <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
            </PlaceLink>
          ) : null}
          {links.map(({ label, url }) => (
            <a key={url} className={LEADS} href={url} rel="noreferrer" target="_blank">
              <Globe aria-hidden className="size-4 flex-none text-ink-2" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <ArrowUpRight aria-hidden className="size-4 flex-none text-ink-3" />
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

/** A place a receipt leads: a row straight on the sheet, pressed as a whole. */
const LEADS =
  "flex min-h-12 w-full min-w-0 items-center gap-3 rounded-field px-2 py-3 text-body font-medium text-ink transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover sm:text-ui";

/**
 * A move of one step, told whole: what it became (the side its head doesn't already say, and
 * where, when the two sides are in different places), its prices, and its facts.
 */
function Story({
  story,
  said,
}: {
  readonly story: ActivityStoryWire;
  readonly said: (text: string) => boolean;
}) {
  const sides = [story.gave, story.got].filter((side) => side !== null);
  const apart = new Set(sides.map(({ place }) => place)).size > 1;
  const lines = [
    ...sides
      .filter(({ value }) => !said(value))
      .map(
        ({ label, value, place }) =>
          [label, apart && place ? `${value} on ${place}` : value] as const,
      ),
    ...story.levels.map(({ label, price }) => [label, price] as const),
    ...story.facts.map(({ label, value }) => [label, value] as const),
  ];
  return lines.length > 0 ? <Lines lines={lines} /> : null;
}

/** Label and value lines on a wash stage, spaced rather than ruled: the label in ink-2, the value at the end. */
function Lines({ lines }: { readonly lines: readonly (readonly [string, string])[] }) {
  return (
    <Group>
      <dl className="flex flex-col py-2">
        {lines.map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-10 items-center justify-between gap-4 px-4 py-2 text-body sm:text-ui"
          >
            <dt className="flex-none text-ink-2">{label}</dt>
            <dd className="min-w-0 text-right font-medium text-pretty wrap-anywhere text-ink tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Group>
  );
}

/**
 * What a move of several steps did, in order, on a wash stage: each step's logo, a hairline
 * joining one to the next, what it was and what it moved.
 */
function Steps({
  steps,
}: {
  readonly steps: Extract<ActivityItemWire, { kind: "move" }>["receipt"]["steps"];
}) {
  if (steps.length === 0) return null;
  return (
    <Group>
      <ol className="flex flex-col py-1.5">
        {steps.map((step, index) => (
          <li key={index} className="relative flex min-h-12 items-center gap-3 px-4 py-2">
            {index > 0 ? (
              <span aria-hidden className="absolute -top-2 left-[27.5px] h-4 w-px bg-ink/15" />
            ) : null}
            <LogoImage src={step.logoUrl} size={24} fallback={<NoMark size={24} />} />
            <span className="min-w-0 flex-1 text-body text-ink sm:text-ui">{step.text}</span>
            {step.amountUsd ? (
              <span className="flex-none text-body font-medium text-ink tabular-nums sm:text-ui">
                {formatUsd(step.amountUsd)}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </Group>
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
  const ask = buttonVariants({ size: "lg", className: "w-full" });
  return (
    <>
      <Lines
        lines={[
          ["Before", receipt.before],
          ["After", receipt.after],
          ["By", receipt.by],
        ]}
      />
      <p className="-mt-2 px-4 text-ui text-pretty text-ink-2">{receipt.why}</p>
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
