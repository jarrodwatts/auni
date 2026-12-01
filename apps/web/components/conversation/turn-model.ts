import { joinPicks } from "@/lib/conversation";
import type { Status } from "@/components/motion/status-mark";

/**
 * What a turn's work is made of, between its words: Auni's thoughts, each one line that opens to
 * the whole thought, and runs of steps (tools it ran), each run one line that says what it did.
 */
export type TurnBlock<Thought, Step> =
  | { readonly kind: "thought"; readonly thought: Thought }
  | { readonly kind: "steps"; readonly steps: readonly Step[] };

/** Splits the work before some words into thoughts and runs of steps, in the order they came. */
export function turnBlocks<Thought, Step>(
  items: readonly ({ readonly thought: Thought } | { readonly step: Step })[],
): readonly TurnBlock<Thought, Step>[] {
  const blocks: TurnBlock<Thought, Step>[] = [];
  for (const item of items) {
    if ("thought" in item) {
      blocks.push({ kind: "thought", thought: item.thought });
      continue;
    }
    const last = blocks.at(-1);
    if (last?.kind === "steps")
      blocks[blocks.length - 1] = { kind: "steps", steps: [...last.steps, item.step] };
    else blocks.push({ kind: "steps", steps: [item.step] });
  }
  return blocks;
}

/**
 * What a run of finished steps did, as one line: "Checked your money and put your moves
 * together". Each step's own words, in order, once each; never a count.
 */
export function stepsSummary(titles: readonly string[]): string {
  const [first, ...rest] = [...new Set(titles.map((title) => title.trim()).filter(Boolean))];
  // Every step's words start with its verb, so only the first keeps its capital.
  return first === undefined ? "" : joinPicks([first, ...rest.map(lowerFirst)]);
}

function lowerFirst(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}

/**
 * How a run of steps shows. While it is the newest thing in a live turn, only its latest step
 * shows (`live`), the rest a tap away. Once something came after it, or the turn ended, a run of
 * one is just that step (`single`), and a finished run of several folds to one line that says
 * what it did (`summary`); one where a step failed or never finished stays open (`rows`), so the
 * owner sees where the work stopped.
 */
export function runShows(input: {
  readonly statuses: readonly (Status | null)[];
  /** The newest thing in a turn still under way. */
  readonly live: boolean;
}): "live" | "single" | "summary" | "rows" {
  if (input.live) return "live";
  if (input.statuses.length === 1) return "single";
  return input.statuses.every((status) => status === "done") ? "summary" : "rows";
}

/**
 * Whether a turn's work (its thoughts and steps) folds behind the marks under its words once it
 * ends, however it ended: its words, its cards and how it ended (stopped, or failed and what to
 * do) are what's read; the work, where it stopped too, is a tap away. Its words and cards never
 * fold; one that did no work has nothing to fold.
 */
export function turnFolds(input: { readonly live: boolean; readonly worked: boolean }): boolean {
  return !input.live && input.worked;
}

/** A line's own marks: a heading, a quote, a bullet or a number. */
const LINE_MARK = /^(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/u;
/** Emphasis and code marks around words. */
const INLINE_MARK = /\*\*|__|`/gu;
const SINGLE_EMPHASIS = /(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=[\s).,!?:;]|$)/gu;

/**
 * A thought as one quiet line: its words run together, without the marks that format them
 * (headings, emphasis, code ticks, quotes, list bullets).
 */
export function thoughtPreview(text: string): string {
  return text
    .split("\n")
    .map((line) => line.trim().replace(LINE_MARK, "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(INLINE_MARK, "")
    .replace(SINGLE_EMPHASIS, "$1$2");
}
