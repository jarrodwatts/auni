import { z } from "zod";

import { formatUsd } from "./money";

/**
 * What a finished step found, in a few words, what before what it came to: "Cash $412",
 * "SOL $182.40", "6 stories". A tool says its own (`found` beside its
 * words, agent/tool.ts); core's two that say none are read from their output,
 * which no type promises: anything it can't read says nothing rather than guess.
 */
export function toolResult(toolName: string, output: unknown): string | null {
  const said = foundSchema.safeParse(output);
  if (said.success) return said.data.found;
  const text = outputText(output);
  if (text === null) return null;
  switch (toolName) {
    case "get_portfolio":
      return portfolioResult(text);
    case "find_instruments": {
      const found = readJson(text, instrumentsSchema);
      return found ? counted(found.candidates.length, "pick", "picks") : null;
    }
    default:
      return null;
  }
}

/**
 * A tool's words, however they reached the browser: a plain string, the MCP
 * `{content}` wrapper around one, or a list of content blocks.
 */
function outputText(output: unknown): string | null {
  if (typeof output === "string") return output;
  if (Array.isArray(output)) {
    const texts = output.flatMap((block) => {
      const parsed = textBlockSchema.safeParse(block);
      return parsed.success ? [parsed.data.text] : [];
    });
    return texts.length > 0 ? texts.join("\n") : null;
  }
  if (output && typeof output === "object" && "content" in output) {
    return outputText(output.content);
  }
  return null;
}

/** JSON in the text: inside `<tag>…</tag>` when a tool fences its data, else the text itself. */
function readJson<T>(text: string, schema: z.ZodType<T>, tag?: string): T | null {
  const fenced = tag ? new RegExp(`<${tag}>([\\s\\S]*)</${tag}>`, "u").exec(text)?.[1] : text;
  if (fenced === undefined) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(fenced));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function portfolioResult(text: string): string | null {
  const portfolio = readJson(text, portfolioSchema, "portfolio");
  if (!portfolio) return null;
  const cash = portfolio.idleCashUsd;
  // Cash as Money shows it, savings a take holds left out: the step's one figure.
  if (cash === undefined || Number(cash) <= 0) return `Total ${formatUsd(portfolio.totalUsd)}`;
  return `Cash ${formatUsd(cash)}`;
}

/** What a read of the owner's money found, for an answer to draw: its total. */
export interface PortfolioReading {
  readonly totalUsd: string;
}

/** The reading a `get_portfolio` step took, or null for any other tool or a reading it can't read. */
export function portfolioReading(toolName: string, output: unknown): PortfolioReading | null {
  if (toolName !== "get_portfolio") return null;
  const text = outputText(output);
  const portfolio = text === null ? null : readJson(text, portfolioSchema, "portfolio");
  return portfolio ? { totalUsd: portfolio.totalUsd } : null;
}

function counted(count: number, one: string, many: string): string {
  if (count === 0) return `No ${many}`;
  return `${count} ${count === 1 ? one : many}`;
}

/** What a tool says it found, beside its words (see `result` in core's agent/tool.ts). */
const foundSchema = z.object({ found: z.string().trim().min(1).max(60) });

const textBlockSchema = z.object({ type: z.literal("text"), text: z.string() });

/** Core's dollar amounts are decimal strings ("412.5"). */
const usdSchema = z.string().regex(/^-?\d+(\.\d+)?$/u);

const portfolioSchema = z.object({
  totalUsd: usdSchema,
  idleCashUsd: usdSchema.optional(),
});

const instrumentsSchema = z.object({ candidates: z.array(z.unknown()) });
