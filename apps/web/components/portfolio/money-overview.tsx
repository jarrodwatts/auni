"use client";

import type { ActivityItemWire } from "@auni/shared";
import { Banknote, Coins, Target, type LucideIcon } from "lucide-react";

import { useMoney } from "@/components/money/money-provider";
import { DefLine } from "@/components/page/page";
import { splitCents } from "@/components/ui/money";
import type { Takes } from "@/lib/data/takes";
import type { BalanceHistoryPoint } from "@/lib/data/views";
import { formatUsdcBalance, formatUsdcChange } from "@/lib/money";
import { cn } from "@/lib/utils";

import { ChartChange } from "./chart-change";
import type { ChartRange } from "./chart-ranges";
import { MoneyActions } from "./money-header";
import { RollingNumber } from "./rolling-number";
import { ValueChart } from "./value-chart";

/**
 * Money's head, on T3's Usage page bones: the total, what the holdings made over the period
 * (its words one hover away), and the money in three lines (takes, cash, the rest) that each
 * jump to their section; the value's line beside them where there's room, under them where
 * there isn't. On a phone, Withdraw and Add money sit under the total.
 */
export function MoneyOverview({
  points,
  range,
  move,
  label,
  takes,
  moves,
  onOpenMove,
  onWithdraw,
}: {
  readonly points: readonly BalanceHistoryPoint[];
  readonly range: ChartRange;
  readonly move: { readonly change: bigint; readonly percent: number } | null;
  /** What the move is over: "in the past week". */
  readonly label: string;
  readonly takes: Takes | undefined;
  readonly moves: readonly ActivityItemWire[];
  readonly onOpenMove: (item: ActivityItemWire) => void;
  readonly onWithdraw: () => void;
}) {
  const { portfolio } = useMoney();
  const latest = points.at(-1)?.totalUsd;
  const total = portfolio
    ? BigInt(portfolio.totalUsd.baseUnits)
    : latest
      ? BigInt(latest.baseUnits)
      : null;
  const partial = portfolio?.partial === true;
  const looking = portfolio?.looking === true;

  return (
    <section
      aria-label="Account value"
      className="grid min-w-0 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-5">
        <div>
          <h2 className="sr-only">Account value</h2>
          {total === null ? (
            <p className="text-ui text-ink-2">
              Couldn&apos;t load your balance. Your money is untouched.
            </p>
          ) : (
            <p className="text-money-hero text-ink">
              <TotalFigure figure={formatUsdcBalance(total)} />
            </p>
          )}
          {/* A total missing a source would show a drop that didn't happen. */}
          {partial ? (
            <p className="mt-1 text-caption text-ink-2">
              Some balances couldn&apos;t load, so this may be lower than what you hold.
            </p>
          ) : looking ? (
            <p className="mt-1 text-caption text-ink-2">Checking your wallet. More may appear.</p>
          ) : move ? (
            <ChartChange move={move} label={label} className="mt-1" />
          ) : null}
        </div>
        <MoneyActions
          size="md"
          onWithdraw={onWithdraw}
          className="grid grid-cols-2 gap-2 sm:hidden"
        />
        {takes ? <Legend takes={takes} /> : null}
      </div>
      <ValueChart points={points} range={range} moves={moves} onOpenMove={onOpenMove} />
    </section>
  );
}

/** The money in three lines, each a jump to its section below. */
function Legend({ takes }: { readonly takes: Takes }) {
  const { portfolio } = useMoney();
  const sum = (values: readonly bigint[]) => values.reduce((all, value) => all + value, 0n);
  const inTakes = sum(takes.takes.map(({ value }) => value));
  const changes = takes.takes.flatMap(({ change }) => (change ? [change.amount] : []));
  const made = changes.length > 0 ? sum(changes) : null;
  const moving = (portfolio?.holdings ?? []).filter(({ id }) => id === "on-the-way");
  const cash = sum([
    ...takes.cash.map(({ value }) => value),
    ...moving.map((holding) => BigInt(holding.value.baseUnits)),
  ]);
  const other = sum(takes.loose.map((holding) => BigInt(holding.value.baseUnits)));
  const count = takes.takes.length;
  const madeText = made === null ? null : formatUsdcChange(made);
  return (
    <div className="flex flex-col gap-1">
      {count > 0 ? (
        <Jump
          to="sec-takes"
          icon={Target}
          name="Takes"
          value={formatUsdcBalance(inTakes)}
          note={madeText ? <Signed text={madeText} /> : null}
          tip={`${count} ${count === 1 ? "take" : "takes"}${madeText ? `, ${madeText} since entry` : ""}`}
        />
      ) : null}
      <Jump
        to="sec-cash"
        icon={Banknote}
        name="Cash"
        value={formatUsdcBalance(cash)}
        tip={cashWhere(takes)}
      />
      {takes.loose.length > 0 ? (
        <Jump
          to="sec-other"
          icon={Coins}
          name="Other"
          value={formatUsdcBalance(other)}
          tip="Not part of a take"
        />
      ) : null}
    </div>
  );
}

/** Where the cash is, by name: the wallet, then each app that keeps some. */
function cashWhere(takes: Takes): string {
  const names = takes.cash.map((place) => (place.venue === "wallet" ? "Wallet" : place.name));
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
    : (names[0] ?? "Wallet");
}

function Jump({
  to,
  icon: Icon,
  name,
  value,
  note,
  tip,
}: {
  readonly to: string;
  readonly icon: LucideIcon;
  readonly name: string;
  readonly value: string;
  readonly note?: React.ReactNode;
  readonly tip: string;
}) {
  return (
    <DefLine
      mark={<GlyphMark icon={Icon} />}
      name={name}
      value={value}
      note={note}
      tip={tip}
      onClick={() =>
        document.getElementById(to)?.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        })
      }
    />
  );
}

/** An icon on a small plate, as a legend line's mark: never a coloured dot. */
function GlyphMark({
  icon: Icon,
  size = 20,
  className,
}: {
  readonly icon: LucideIcon;
  readonly size?: number;
  readonly className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid flex-none place-items-center rounded-inner bg-wash text-ink ring-1 ring-mark-line ring-inset",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Icon style={{ width: size * 0.6, height: size * 0.6 }} />
    </span>
  );
}

/** A signed figure: Halo sets a gain and a loss alike in ink, the sign saying which. */
function Signed({ text }: { readonly text: string }) {
  return <span className="text-ink">{text}</span>;
}

/** The total in Halo's money role: its digits roll, and its cents are half size at 60%. */
function TotalFigure({ figure }: { readonly figure: string }) {
  const [whole, cents] = splitCents(figure);
  return (
    <>
      <RollingNumber value={whole} />
      {cents ? <RollingNumber value={cents} className="cents" /> : null}
    </>
  );
}
