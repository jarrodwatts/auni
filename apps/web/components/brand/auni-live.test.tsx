// @vitest-environment happy-dom
import { Character, moodToSvg } from "@auni/character";
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuniLive, type AuniLiveHandle } from "./auni-live";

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
});

const svg = () => host.querySelector("svg")!;

describe("<AuniLive>", () => {
  it("is decoration unless it's named", () => {
    act(() => root.render(<AuniLive />));
    expect(svg().getAttribute("aria-hidden")).toBe("true");
    act(() => root.render(<AuniLive label="Auni is working" state="working" />));
    expect(svg().getAttribute("role")).toBe("img");
    expect(svg().getAttribute("aria-label")).toBe("Auni is working");
  });

  it("renders the still mood on the server, as the static renderer draws it", () => {
    const html = renderToString(<AuniLive state="needs-you" size={64} />);
    expect(html).toContain('viewBox="60 40 480 480"');
    expect(html).toContain('data-state="needs-you"');
    // The waiting mood's attention marks are drawn, exactly as a still waiting Auni.
    const still = moodToSvg("waiting", { size: 64 });
    const marks = still.slice(still.lastIndexOf("<g transform"));
    expect(html).toContain(
      marks.slice(0, marks.indexOf("</g>")).replace(/^<g transform="[^"]*"/, ""),
    );
  });

  it("takes today's state names and the engine's moods alike", () => {
    act(() => root.render(<AuniLive state="done" />));
    expect(svg().dataset.mood).toBe("glad");
    act(() => root.render(<AuniLive state="oops" />));
    expect(svg().dataset.mood).toBe("sorry");
    act(() => root.render(<AuniLive state="listening" />));
    expect(svg().dataset.mood).toBe("listening");
  });

  it("never replays its mood as it mounts or its intensity changes", () => {
    const setMood = vi.spyOn(Character.prototype, "setMood");
    const setIntensity = vi.spyOn(Character.prototype, "setIntensity");
    act(() => root.render(<AuniLive state="needs-you" intensity={1} />));
    act(() => root.render(<AuniLive state="needs-you" intensity={0.8} />));
    expect(setMood).not.toHaveBeenCalled();
    expect(setIntensity).toHaveBeenLastCalledWith(0.8);
    act(() => root.render(<AuniLive state="done" intensity={0.8} />));
    expect(setMood).toHaveBeenCalledWith("glad");
    vi.restoreAllMocks();
  });

  it("draws small Aunis at their own detail", () => {
    act(() => root.render(<AuniLive size={16} />));
    expect(svg().getAttribute("viewBox")).toBe("100 100 400 400");
    expect(svg().getAttribute("width")).toBe("16");
  });

  it("gives a page the caret, reactions and the hold", () => {
    const ref = createRef<AuniLiveHandle>();
    act(() => root.render(<AuniLive state="needs-you" ref={ref} />));
    act(() => {
      ref.current!.lookAt({ active: true, x: 300, y: 300 });
      ref.current!.pill(new DOMRect(40, 200, 220, 44));
      ref.current!.react("perk");
    });
    act(() => root.render(<AuniLive state="needs-you" ref={ref} fill={0.5} />));
    act(() => root.render(<AuniLive state="needs-you" ref={ref} fill={1} />));
    act(() => root.render(<AuniLive state="working" ref={ref} />));
    expect(svg().dataset.mood).toBe("working");
    act(() => ref.current!.lookAt({ active: false }));
  });
});
