"use client";

import type { ActivityItemWire, ActivityStoryWire } from "@auni/shared";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";

import { useStartNew } from "@/components/app/use-start-conversation";
import { LogoImage, NoMark } from "@/components/brand/marks";
import { Group, Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, focusDialogTitle } from "@/components/ui/dialog";
import { Money, splitCents } from "@/components/ui/money";
import { chatHref } from "@/lib/app-links";
import { coinArt } from "@/lib/coin-art";
import type { Thread } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

import { sameFigure } from "@/components/portfolio/money-groups";
import { LogoStack } from "@/components/portfolio/money-rows";
import { stampAt } from "@/components/portfolio/value-chart-scale";

import { amountText, TONE_CLASS_NAME } from "./activity-groups";

type ThreadRef = Pick<Thread, "id" | "title"> | undefined;

const OUTSIDE_RING = "flex rounded-full ring-2 ring-danger/70 ring-offset-1";

/**
 * What an item shows as its mark: the things a move of several picks bought, sold or opened (each
 * step its title's verb names, as "Bought Nvidia and Tesla" names "Bought Nvidia" and "Bought
 * Tesla"), up to two; else its asset; else for a move of cash alone the mark of where the cash
 * went (the venue's, for cash taken out of it).
 */
function marksOf(item: ActivityItemWire): readonly { src: string | null; name: string | null }[] {
  if (item.kind === "move") {
    const verb = item.title.split(" ")[0];
    const picked = item.receipt.steps.filter(
      (step) => step.logoUrl && verb && step.text.split(" ")[0] === verb,
    );
    const srcs = [...new Set(picked.map((step) => step.logoUrl))];
    if (srcs.length > 1) return srcs.slice(0, 2).map((src) => ({ src, name: null }));
  }
  const src =
    item.logo?.src ??
    (item.kind === "move"
      ? (item.receipt.steps.find((step) => step.logoUrl)?.logoUrl ?? null)
      : null);
  return [{ src, name: item.logo?.name ?? null }];
}

/**
 * What an item is about, as its mark: its asset's logo, or the two things a move of several
 * picks dealt in, as a pair in one mark's square (`LogoStack`); without a logo, the first letter
 * of its name. One a venue did that leaves the owner something to decide wears a ring in the loss
 * colour.
 */
export function ItemMark({
  item,
  size,
}: {
  readonly item: ActivityItemWire;
  readonly size: number;
}) {
  const logo = (
    <LogoStack
      holdings={marksOf(item).map(({ src, name }) => ({ logoUrl: src, name }))}
      size={size}
    />
  );
  return item.kind === "outside" && item.decision ? (
    <span className={OUTSIDE_RING}>{logo}</span>
  ) : (
    logo
  );
}

/**
 * Whether an item's name already says what it moved ("Withdrew $40"), so its figure isn't said a
 * second time beside it: the same dollars, not a figure that merely starts with them ($4 in $40).
 */
function saysAmount(item: ActivityItemWire): boolean {
  if (!item.amount) return false;
  const figure = formatUsd(item.amount.usd).replace(/[$.]/gu, "\\$&");
  return new RegExp(`${figure}(?![\\d]|[.,]\\d)`, "u").test(item.title);
}

/** An item's figure, unless its name says it already ("Withdrew $40"). */
export function shownAmount(item: ActivityItemWire): ActivityItemWire["amount"] {
  return item.amount && !saysAmount(item) ? item.amount : null;
}

/**
 * What an item moved, unless its name says it already: "$30", "+$29.53", "−$76.51", its cents
 * set as a list's are.
 */
function ItemAmount({
  item,
  className,
}: {
  readonly item: ActivityItemWire;
  readonly className?: string;
}) {
  const amount = shownAmount(item);
  if (!amount) return null;
  const [whole, cents] = splitCents(amountText(amount));
  return (
    <span className={cn("whitespace-nowrap", TONE_CLASS_NAME[amount.tone], className)}>
      {whole}
      {cents ? <span className="cents">{cents}</span> : null}
    </span>
  );
}

/**
 * What an item moved and, beside it, quietly, what of a move nothing confirmed, as core says it
 * ("Closed, not confirmed": the owner closed it while it was held), for a place with room for
 * one line only (a chart's hover card). A long one wraps within its end, the amount kept whole.
 */
export function ItemValue({
  item,
  className,
}: {
  readonly item: ActivityItemWire;
  readonly className?: string;
}) {
  const unconfirmed = item.kind === "move" ? item.unconfirmed : null;
  const amount = <ItemAmount item={item} />;
  if (!unconfirmed && !shownAmount(item)) return null;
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
      {amount}
    </span>
  );
}

/**
 * A move's receipt in Halo's own sheet: centred on the window on a computer, its float shadow
 * carrying it, over the deeper scrim, as it opens from the row whose words and figure it repeats;
 * up from the screen's foot on a phone; the quiet round close in its corner, and a press outside
 * it or Escape put it away too.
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
        overlayClassName="bg-scrim-deep"
        className="sm:max-w-sm"
      >
        <ActivityReceipt item={item} thread={thread} Title={DialogTitle} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * A move's receipt, on one centred axis: what it did as a tiny scene (`ReceiptMark`), what it
 * was, the amount (what it became and at what price one hover or tap away on it), the prices a
 * position turned at, and when, which opens the chain's own record (`When`); then its chat, the
 * one ink pill, sized to its words: a way back to a conversation, lighter than a money approval.
 * The services it went through are the record's to say. What of a move nothing confirmed is said
 * under its head.
 *
 *          (cash) → (logo)
 *        Bought Tether Gold
 *               $30                 (0.007738 XAUt0 at $3,876.97 per XAUt0)
 *         Nov 10, 4:30 pm ↗          the chain's record
 *            [ Open chat ]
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
  const shown = shownAmount(item);
  const said = (text: string) => item.amount !== null && sameFigure(text, Number(item.amount.usd));
  const toChat = thread && !(item.kind === "outside" && item.decision) ? thread : null;
  const links = item.kind === "move" ? (item.receipt.story?.links ?? []) : [];
  const story = item.kind === "move" ? item.receipt.story : null;
  const became = story ? becameOf(story, said) : null;
  const amount = shown ? (
    <Money value={amountText(shown)} className={TONE_CLASS_NAME[shown.tone]} />
  ) : null;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-center px-6 pt-2 text-center">
        <ReceiptMark item={item} />
        <Title className="mt-3 text-heading text-balance text-ink">{item.title}</Title>
        {amount ? (
          <p className="mt-1 text-money text-ink">
            {became && shown ? (
              <Tip tip={became}>
                <span tabIndex={0} className="rounded-inner focus-ring">
                  {amount}
                  <span className="sr-only">, {became}</span>
                </span>
              </Tip>
            ) : (
              amount
            )}
          </p>
        ) : null}
        {story ? <Told story={story} said={said} sides={!shown} /> : null}
        <When at={item.at} links={links} />
        {item.kind === "move" && item.unconfirmed ? (
          <p className="mt-3 text-ui font-medium text-ink">{item.unconfirmed}</p>
        ) : null}
      </header>
      {item.kind === "move" ? (
        story ? null : (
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
      {toChat ? (
        <PlaceLink
          href={chatHref(toChat.id)}
          thread={toChat.id}
          className={buttonVariants({ className: "min-w-36 self-center" })}
        >
          Open chat
          <span className="sr-only">: {toChat.title}</span>
        </PlaceLink>
      ) : null}
    </div>
  );
}

/**
 * What a move of one step did, as a tiny scene where it was cash for a thing or a thing for cash:
 * what it gave, an arrow, what it got, cash wearing Cash's own mark ("$30" → Tether Gold reads
 * "bought" without a word). Anything else wears its one mark.
 */
function ReceiptMark({ item }: { readonly item: ActivityItemWire }) {
  const story = item.kind === "move" ? item.receipt.story : null;
  const paid = isCash(story?.gave);
  const sold = isCash(story?.got);
  if (paid === sold) return <ItemMark item={item} size={48} />;
  const cash = <LogoImage src={CASH} size={40} fallback={<NoMark size={40} name="Cash" />} />;
  const thing = <ItemMark item={item} size={40} />;
  return (
    <span aria-hidden className="flex items-center gap-2">
      {paid ? cash : thing}
      <ArrowRight className="size-4 text-ink-3" strokeWidth={1.75} />
      {paid ? thing : cash}
    </span>
  );
}

/** Cash's own mark, as Money's Cash row wears it. */
const CASH = coinArt("USDC");

/** Whether a move's side was cash: dollars ("$30"), or the dollar token itself ("30 USDC"). */
function isCash(side: ActivityStoryWire["gave"] | undefined): boolean {
  return !!side && /^\$|\sUSDC$/u.test(side.value);
}

/**
 * When a move happened, and the way to its record on its chain's explorer: the time itself is the
 * link, in cobalt as every link is, its arrow saying it leaves the app and the explorer's name one
 * hover away (and read aloud), a touch's height to press. A move recorded on more than one chain
 * keeps an arrow for each record after the first. One with no record is just its time, in ink-2.
 */
function When({
  at,
  links,
}: {
  readonly at: string;
  readonly links: readonly { readonly label: string; readonly url: string }[];
}) {
  const time = stampAt(Date.parse(at), "day-time");
  const [first, ...rest] = links;
  if (!first) return <p className="mt-1 text-ui text-ink-2">{time}</p>;
  return (
    // A touch's height, its words where a line of them would sit.
    <p className="-my-2 flex items-center gap-1 text-ui text-ink-2">
      <Tip tip={first.label}>
        <a
          href={first.url}
          rel="noreferrer"
          target="_blank"
          className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-auni underline-offset-4 focus-ring hover:underline"
        >
          {time}
          <ArrowUpRight aria-hidden className="size-4" />
          <span className="sr-only">, on {first.label}</span>
        </a>
      </Tip>
      {rest.map(({ label, url }) => (
        <Tip key={url} tip={label}>
          <a
            href={url}
            rel="noreferrer"
            target="_blank"
            aria-label={label}
            className="auni-touch-target relative grid size-6 place-items-center rounded-full text-auni focus-ring hover:bg-hover"
          >
            <ArrowUpRight aria-hidden className="size-4" />
          </a>
        </Tip>
      ))}
    </p>
  );
}

/**
 * What a move of one step became that its amount doesn't say, and at what price, as one tip on
 * the amount: "0.007738 XAUt0 at $3,876.97 per XAUt0". Null when the amount says it all.
 */
function becameOf(story: ActivityStoryWire, said: (text: string) => boolean): string | null {
  const sides = sidesOf(story).filter(({ value }) => !said(value));
  if (sides.length === 0) return null;
  const price = story.facts.find(({ label }) => label === "Price")?.value;
  const what = sides.map(({ value }) => value).join(", ");
  return price ? `${what} at ${price}` : what;
}

/** The sides a move gave and got, each with where, when its two sides are in different places. */
function sidesOf(story: ActivityStoryWire) {
  const sides = [story.gave, story.got].filter((side) => side !== null);
  const apart = new Set(sides.map(({ place }) => place)).size > 1;
  return sides.map(({ label, value, place }) => ({
    label,
    value: apart && place ? `${value} on ${place}` : value,
  }));
}

/** What the head adds of a move of one step, each a short centred line of its own. */
const TOLD_LINE = "mt-1 text-ui text-pretty text-ink-2 tabular-nums";

/**
 * What a move of one step did, told in the head under its amount, each fact a line: the prices a
 * position opened and closed at; what it changed of a position's stops. With no amount shown
 * (`sides`), what it gave and got too, its price one hover or tap away; with one, those are the
 * amount's tip. A price or a stop keeps its label. The services it went through are its record's.
 */
function Told({
  story,
  said,
  sides,
}: {
  readonly story: ActivityStoryWire;
  readonly said: (text: string) => boolean;
  readonly sides: boolean;
}) {
  const price = story.facts.find(({ label }) => label === "Price")?.value;
  const rest = story.facts.filter(({ label }) => label !== "Price" && label !== "Through");
  const lines = [
    ...(sides
      ? sidesOf(story)
          .filter(({ value }) => !said(value))
          .map(({ label, value }) => ({ key: label, label: null, value }))
      : []),
    ...story.levels.map(({ label, price: at }) => ({ key: label, label, value: at })),
    ...rest.map(({ label, value }) => ({ key: label, label, value })),
  ];
  return lines.map(({ key, label, value }, index) => {
    const figure = <span className={label ? "font-medium text-ink" : undefined}>{value}</span>;
    return (
      <p key={key} className={TOLD_LINE}>
        {label ? `${label} ` : null}
        {index === 0 && sides && price ? (
          <Tip tip={`At ${price}`}>
            <span tabIndex={0} className="rounded-inner focus-ring">
              {figure}
              <span className="sr-only">, at {price}</span>
            </span>
          </Tip>
        ) : (
          figure
        )}
      </p>
    );
  });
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
            <LogoImage
              src={step.logoUrl}
              size={24}
              fallback={<NoMark size={24} name={step.text.split(" ").slice(1).join(" ")} />}
            />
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
