// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkEntryRow.tsx and TimelineToolActivityIcon.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { APP_LISTINGS, knownAsset } from "@auni/shared";
import { Wrench } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { LogoImage, NoMark } from "@/components/brand/marks";
import { TOOL_ICONS, toolAppId } from "@/components/conversation/generic-activity-copy";
import { SiteMarks } from "@/components/conversation/site-marks";
import { TradeGlyph } from "@/components/integrations/integration-mark";
import type { Status } from "@/components/motion/status-mark";
import { ListMoney } from "@/components/ui/money";
import { observeVisibleAnimation } from "@/lib/visible-animation";
import { cn } from "@/lib/utils";

import { Shine, WorkLogDetails, WorkLogDisclosure, WorkLogRow } from "./work-log";

/** One step Auni took: a tool it ran, in the owner's words. */
export interface TurnStep {
  readonly key: string;
  /** Which mark it wears, so a run done all through one service wears that service's. */
  readonly iconKey: string;
  readonly icon: ReactNode;
  readonly status: Status | null;
  /** What it did (or is doing), in the owner's words: "Checked your money". */
  readonly title: string;
  /** What it worked on, quieter after its words: a search's words, a page's address. */
  readonly detail?: string | null;
  /** What it found, in a few words beside it: "Cash $9,839.15". */
  readonly found?: string | null;
  /** The sites it read, in what it opens to. */
  readonly sites?: readonly string[];
  /** It reads a page, a search or a filing: while it runs, Auni's eyes read in lines. */
  readonly reads?: boolean;
  /** It only looked at the owner's money in Auni's own book: nowhere it went (looksAtMoney). */
  readonly own?: boolean;
}

/**
 * A step on one line: its service's 16px mark, what it did in quiet words, and what it found in
 * ink beside it. While it runs, a shine crosses its words. One that failed says so in red words,
 * under the same mark. A step whose words are cut short, or that read some sites, opens on a tap
 * to show them whole.
 */
export function StepRow({
  plain = false,
  step,
  wrap = false,
}: {
  readonly step: TurnStep;
  /** Never opens: it sits in something that opens itself (a live run). */
  readonly plain?: boolean;
  /** Its words and what it found wrap rather than cut short, as the opened work shows them. */
  readonly wrap?: boolean;
}) {
  const words = useRef<HTMLSpanElement>(null);
  const found = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  const [open, setOpen] = useState(false);
  const { detail, sites = [], status, title } = step;
  const opens = !plain && (sites.length > 0 || cut);
  // Drawn as a row that opens, its words are spans drawn afresh: those are the ones to watch.
  const disclosure = opens || open;

  useLayoutEffect(() => {
    const lines = [words.current, found.current].filter((line) => line !== null);
    if (lines.length === 0) return undefined;
    const measure = () => setCut(lines.some((line) => line.scrollWidth > line.clientWidth + 1));
    measure();
    const observer = new ResizeObserver(measure);
    for (const line of lines) observer.observe(line);
    return () => observer.disconnect();
  }, [detail, disclosure, step.found, title]);

  const failed = status === "failed";
  const running = status === "now";
  const said = (
    <>
      {title}
      {detail ? <span className="opacity-70"> {detail}</span> : null}
    </>
  );
  // Opened under an answer, a step that found something is what it found, its words before its
  // figure ("SOL $184.87", "Cash $9,839.15"): the receipt above already says Auni checked.
  const label = wrap ? (
    step.found && !failed ? (
      <Found found={step.found} />
    ) : (
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
        <span className={cn(failed && "font-medium text-danger")}>{said}</span>
      </span>
    )
  ) : (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span
        className={cn(
          "min-w-0 truncate",
          step.found ? "max-w-[62%] flex-none" : "flex-1",
          failed && "font-medium text-danger",
        )}
        ref={words}
      >
        {running ? <Shine ref={observeVisibleAnimation}>{said}</Shine> : said}
      </span>
      {step.found ? (
        <span className="min-w-0 truncate font-medium text-ink tabular-nums" ref={found}>
          {splitFound(step.found)[0] ? `${splitFound(step.found)[0]} ` : null}
          <FoundFigure figure={splitFound(step.found)[1]} />
        </span>
      ) : null}
    </span>
  );
  // Opened under an answer, it wears the mark the trail above showed for it (stepMark).
  const icon = wrap ? stepMark(step).icon : step.icon;
  if (!disclosure) return <WorkLogRow icon={icon} label={label} wrap={wrap} />;
  return (
    <WorkLogDisclosure icon={icon} label={label} open={open} onOpenChange={setOpen} wrap={wrap}>
      <WorkLogDetails>
        {cut ? (
          <p className="text-ink">
            {title}
            {detail ? <span className="text-ink-2"> {detail}</span> : null}
          </p>
        ) : null}
        {cut && step.found ? <p className="text-ink tabular-nums">{step.found}</p> : null}
        <SiteMarks sites={sites} />
      </WorkLogDetails>
    </WorkLogDisclosure>
  );
}

/** A found's words and its figure: "SOL" and "$184.87"; a found with no figure is all words. */
function splitFound(found: string): readonly [words: string | null, figure: string] {
  const [, words, figure] = /^(.*?\S)\s+([-+]?\$\S.*)$/u.exec(found) ?? [null, null, found];
  return [words ?? null, figure ?? found];
}

/** The coin a found is about, when its words are one Auni knows by name ("SOL", "Bitcoin"). */
function foundCoin(found: string) {
  const [words] = splitFound(found);
  return words ? knownAsset(words) : null;
}

/**
 * The mark a step wears once its turn is over, the same under the words (the trail) and opened
 * (its row): what it found about a coin wears that coin's logo, not the mark of the app it asked,
 * so "SOL $184.87" is Solana's, closed and open, never the price app's, which would read as SOL's
 * own. Anything else wears its tool's. Its key is what it shows, so a turn that read one coin
 * twice shows it once.
 */
export function stepMark(step: TurnStep): { readonly key: string; readonly icon: ReactNode } {
  const coin = step.found && step.status !== "failed" ? foundCoin(step.found) : null;
  return coin
    ? {
        key: `coin:${coin.symbol}`,
        icon: <LogoImage src={coin.logoUrl} size={16} fallback={step.icon} />,
      }
    : { key: step.iconKey, icon: step.icon };
}

/** What a step found: its words quiet, its figure in ink, on one line where it fits. */
function Found({ found }: { readonly found: string }) {
  const [words, figure] = splitFound(found);
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      {words ? <span>{words}</span> : null}
      <FoundFigure figure={figure} />
    </span>
  );
}

/** A found's figure: a sum as every list sets money (ListMoney, its cents half size), else as it is. */
function FoundFigure({ figure }: { readonly figure: string }) {
  if (/^[-+]?\$[\d,]+(?:\.\d+)?$/u.test(figure)) return <ListMoney value={figure} pad={false} />;
  return <span className="font-medium text-ink tabular-nums">{figure}</span>;
}

/**
 * A tool's own mark, every one in a 16px square so marks side by side read as one set: its app's
 * logo in the round plate a holding's sits on (a glyph app's glyph on the wash), else, for a part
 * of Auni itself, its glyph alone in quiet ink, with no plate or ring round it: a clean mark
 * beside a coin's logo, never a grey token.
 */
export function ToolStepIcon({ toolName }: { readonly toolName: string }) {
  const appId = toolAppId(toolName);
  const app = appId ? APP_LISTINGS.find(({ id }) => id === appId) : undefined;
  if (app?.logo)
    return app.glyph ? (
      <TradeGlyph src={app.logo} size={16} />
    ) : (
      <LogoImage src={app.logo} size={16} fallback={<NoMark name={app.name} size={16} />} />
    );
  const Icon = TOOL_ICONS[toolName] ?? Wrench;
  return (
    <span aria-hidden className="flex size-4 flex-none items-center justify-center text-ink-2">
      <Icon className="size-3.5" strokeWidth={2.25} />
    </span>
  );
}
