import type { BrainRowWire } from "@auni/shared";
import { describe, expect, it } from "vitest";

import { effortLabel, resolveSelection, shortModelName, shownModels } from "./model-picker";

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
  it("shows the brain on the rail, the starred ones, or a search across every brain", () => {
    const names = (rows: ReturnType<typeof shownModels>) => rows.map(({ model }) => model.id);
    expect(names(shownModels([claude, codex], "claude-code", "", []))).toEqual(["opus", "haiku"]);
    expect(names(shownModels([claude, codex], "favourites", "", ["codex:gpt"]))).toEqual(["gpt"]);
    expect(names(shownModels([claude, codex], "claude-code", "5.5", []))).toEqual([
      "opus",
      "haiku",
      "gpt",
    ]);
    // A search finds a model by its brain's name too.
    expect(names(shownModels([claude, codex], "claude-code", "codex", []))).toEqual(["gpt"]);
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
