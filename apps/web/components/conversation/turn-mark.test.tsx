// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AuniDirector, AuniScope } from "@/components/brand/director";

import { MarkRank, markAnchor, ThreadMarks, TurnMark } from "./turn-mark";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

/** An answer: its margin (with the chat's mark when it is the latest) and its words. */
function Answer({ id, latest }: { readonly id: string; readonly latest: boolean }) {
  const column = useRef<HTMLDivElement>(null);
  return (
    <div data-answer={id}>
      <div className="relative h-6">
        {latest ? <TurnMark column={column} failed={false} /> : null}
      </div>
      <div ref={column}>
        <p data-mark-anchor="words">Words</p>
      </div>
    </div>
  );
}

const draw = (chat: React.ReactNode) =>
  act(() =>
    root.render(
      <AuniDirector>
        <ThreadMarks>{chat}</ThreadMarks>
      </AuniDirector>,
    ),
  );

const faces = () => document.querySelectorAll("[data-turn-mark] svg");
const answerOf = (element: Element) =>
  element.closest("[data-answer]")?.getAttribute("data-answer");

describe("a chat's one Auni", () => {
  it("is drawn once, in the latest answer's margin, and goes on to the next answer the same", () => {
    draw(
      <AuniScope id="thread:a">
        <Answer id="1" latest />
      </AuniScope>,
    );
    expect(faces()).toHaveLength(1);
    const face = faces()[0]!;
    expect(answerOf(face)).toBe("1");

    draw(
      <AuniScope id="thread:a">
        <Answer id="1" latest={false} />
        <Answer id="2" latest />
      </AuniScope>,
    );
    expect(faces()).toHaveLength(1);
    // The same Auni, carried over: never a second face nor a fresh one.
    expect(faces()[0]).toBe(face);
    expect(answerOf(face)).toBe("2");
  });

  it("waits, unseen, while for a moment no answer of Auni's is shown, and comes back the same", () => {
    const chat = (latest: boolean) => (
      <AuniScope id="thread:a">
        <Answer id="1" latest={latest} />
      </AuniScope>
    );
    draw(chat(true));
    const face = faces()[0]!;
    // A receipt core posted is the newest thing for a moment: no answer wears the mark.
    draw(chat(false));
    expect(faces()).toHaveLength(0);
    draw(chat(true));
    expect(faces()[0]).toBe(face);
  });

  it("stands in the launch stage while it is up, then goes on into the chat beneath", () => {
    const chat = (stage: number) => (
      <AuniScope id="thread:a">
        <Answer id="chat" latest />
        <MarkRank value={stage}>
          <Answer id="stage" latest />
        </MarkRank>
      </AuniScope>
    );
    draw(chat(1));
    expect(faces()).toHaveLength(1);
    const face = faces()[0]!;
    expect(answerOf(face)).toBe("stage");
    // Handing over: the chat's own answer takes the same Auni.
    draw(chat(-1));
    expect(faces()[0]).toBe(face);
    expect(answerOf(face)).toBe("chat");
  });

  it("keeps each chat's Auni to itself", () => {
    draw(
      <>
        <AuniScope id="thread:a">
          <Answer id="a" latest />
        </AuniScope>
        <AuniScope id="thread:b">
          <Answer id="b" latest />
        </AuniScope>
      </>,
    );
    expect([...faces()].map(answerOf).sort()).toEqual(["a", "b"]);
  });

  it("leads its answer by its first words, else what it does; failed, on the line that says so", () => {
    const column = (html: string) => {
      const element = document.createElement("div");
      element.innerHTML = html;
      return element;
    };
    const failed = column(
      '<p data-mark-anchor="words">Words</p><div data-mark-anchor="failure">Cut off</div>',
    );
    expect(markAnchor(failed)?.textContent).toBe("Words");
    expect(markAnchor(failed, true)?.textContent).toBe("Cut off");
    expect(markAnchor(column('<div data-mark-anchor="failure">Cut off</div>'))?.textContent).toBe(
      "Cut off",
    );
    expect(markAnchor(column('<div data-mark-anchor="thinking">Thinking</div>'))).not.toBeNull();
    expect(markAnchor(column("<p>A receipt</p>"))).toBeNull();
  });
});
