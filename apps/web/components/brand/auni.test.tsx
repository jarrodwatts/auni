// @vitest-environment happy-dom
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Auni, type AuniHandle } from "./auni";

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

describe("<Auni>", () => {
  it("is decoration unless it's named", () => {
    act(() => root.render(<Auni />));
    expect(svg().getAttribute("aria-hidden")).toBe("true");
    act(() => root.render(<Auni label="Auni is working" state="working" />));
    expect(svg().getAttribute("role")).toBe("img");
    expect(svg().getAttribute("aria-label")).toBe("Auni is working");
    expect(svg().dataset.state).toBe("working");
  });

  it("draws one head and one body, posed for its state", () => {
    act(() => root.render(<Auni state="needs-you" />));
    expect(host.querySelectorAll(".auni-stem")).toHaveLength(1);
    expect(host.querySelectorAll(".auni-dot")).toHaveLength(1);
    expect(host.querySelector<SVGGElement>(".auni-body")!.style.transform).toBe(
      "translate(50px, 2px) rotate(180deg)",
    );
    expect(host.querySelector<SVGGElement>(".auni-head")!.style.transform).toBe(
      "translate(50px, 78px)",
    );
  });

  it("fills the ! as the owner holds, kept between 0 and 1", () => {
    act(() => root.render(<Auni state="needs-you" />));
    expect(host.querySelector(".auni-fill")).toBeNull();
    act(() => root.render(<Auni state="needs-you" fill={0} />));
    expect(host.querySelector(".auni-fill")).not.toBeNull();
    expect(svg().dataset.holding).toBeUndefined();
    act(() => root.render(<Auni state="needs-you" fill={1.4} />));
    expect(svg().style.getPropertyValue("--auni-fill")).toBe("1");
    expect(svg().dataset.holding).toBe("true");
  });

  it("leans toward a point it's asked to, and back", () => {
    const ref = createRef<AuniHandle>();
    act(() => root.render(<Auni ref={ref} />));
    act(() => ref.current!.lookAt({ active: true, x: 1000, y: 0 }));
    expect(Number.parseFloat(svg().style.getPropertyValue("--auni-lean"))).toBeGreaterThan(0);
    act(() => ref.current!.lookAt({ active: false }));
    expect(svg().style.getPropertyValue("--auni-lean")).toBe("");
  });
});
