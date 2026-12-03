// @vitest-environment happy-dom
import { Character, moodToSvg } from "@auni/character";
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Auni, type AuniHandle, type AuniHoldSource } from "./auni";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const svg = () => host.querySelector("svg")!;

describe("<Auni>", () => {
  it("is decoration unless it's named", () => {
    act(() => root.render(<Auni />));
    expect(svg().getAttribute("aria-hidden")).toBe("true");
    act(() => root.render(<Auni label="Auni is working" mood="working" />));
    expect(svg().getAttribute("role")).toBe("img");
    expect(svg().getAttribute("aria-label")).toBe("Auni is working");
    expect(svg().dataset.mood).toBe("working");
  });

  it("paints its mood settled on the server, as the static renderer draws it", () => {
    const html = renderToString(<Auni mood="waiting" size={64} />);
    expect(html).toContain('viewBox="100 100 400 400"');
    expect(html).toContain('data-mood="waiting"');
    // The waiting mood's attention marks are drawn, exactly as a still waiting Auni's.
    const still = moodToSvg("waiting", { size: 64 });
    const marks = still.slice(still.lastIndexOf("<g transform"));
    expect(html).toContain(
      marks.slice(0, marks.indexOf("</g>")).replace(/^<g transform="[^"]*"/u, ""),
    );
  });

  it("changes mood by a transition, never on mount or for intensity alone", () => {
    const setMood = vi.spyOn(Character.prototype, "setMood");
    const setIntensity = vi.spyOn(Character.prototype, "setIntensity");
    act(() => root.render(<Auni mood="waiting" intensity={1} />));
    act(() => root.render(<Auni mood="waiting" intensity={0.8} />));
    expect(setMood).not.toHaveBeenCalled();
    expect(setIntensity).toHaveBeenLastCalledWith(0.8);
    act(() => root.render(<Auni mood="glad" intensity={0.8} />));
    expect(setMood).toHaveBeenCalledWith("glad", {});
  });

  it("takes a new beat of the same mood as a new step, and a nod as each block lands", () => {
    const setMood = vi.spyOn(Character.prototype, "setMood");
    const streamed = vi.spyOn(Character.prototype, "streamed");
    act(() => root.render(<Auni mood="working" task="read" beat="a" />));
    act(() => root.render(<Auni mood="working" task="do" beat="b" />));
    expect(setMood).toHaveBeenLastCalledWith("working", { task: "do" });
    act(() => root.render(<Auni mood="working" task="do" beat="answer" blocks={0} />));
    act(() => root.render(<Auni mood="working" task="do" beat="answer" blocks={1} />));
    act(() => root.render(<Auni mood="working" task="do" beat="answer" blocks={1} />));
    expect(streamed).toHaveBeenCalledTimes(1);
  });

  it("draws small Aunis at their own detail", () => {
    act(() => root.render(<Auni size={16} />));
    expect(svg().getAttribute("viewBox")).toBe("100 100 400 400");
    expect(svg().getAttribute("width")).toBe("16");
  });

  it("holds still when asked: the settled mood, redrawn only when it changes", () => {
    const mounted = vi.spyOn(Character.prototype, "advance");
    act(() => root.render(<Auni still mood="sorry" size={20} />));
    // As the static renderer draws it, read back through the same DOM.
    const drawn = document.createElement("div");
    drawn.innerHTML = moodToSvg("sorry", { size: 20, id: idOf(svg()) });
    expect(svg().innerHTML).toBe(drawn.querySelector("svg")!.innerHTML);
    act(() => root.render(<Auni still mood="idle" size={20} />));
    expect(svg().dataset.mood).toBe("idle");
    expect(mounted).not.toHaveBeenCalled();
  });

  it("leans into a hold from empty and lets go where the finger left it", () => {
    const hold = vi.spyOn(Character.prototype, "hold");
    const release = vi.spyOn(Character.prototype, "release");
    let fill = 0.4;
    const source: AuniHoldSource = {
      progress: () => fill,
      pill: () => new DOMRect(40, 200, 220, 44),
    };
    act(() => root.render(<Auni mood="waiting" hold={source} />));
    // Armed from empty, then where the fill is.
    expect(hold.mock.calls[0]![0]).toBe(0);
    expect(hold.mock.calls[1]![0]).toBe(0.4);
    fill = 1;
    act(() => root.render(<Auni mood="working" />));
    // Read once more at full before letting go: the yes is in.
    expect(hold.mock.lastCall![0]).toBe(1);
    expect(release).toHaveBeenCalledTimes(1);
    expect(release.mock.invocationCallOrder[0]).toBeGreaterThan(
      hold.mock.invocationCallOrder.at(-1)!,
    );
  });

  it("gives a page its reactions", () => {
    const react = vi.spyOn(Character.prototype, "react");
    const ref = createRef<AuniHandle>();
    act(() => root.render(<Auni mood="idle" ref={ref} />));
    act(() => ref.current!.react("perk", 0.5));
    expect(react).toHaveBeenCalledWith("perk", 0.5);
  });

  it("looks at a point it's given, and lets go", () => {
    const lookAt = vi.spyOn(Character.prototype, "lookAt");
    act(() => root.render(<Auni mood="listening" lookAt={{ x: 300, y: 300 }} />));
    expect(lookAt).toHaveBeenCalledTimes(1);
    act(() => root.render(<Auni mood="listening" lookAt={null} />));
    expect(lookAt).toHaveBeenLastCalledWith(null);
  });
});

/** The gradient id prefix a drawn Auni uses: its body's core is `<prefix>-core`. */
function idOf(element: SVGSVGElement): string {
  return /id="([^"]+)-core"/u.exec(element.innerHTML)![1]!;
}
