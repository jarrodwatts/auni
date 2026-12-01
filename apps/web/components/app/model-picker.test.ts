import type { BrainRowWire } from "@auni/shared";
import { describe, expect, it } from "vitest";

import {
  effortLabel,
  listedModelNames,
  resolveSelection,
  shortModelName,
  shownModels,
} from "./model-picker";

type Usable = Extract<BrainRowWire, { readonly state: "ready" | "resting" }>;

const claude: Usable = {
  id: "claude-code",
  name: "Claude Code",
  state: "ready",
  login: "your Claude Max subscription",
  models: [
    { id: "opus", name: "Claude Opus 5.5", efforts: ["low", "high", "xhigh"], isDefault: true },
    { id: "haiku", name: "Claude Haiku 5.5", efforts: [] },
  ],
};
const codex: Usable = {
  id: "codex",
  name: "Codex",
  state: "resting",
  login: "your ChatGPT Pro plan",
  until: "2026-11-30T15:00:00.000Z",
  models: [{ id: "gpt", name: "GPT-5.5", efforts: ["low", "medium", "high"] }],
};

describe("the picker's chip", () => {
  it("drops the brain's own family from a model's name, as T3 shortens it", () => {
    expect(shortModelName("Claude Opus 5.5", "Claude Code")).toBe("Opus 5.5");
    expect(shortModelName("GPT-5.5", "Codex")).toBe("GPT-5.5");
    // A name that is only the family keeps it, and a longer word that starts the same isn't it.
    expect(shortModelName("Claude", "Claude Code")).toBe("Claude");
    expect(shortModelName("Claudette 2", "Claude Code")).toBe("Claudette 2");
  });

  it("says each effort in full words", () => {
    expect(["low", "medium", "high", "xhigh", "max"].map(effortLabel)).toEqual([
      "Low",
      "Medium",
      "High",
      "Extra High",
      "Max",
    ]);
    expect(effortLabel("ultra")).toBe("Ultra");
  });
});

describe("the picker's list", () => {
  it("shows every brain's models, or those a search finds by model or brain", () => {
    const names = (rows: ReturnType<typeof shownModels>) => rows.map(({ model }) => model.id);
    expect(names(shownModels([claude, codex], ""))).toEqual(["opus", "haiku", "gpt"]);
    expect(names(shownModels([claude, codex], "5.5"))).toEqual(["opus", "haiku", "gpt"]);
    expect(names(shownModels([claude, codex], "haiku"))).toEqual(["haiku"]);
    // A search finds a model by its brain's name too.
    expect(names(shownModels([claude, codex], "codex"))).toEqual(["gpt"]);
  });
  it("says a family word every model of an AI shares once, in the chip, not on each row", () => {
    // The demo's brain has no mark, so its models keep their family in the chip.
    expect(listedModelNames(["Claude Opus", "Claude Sonnet"], "Scripted AI")).toEqual([
      "Opus",
      "Sonnet",
    ]);
    expect(listedModelNames(["Claude Opus 5.5", "Claude Haiku 5.5"], "Claude Code")).toEqual([
      "Opus 5.5",
      "Haiku 5.5",
    ]);
    // A lone model, or names that share no word, are said whole.
    expect(listedModelNames(["Claude Opus"], "Scripted AI")).toEqual(["Claude Opus"]);
    expect(listedModelNames(["GPT-5.5", "GPT-5.5 mini"], "Codex")).toEqual([
      "GPT-5.5",
      "GPT-5.5 mini",
    ]);
  });
});

describe("what a chat's choice comes to", () => {
  it("keeps a picked effort the model has, else the model's own", () => {
    expect(
      resolveSelection([claude], { brain: "claude-code", model: "opus", effort: "xhigh" }, null)
        ?.effort,
    ).toBe("xhigh");
    expect(
      resolveSelection([claude], { brain: "claude-code", model: "opus", effort: "max" }, null)
        ?.effort,
    ).toBe("low");
  });

  it("falls back to a ready brain's default model when the picked brain is gone", () => {
    const picked = resolveSelection([codex, claude], { brain: "gone" }, null);
    expect([picked?.brain.id, picked?.model.id]).toEqual(["claude-code", "opus"]);
  });
});
