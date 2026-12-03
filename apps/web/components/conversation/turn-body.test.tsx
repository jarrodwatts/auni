// @vitest-environment happy-dom
import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TurnBody, type TurnActivity, type TurnFacts } from "./turn-body";

vi.mock("@/components/ai-elements/message", () => ({
  MessageResponse: ({ children }: { readonly children: string }) => <p>{children}</p>,
}));

const WORDS = "SOL drifted lower this week.";

/** A thought, a step that found something, then the words, then a card the step put up. */
const WORK: readonly TurnActivity[] = [
  { key: "t1", offset: 0, thought: "Read the price before answering." },
  {
    key: "s1",
    offset: 0,
    step: {
      key: "s1",
      iconKey: "tool:get_portfolio",
      icon: null,
      status: "done",
      title: "Checked your money",
      found: "$9,839.15 in cash",
    },
    cards: <div data-card>Paste your Elfa key</div>,
  },
];

const ended: TurnFacts = { live: false, workedMs: 41_000 };
const draw = (turn: TurnFacts, activities = WORK, text = WORDS) =>
  renderToStaticMarkup(<TurnBody activities={activities} text={text} turn={turn} />);

describe("a turn that ended", () => {
  it("folds its thoughts and steps behind the marks under its words, keeping its words and cards", () => {
    const html = draw(ended);
    expect(html).toContain("Worked for 41s");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(WORDS);
    expect(html).toContain("Paste your Elfa key");
    expect(html).not.toContain("Checked your money");
    expect(html).not.toContain("Read the price");
  });

  it("says who stopped it when it ended short, its work folded like any other", () => {
    const stopped = draw({ ...ended, workedMs: 9_000, stopped: true });
    expect(stopped).toContain("You stopped after 9s");
    expect(stopped).toContain('aria-expanded="false"');
    expect(stopped).not.toContain("Checked your money");
    expect(draw({ ...ended, workedMs: 9_000, failed: true })).toContain("Stopped after 9s");
  });

  // Its bare glyph stood between Auni's words and the receipt they led to (council round 2).
  it("puts the toggle of a turn that only thought after the cards it put up, shown on hover", () => {
    const thought: readonly TurnActivity[] = [
      { key: "t1", offset: WORDS.length, thought: "Nvidia carries most." },
      { key: "c1", offset: WORDS.length, cards: <div data-card>Bought Nvidia</div> },
    ];
    const html = draw(ended, thought);
    expect(html.indexOf("Bought Nvidia")).toBeLessThan(html.indexOf('data-slot="turn-fold"'));
    expect(html).toContain("group-hover/message:opacity-100");
    // A turn that went somewhere keeps its marks under its words, at rest.
    expect(draw(ended)).not.toContain("group-hover/message:opacity-100");
  });

  it("has no line when it did no work", () => {
    const html = draw(ended, []);
    expect(html).not.toContain("Worked");
    expect(html).toContain(WORDS);
  });
});

describe("a live turn", () => {
  it("says it is working, and thinks before anything arrives", () => {
    const html = draw({ live: true }, [], "");
    expect(html).toContain("Working");
    expect(html).toContain("Thinking");
  });

  it("shows the step under way in its own words, and no thought in place", () => {
    const running: readonly TurnActivity[] = [
      WORK[0]!,
      {
        key: "s1",
        offset: 0,
        step: { ...WORK[1]!.step!, status: "now", title: "Checking your money" },
      },
    ];
    const html = draw({ live: true }, running, "");
    expect(html).not.toContain("Read the price before answering.");
    expect(html).toContain("Checking your money");
    expect(html).toContain("auni-shine");
    expect(html).not.toContain("Thinking");
  });
});

describe("a card in a turn", () => {
  it("stays the same card when its turn ends and the work folds away", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let mounts = 0;
    function Card() {
      useEffect(() => {
        mounts += 1;
      }, []);
      return <div data-card>Buy Nvidia</div>;
    }
    const work = WORK.map((activity) =>
      activity.cards ? { ...activity, cards: <Card /> } : activity,
    );
    const host = document.createElement("div");
    const root = createRoot(host);
    act(() =>
      root.render(<TurnBody activities={work} text={WORDS} turn={{ live: true }} />),
    );
    act(() => root.render(<TurnBody activities={work} text={WORDS} turn={ended} />));
    expect(host.textContent).toContain("Buy Nvidia");
    expect(mounts).toBe(1);
    act(() => root.unmount());
  });
});
